import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { toCents, fromCents } from "../domain/finance.logic";
import {
  CASHIER_REPOSITORY,
  type BillItem,
  type CashierRepositoryPort,
  type DailyReportAccountRow,
  type PaymentOrderItem,
  type StatementItem,
} from "../domain/cashier.ports";
import type { BillStatus, PaymentDirection } from "@owl/shared";

const AUTO_MATCH_WINDOW_DAYS = 7;
const AMOUNT_MIN = 0;
const UNIQUE_VIOLATION_CODE = "P2002";

@Injectable()
export class CashierService {
  constructor(@Inject(CASHIER_REPOSITORY) private readonly repo: CashierRepositoryPort) {}

  async listAccounts() {
    return this.repo.listAccounts();
  }

  async createAccount(input: Parameters<CashierRepositoryPort["createAccount"]>[0]) {
    if (toCents(input.minBalance) < 0) throw new BadRequestException("红线余额不能为负");
    return this.repo.createAccount(input);
  }

  async updateAccount(id: number, input: Parameters<CashierRepositoryPort["updateAccount"]>[1]) {
    const found = await this.repo.updateAccount(id, input);
    if (!found) throw new NotFoundException("资金账户不存在");
  }

  async listOrders(query: { status?: string; page: number; pageSize: number }) {
    return this.repo.listOrders(query);
  }

  async createOrder(input: Parameters<CashierRepositoryPort["createOrder"]>[0]): Promise<PaymentOrderItem> {
    if (toCents(input.amount) <= AMOUNT_MIN) throw new BadRequestException("金额必须大于 0");
    const account = await this.repo.findAccount(input.bankAccountId);
    if (!account) throw new NotFoundException("资金账户不存在");
    return this.repo.createOrder(input);
  }

  /** 标记已付款：必须有飞书审批单号；触碰现金红线（付后余额低于红线）则阻断 */
  async markPaid(id: number, paidAt: string, operatorId: number): Promise<void> {
    const order = await this.repo.findOrder(id);
    if (!order) throw new NotFoundException("收付款单不存在");
    if (order.status === "paid") throw new ConflictException("该单据已标记付款");
    if (!order.approvalNo) throw new BadRequestException("未填飞书审批单号，不能标记已付款");

    const account = await this.repo.findAccount(order.bankAccountId);
    if (account) {
      const movements = await this.repo.accountMovements(order.bankAccountId, paidAt);
      const balanceCents = toCents(movements.income) - toCents(movements.expense);
      const delta = order.direction === "out" ? -toCents(order.amount) : toCents(order.amount);
      const projected = balanceCents + delta;
      if (projected < toCents(account.minBalance)) {
        throw new BadRequestException(
          `触碰现金红线：付款后余额 ${fromCents(projected)} 低于红线 ${account.minBalance}`
        );
      }
    }

    const result = await this.repo.markPaid(id, paidAt, operatorId);
    if (result === "not_found") throw new NotFoundException("收付款单不存在");
    if (result === "already_paid") throw new ConflictException("该单据已标记付款");
  }

  async listStatements(query: Parameters<CashierRepositoryPort["listStatements"]>[0]) {
    return this.repo.listStatements(query);
  }

  async importStatements(rows: Parameters<CashierRepositoryPort["importStatements"]>[0]) {
    for (const row of rows) {
      if (toCents(row.amount) <= AMOUNT_MIN) throw new BadRequestException("流水金额必须大于 0");
      const account = await this.repo.findAccount(row.bankAccountId);
      if (!account) throw new NotFoundException(`资金账户 ${row.bankAccountId} 不存在`);
    }
    const imported = await this.repo.importStatements(rows);
    const matched = await this.repo.autoMatch(AUTO_MATCH_WINDOW_DAYS);
    return { imported, matched };
  }

  async autoMatch() {
    return this.repo.autoMatch(AUTO_MATCH_WINDOW_DAYS);
  }

  async dailyReport(date: string): Promise<DailyReportAccountRow[]> {
    const [accounts, movements] = await Promise.all([this.repo.listAccounts(), this.repo.dailyMovements(date)]);
    return movements.map((row) => {
      const account = accounts.find((item) => item.id === row.bankAccountId);
      const balance = fromCents(toCents(row.opening) + toCents(row.income) - toCents(row.expense));
      return {
        bankAccountId: row.bankAccountId,
        name: account?.name ?? "-",
        type: account?.type ?? "bank",
        opening: row.opening,
        income: row.income,
        expense: row.expense,
        balance,
        minBalance: account?.minBalance ?? "0.00",
        redLineHit: toCents(balance) < toCents(account?.minBalance ?? "0"),
      };
    });
  }

  /** 日记账：按账户与日期区间列流水并逐行滚存余额（流水为资金变动事实源） */
  async journal(
    bankAccountId: number,
    from: string,
    to: string
  ): Promise<{
    bankAccountName: string;
    opening: string;
    lines: (Omit<StatementItem, "bankAccountId" | "bankAccountName" | "matchedOrderId" | "matchedAt"> & {
      balance: string;
    })[];
    closing: string;
  }> {
    const account = await this.repo.findAccount(bankAccountId);
    if (!account) throw new NotFoundException("资金账户不存在");
    const before = await this.repo.accountMovements(bankAccountId, from);
    let balance = toCents(before.income) - toCents(before.expense);
    const result = await this.repo.listStatements({ bankAccountId, from, to, page: 1, pageSize: 500 });
    const asc = [...result.items].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
    const lines = asc.map((stmt) => {
      balance += stmt.direction === "in" ? toCents(stmt.amount) : -toCents(stmt.amount);
      return {
        id: stmt.id,
        occurredAt: stmt.occurredAt,
        direction: stmt.direction,
        amount: stmt.amount,
        counterparty: stmt.counterparty,
        summary: stmt.summary,
        balance: fromCents(balance),
      };
    });
    return {
      bankAccountName: account.name,
      opening: fromCents(toCents(before.income) - toCents(before.expense)),
      lines,
      closing: fromCents(balance),
    };
  }

  async listBills(): Promise<BillItem[]> {
    return this.repo.listBills();
  }

  async createBill(input: Omit<BillItem, "id" | "status"> & { status?: BillStatus }): Promise<BillItem> {
    if (toCents(input.amount) <= AMOUNT_MIN) throw new BadRequestException("金额必须大于 0");
    try {
      return await this.repo.createBill(input);
    } catch (error) {
      if (error instanceof Error && "code" in error && (error as { code?: string }).code === UNIQUE_VIOLATION_CODE) {
        throw new ConflictException("票据号已存在");
      }
      throw error;
    }
  }

  async updateBillStatus(id: number, status: BillStatus, remark?: string | null): Promise<void> {
    const found = await this.repo.updateBillStatus(id, status, remark ?? null);
    if (!found) throw new NotFoundException("票据不存在");
  }
}

export type { PaymentDirection };
