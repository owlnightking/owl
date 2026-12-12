import { BadRequestException, ConflictException, Inject, Injectable } from "@nestjs/common";
import {
  ACCOUNTING_REPOSITORY,
  LEDGER_SERVICE,
  VOUCHER_SERVICE,
  type AccountingRepositoryPort,
} from "../domain/accounting.ports";
import type { VoucherService } from "./voucher.service";
import {
  PAYROLL_REPOSITORY,
  type PayrollDeptRow,
  type PayrollPushInput,
  type PayrollPushItem,
  type PayrollRepositoryPort,
} from "../domain/payroll.ports";
import { fromCents, toCents } from "../domain/finance.logic";
import { LedgerService } from "./ledger.service";

const WAGE_ACCOUNT_CODE = "5602";
const PAYABLE_ACCOUNT_CODE = "2211";
const BANK_ACCOUNT_CODE = "1002";
const PERIOD_PATTERN = /^\d{4}-\d{2}$/;
const DIFF_RATIO_DENOMINATOR = 100;
const DIFF_RATIO_LIMIT = 2;

@Injectable()
export class PayrollService {
  constructor(
    @Inject(PAYROLL_REPOSITORY) private readonly repo: PayrollRepositoryPort,
    @Inject(ACCOUNTING_REPOSITORY) private readonly accounting: AccountingRepositoryPort,
    @Inject(VOUCHER_SERVICE) private readonly vouchers: VoucherService
  ) {}

  async findPush(period: string): Promise<PayrollPushItem | null> {
    return this.repo.findPush(period);
  }

  /**
   * 接收月度汇总（幂等：同期间已有记录直接返回），生成三张凭证草稿：
   * 计提（借 管理费用-工资 按部门 / 贷 应付职工薪酬）、发放（借 应付职工薪酬 / 贷 银行存款 实发）、
   * 缴纳（借 应付职工薪酬 社保+个税 / 贷 银行存款）。
   */
  async receive(input: PayrollPushInput): Promise<PayrollPushItem | "duplicate"> {
    if (!PERIOD_PATTERN.test(input.period)) throw new BadRequestException("期间格式应为 YYYY-MM");
    const existing = await this.repo.findPush(input.period);
    if (existing) return "duplicate";

    let gross = 0;
    let social = 0;
    let tax = 0;
    for (const row of input.rows) {
      if (toCents(row.gross) <= 0) throw new BadRequestException("应发工资必须大于 0");
      gross += toCents(row.gross);
      social += toCents(row.socialInsurance);
      tax += toCents(row.tax);
    }
    const net = gross - social - tax;
    const voucherDate = `${input.period}-01`;

    const wage = await this.requireAccount(WAGE_ACCOUNT_CODE);
    const payable = await this.requireAccount(PAYABLE_ACCOUNT_CODE);
    const bank = await this.requireAccount(BANK_ACCOUNT_CODE);

    const accrual = await this.vouchers.create({
      voucherDate,
      sourceType: "payroll",
      sourceId: input.period,
      preparedBy: input.operatorId,
      remark: `工资计提 ${input.period}`,
      items: [
        ...input.rows.map((row: PayrollDeptRow) => ({
          accountId: wage.id,
          summary: `工资计提 ${input.period} ${row.departmentName}`,
          debitAmount: row.gross,
          creditAmount: "0.00",
          auxDepartmentName: row.departmentName,
        })),
        {
          accountId: payable.id,
          summary: `工资计提 ${input.period}`,
          debitAmount: "0.00",
          creditAmount: fromCents(gross),
        },
      ],
    });

    const payout = await this.vouchers.create({
      voucherDate,
      sourceType: "payroll",
      sourceId: input.period,
      preparedBy: input.operatorId,
      remark: `工资发放 ${input.period}`,
      items: [
        {
          accountId: payable.id,
          summary: `工资发放 ${input.period}`,
          debitAmount: fromCents(net),
          creditAmount: "0.00",
        },
        {
          accountId: bank.id,
          summary: `工资发放 ${input.period}`,
          debitAmount: "0.00",
          creditAmount: fromCents(net),
        },
      ],
    });

    const payment = await this.vouchers.create({
      voucherDate,
      sourceType: "payroll",
      sourceId: input.period,
      preparedBy: input.operatorId,
      remark: `社保个税缴纳 ${input.period}`,
      items: [
        {
          accountId: payable.id,
          summary: `社保个税缴纳 ${input.period}`,
          debitAmount: fromCents(social + tax),
          creditAmount: "0.00",
        },
        {
          accountId: bank.id,
          summary: `社保个税缴纳 ${input.period}`,
          debitAmount: "0.00",
          creditAmount: fromCents(social + tax),
        },
      ],
    });

    return this.repo.createPush({
      ...input,
      voucherIds: [accrual.id, payout.id, payment.id],
    });
  }

  private async requireAccount(code: string) {
    const account = await this.accounting.findAccountByCode(code);
    if (!account) throw new BadRequestException(`科目 ${code} 不存在，请先维护科目表`);
    return account;
  }
}

@Injectable()
export class PeriodCloseService {
  constructor(
    @Inject(LEDGER_SERVICE) private readonly ledger: LedgerService,
    @Inject(PAYROLL_REPOSITORY) private readonly repo: PayrollRepositoryPort
  ) {}

  async status(period: string) {
    return this.repo.findPeriodClose(period);
  }

  /** 结账：报表勾稽差超过资产合计 2% 阻断；已结账不可重复 */
  async close(period: string, operatorId: number): Promise<{ balanceSheetDiff: string }> {
    const current = await this.repo.findPeriodClose(period);
    if (current?.status === "closed") throw new ConflictException("该期间已结账");
    const reports = await this.ledger.reports(period);
    const diffCents = Math.abs(toCents(reports.balanceSheet.checkDiff));
    const assetsCents = Math.abs(toCents(reports.balanceSheet.totalAssets));
    const limitCents = Math.floor((assetsCents * DIFF_RATIO_LIMIT) / DIFF_RATIO_DENOMINATOR);
    if (diffCents > limitCents) {
      throw new BadRequestException(
        `结账前勾稽校验失败：差额 ${reports.balanceSheet.checkDiff} 超过资产合计的 ${DIFF_RATIO_LIMIT}%`
      );
    }
    await this.repo.closePeriod(period, operatorId);
    return { balanceSheetDiff: reports.balanceSheet.checkDiff };
  }
}
