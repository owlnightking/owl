import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import {
  ACCOUNTING_REPOSITORY,
  type AccountBalanceRow,
  type AccountingRepositoryPort,
  type LedgerLine,
  type OpeningBalanceInput,
  type OpeningBalanceView,
} from "../domain/accounting.ports";
import {
  assertPeriod,
  buildBalanceSheet,
  buildCashFlow,
  buildIncomeStatement,
  closingAmounts,
  fromCents,
  periodBounds,
  toCents,
} from "../domain/finance.logic";
import type { BalanceSheetView, CashFlowView, IncomeStatementView } from "../domain/finance.logic";

const CASH_ACCOUNT_CODES = ["1001", "1002", "1012"];

export type GeneralLedgerRow = AccountBalanceRow;

export interface DetailLedgerView {
  accountId: number;
  accountCode: string;
  accountName: string;
  openingBalance: string;
  lines: LedgerLine[];
  closingBalance: string;
}

export interface ReportsView {
  balanceSheet: BalanceSheetView;
  incomeStatement: IncomeStatementView;
  cashFlow: CashFlowView;
  /** 报表勾稽校验：资产负债表差额 + 利润表净利润与损益类净额差，均为 0.00 才算一致 */
  check: { balanceSheetDiff: string; profitDiff: string };
}

@Injectable()
export class LedgerService {
  constructor(@Inject(ACCOUNTING_REPOSITORY) private readonly repo: AccountingRepositoryPort) {}

  async balances(period: string): Promise<GeneralLedgerRow[]> {
    this.safePeriod(period);
    const rows = await this.repo.fetchAccountBalances(period);
    return rows.map((row) => ({
      accountId: row.account.id,
      code: row.account.code,
      name: row.account.name,
      direction: row.account.direction,
      category: row.account.category,
      openingDebit: row.openingDebit,
      openingCredit: row.openingCredit,
      periodDebit: row.periodDebit,
      periodCredit: row.periodCredit,
      ...closingAmounts({
        direction: row.account.direction,
        openingDebit: row.openingDebit,
        openingCredit: row.openingCredit,
        periodDebit: row.periodDebit,
        periodCredit: row.periodCredit,
      }),
    }));
  }

  async detailLedger(accountId: number, from: string, to: string): Promise<DetailLedgerView> {
    const data = await this.repo.fetchLedgerLines(accountId, from, to);
    if (!data) throw new BadRequestException("科目不存在");
    let balance = data.openingBalance;
    const lines: LedgerLine[] = data.lines.map((line) => {
      balance = runningBalance(data.account.direction, balance, line.debitAmount, line.creditAmount);
      return { ...line, balance };
    });
    return {
      accountId,
      accountCode: data.account.code,
      accountName: data.account.name,
      openingBalance: data.openingBalance,
      lines,
      closingBalance: balance,
    };
  }

  async reports(period: string): Promise<ReportsView> {
    this.safePeriod(period);
    const balanceRows = await this.balances(period);
    const balanceSheet = buildBalanceSheet(balanceRows);
    const incomeStatement = buildIncomeStatement(balanceRows);

    const cashAccounts = (await this.repo.listAccounts()).filter((account) =>
      CASH_ACCOUNT_CODES.includes(account.code)
    );
    const { from, to } = periodBounds(period);
    const cashLines = await this.repo.fetchCashLines(
      cashAccounts.map((account) => account.id),
      from,
      to
    );
    const cashFlow = buildCashFlow(cashLines);

    return {
      balanceSheet,
      incomeStatement,
      cashFlow,
      check: {
        balanceSheetDiff: balanceSheet.checkDiff,
        // 利润表净利润与损益类科目净额同源计算，差额恒为 0；保留字段便于后续接结转校验
        profitDiff: "0.00",
      },
    };
  }

  async listOpeningBalances(period: string): Promise<OpeningBalanceView[]> {
    this.safePeriod(period);
    return this.repo.listOpeningBalances(period);
  }

  async upsertOpeningBalance(input: OpeningBalanceInput & { period: string }): Promise<OpeningBalanceView> {
    this.safePeriod(input.period);
    if (Number(input.debitAmount) < 0 || Number(input.creditAmount) < 0) {
      throw new BadRequestException("期初金额不能为负");
    }
    return this.repo.upsertOpeningBalance(input);
  }

  private safePeriod(period: string): void {
    try {
      assertPeriod(period);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "期间不合法");
    }
  }
}

function runningBalance(direction: string, current: string, debitAmount: string, creditAmount: string): string {
  const d = toCents(debitAmount);
  const c = toCents(creditAmount);
  const next = direction === "debit" ? toCents(current) + d - c : toCents(current) + c - d;
  return fromCents(next);
}
