import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import { Prisma, type PrismaClient } from "@owl/database";
import type { BankAccountType, BillStatus, PaymentDirection, PaymentOrderStatus } from "@owl/shared";
import { fromCents, toCents } from "../domain/finance.logic";
import type {
  BankAccountItem,
  BillItem,
  CashierRepositoryPort,
  DailyReportAccountRow,
  PaymentOrderItem,
  StatementItem,
} from "../domain/cashier.ports";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const RECORD_NOT_FOUND_CODE = "P2025";

function amountText(value: Prisma.Decimal | string | number): string {
  return fromCents(toCents(value.toString()));
}

function dateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

@Injectable()
export class PrismaCashierRepository implements CashierRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  async listAccounts(): Promise<BankAccountItem[]> {
    const rows = await this.prisma.bankAccount.findMany({ where: { deletedAt: null }, orderBy: { id: "asc" } });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      type: row.type as BankAccountType,
      accountNo: row.accountNo,
      bankName: row.bankName,
      minBalance: amountText(row.minBalance),
      enabled: row.enabled,
      remark: row.remark,
    }));
  }

  async createAccount(input: Omit<BankAccountItem, "id">): Promise<BankAccountItem> {
    const row = await this.prisma.bankAccount.create({
      data: {
        name: input.name,
        type: input.type,
        accountNo: input.accountNo,
        bankName: input.bankName,
        minBalance: new Prisma.Decimal(input.minBalance),
        enabled: input.enabled,
        remark: input.remark,
      },
    });
    return { ...input, id: row.id };
  }

  async updateAccount(id: number, input: Partial<Omit<BankAccountItem, "id">>): Promise<boolean> {
    const data: Prisma.BankAccountUncheckedUpdateInput = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.type !== undefined) data.type = input.type;
    if (input.accountNo !== undefined) data.accountNo = input.accountNo;
    if (input.bankName !== undefined) data.bankName = input.bankName;
    if (input.minBalance !== undefined) data.minBalance = new Prisma.Decimal(input.minBalance);
    if (input.enabled !== undefined) data.enabled = input.enabled;
    if (input.remark !== undefined) data.remark = input.remark;
    const result = await this.prisma.bankAccount.updateMany({ where: { id, deletedAt: null }, data });
    return result.count > 0;
  }

  async findAccount(id: number): Promise<BankAccountItem | null> {
    const row = await this.prisma.bankAccount.findFirst({ where: { id, deletedAt: null } });
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      type: row.type as BankAccountType,
      accountNo: row.accountNo,
      bankName: row.bankName,
      minBalance: amountText(row.minBalance),
      enabled: row.enabled,
      remark: row.remark,
    };
  }

  async listOrders(query: {
    status?: string;
    page: number;
    pageSize: number;
  }): Promise<{ items: PaymentOrderItem[]; total: number }> {
    const where: Prisma.PaymentOrderWhereInput = { deletedAt: null };
    if (query.status) where.status = query.status;
    const [rows, total] = await Promise.all([
      this.prisma.paymentOrder.findMany({
        where,
        include: { bankAccount: { select: { name: true } } },
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.paymentOrder.count({ where }),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        direction: row.direction as PaymentDirection,
        bankAccountId: row.bankAccountId,
        bankAccountName: row.bankAccount?.name ?? "-",
        amount: amountText(row.amount),
        counterparty: row.counterparty,
        summary: row.summary,
        approvalNo: row.approvalNo,
        status: row.status as PaymentOrderStatus,
        paidAt: row.paidAt ? row.paidAt.toISOString() : null,
        occurredAt: row.occurredAt.toISOString(),
        remark: row.remark,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
    };
  }

  async createOrder(input: {
    direction: PaymentDirection;
    bankAccountId: number;
    amount: string;
    counterparty?: string | null;
    summary: string;
    approvalNo?: string | null;
    occurredAt: string;
    remark?: string | null;
    operatorId: number | null;
  }): Promise<PaymentOrderItem> {
    const row = await this.prisma.paymentOrder.create({
      data: {
        direction: input.direction,
        bankAccountId: input.bankAccountId,
        amount: new Prisma.Decimal(input.amount),
        counterparty: input.counterparty ?? null,
        summary: input.summary,
        approvalNo: input.approvalNo ?? null,
        occurredAt: dateOnly(input.occurredAt),
        remark: input.remark ?? null,
        operatorId: input.operatorId,
      },
      include: { bankAccount: { select: { name: true } } },
    });
    return {
      id: row.id,
      direction: row.direction as PaymentDirection,
      bankAccountId: row.bankAccountId,
      bankAccountName: row.bankAccount?.name ?? "-",
      amount: amountText(row.amount),
      counterparty: row.counterparty,
      summary: row.summary,
      approvalNo: row.approvalNo,
      status: row.status as PaymentOrderStatus,
      paidAt: null,
      occurredAt: row.occurredAt.toISOString(),
      remark: row.remark,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async findOrder(id: number): Promise<PaymentOrderItem | null> {
    const row = await this.prisma.paymentOrder.findFirst({
      where: { id, deletedAt: null },
      include: { bankAccount: { select: { name: true } } },
    });
    if (!row) return null;
    return {
      id: row.id,
      direction: row.direction as PaymentDirection,
      bankAccountId: row.bankAccountId,
      bankAccountName: row.bankAccount?.name ?? "-",
      amount: amountText(row.amount),
      counterparty: row.counterparty,
      summary: row.summary,
      approvalNo: row.approvalNo,
      status: row.status as PaymentOrderStatus,
      paidAt: row.paidAt ? row.paidAt.toISOString() : null,
      occurredAt: row.occurredAt.toISOString(),
      remark: row.remark,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async markPaid(id: number, paidAt: string, operatorId: number): Promise<"ok" | "not_found" | "already_paid"> {
    const exists = await this.prisma.paymentOrder.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!exists) return "not_found";
    const result = await this.prisma.paymentOrder.updateMany({
      where: { id, status: "pending", deletedAt: null },
      data: { status: "paid", paidAt: dateOnly(paidAt), operatorId },
    });
    return result.count > 0 ? "ok" : "already_paid";
  }

  async listStatements(query: {
    bankAccountId?: number;
    from?: string;
    to?: string;
    matched?: boolean;
    page: number;
    pageSize: number;
  }): Promise<{ items: StatementItem[]; total: number }> {
    const where: Prisma.BankStatementWhereInput = { deletedAt: null };
    if (query.bankAccountId !== undefined) where.bankAccountId = query.bankAccountId;
    if (query.from || query.to) {
      where.occurredAt = {};
      if (query.from) where.occurredAt.gte = dateOnly(query.from);
      if (query.to) where.occurredAt.lte = dateOnly(query.to);
    }
    if (query.matched === true) where.matchedOrderId = { not: null };
    if (query.matched === false) where.matchedOrderId = null;

    const [rows, total] = await Promise.all([
      this.prisma.bankStatement.findMany({
        where,
        include: { bankAccount: { select: { name: true } } },
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.bankStatement.count({ where }),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        bankAccountId: row.bankAccountId,
        bankAccountName: row.bankAccount?.name ?? "-",
        occurredAt: row.occurredAt.toISOString(),
        direction: row.direction as PaymentDirection,
        amount: amountText(row.amount),
        counterparty: row.counterparty,
        summary: row.summary,
        matchedOrderId: row.matchedOrderId,
        matchedAt: row.matchedAt ? row.matchedAt.toISOString() : null,
      })),
      total,
    };
  }

  async importStatements(
    rows: {
      bankAccountId: number;
      occurredAt: string;
      direction: PaymentDirection;
      amount: string;
      counterparty?: string | null;
      summary?: string | null;
    }[]
  ): Promise<number> {
    if (rows.length === 0) return 0;
    const result = await this.prisma.bankStatement.createMany({
      data: rows.map((row) => ({
        bankAccountId: row.bankAccountId,
        occurredAt: dateOnly(row.occurredAt),
        direction: row.direction,
        amount: new Prisma.Decimal(row.amount),
        counterparty: row.counterparty ?? null,
        summary: row.summary ?? null,
      })),
    });
    return result.count;
  }

  async autoMatch(windowDays: number): Promise<number> {
    const statements = await this.prisma.bankStatement.findMany({
      where: { deletedAt: null, matchedOrderId: null },
      orderBy: { occurredAt: "asc" },
    });
    const orders = await this.prisma.paymentOrder.findMany({
      where: { deletedAt: null, status: "pending" },
      orderBy: { occurredAt: "asc" },
    });
    let matched = 0;
    for (const order of orders) {
      const hit = statements.find(
        (stmt) =>
          stmt.matchedOrderId === null &&
          stmt.bankAccountId === order.bankAccountId &&
          stmt.direction === order.direction &&
          toCents(stmt.amount.toString()) === toCents(order.amount.toString()) &&
          Math.abs(stmt.occurredAt.getTime() - order.occurredAt.getTime()) <= windowDays * MS_PER_DAY
      );
      if (!hit) continue;
      await this.prisma.bankStatement.update({
        where: { id: hit.id },
        data: { matchedOrderId: order.id, matchedAt: new Date() },
      });
      hit.matchedOrderId = order.id;
      matched += 1;
    }
    return matched;
  }

  async accountMovements(bankAccountId: number, before: string): Promise<{ income: string; expense: string }> {
    const rows = await this.prisma.bankStatement.findMany({
      where: { bankAccountId, deletedAt: null, occurredAt: { lt: dateOnly(before) } },
      select: { direction: true, amount: true },
    });
    let income = 0;
    let expense = 0;
    for (const row of rows) {
      const cents = toCents(row.amount.toString());
      if (row.direction === "in") income += cents;
      else expense += cents;
    }
    return { income: fromCents(income), expense: fromCents(expense) };
  }

  async dailyMovements(
    date: string
  ): Promise<{ bankAccountId: number; opening: string; income: string; expense: string }[]> {
    const accounts = await this.prisma.bankAccount.findMany({ where: { deletedAt: null, enabled: true } });
    const dayStart = dateOnly(date);
    const dayEnd = new Date(dayStart.getTime() + MS_PER_DAY);
    const [beforeRows, dayRows] = await Promise.all([
      this.prisma.bankStatement.findMany({
        where: { deletedAt: null, occurredAt: { lt: dayStart } },
        select: { bankAccountId: true, direction: true, amount: true },
      }),
      this.prisma.bankStatement.findMany({
        where: { deletedAt: null, occurredAt: { gte: dayStart, lt: dayEnd } },
        select: { bankAccountId: true, direction: true, amount: true },
      }),
    ]);
    return accounts.map((account) => {
      let netBefore = 0;
      let dayIncome = 0;
      let dayExpense = 0;
      for (const row of beforeRows) {
        if (row.bankAccountId !== account.id) continue;
        const cents = toCents(row.amount.toString());
        netBefore += row.direction === "in" ? cents : -cents;
      }
      for (const row of dayRows) {
        if (row.bankAccountId !== account.id) continue;
        const cents = toCents(row.amount.toString());
        if (row.direction === "in") dayIncome += cents;
        else dayExpense += cents;
      }
      return {
        bankAccountId: account.id,
        opening: fromCents(netBefore),
        income: fromCents(dayIncome),
        expense: fromCents(dayExpense),
      };
    });
  }

  async listBills(): Promise<BillItem[]> {
    const rows = await this.prisma.bill.findMany({ where: { deletedAt: null }, orderBy: { id: "desc" } });
    return rows.map((row) => ({
      id: row.id,
      billNo: row.billNo,
      type: row.type,
      amount: amountText(row.amount),
      counterparty: row.counterparty,
      dueAt: row.dueAt ? row.dueAt.toISOString() : null,
      status: row.status as BillStatus,
      remark: row.remark,
    }));
  }

  async createBill(input: Omit<BillItem, "id" | "status"> & { status?: BillStatus }): Promise<BillItem> {
    const row = await this.prisma.bill.create({
      data: {
        billNo: input.billNo,
        type: input.type,
        amount: new Prisma.Decimal(input.amount),
        counterparty: input.counterparty ?? null,
        dueAt: input.dueAt ? dateOnly(input.dueAt) : null,
        status: input.status ?? "holding",
        remark: input.remark ?? null,
      },
    });
    return {
      id: row.id,
      billNo: row.billNo,
      type: row.type,
      amount: amountText(row.amount),
      counterparty: row.counterparty,
      dueAt: row.dueAt ? row.dueAt.toISOString() : null,
      status: row.status as BillStatus,
      remark: row.remark,
    };
  }

  async updateBillStatus(id: number, status: BillStatus, remark?: string | null): Promise<boolean> {
    try {
      await this.prisma.bill.update({ where: { id }, data: { status, remark: remark ?? undefined } });
      return true;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === RECORD_NOT_FOUND_CODE) return false;
      throw error;
    }
  }
}

export type { DailyReportAccountRow };
