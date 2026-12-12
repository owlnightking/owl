import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import { Prisma, type PrismaClient } from "@owl/database";
import { fromCents, toCents } from "../domain/finance.logic";
import type {
  ExpenseClaimCreateInput,
  ExpenseClaimItem,
  ExpenseRepositoryPort,
  LoanCreateInput,
  LoanItem,
} from "../domain/expense.ports";

function amountText(value: Prisma.Decimal | string | number): string {
  return fromCents(toCents(value.toString()));
}

function dateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

@Injectable()
export class PrismaExpenseRepository implements ExpenseRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  async listClaims(query: {
    status?: string;
    keyword?: string;
    page: number;
    pageSize: number;
  }): Promise<{ items: ExpenseClaimItem[]; total: number }> {
    const where: Prisma.ExpenseClaimWhereInput = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.keyword) {
      where.OR = [{ claimNo: { contains: query.keyword } }, { summary: { contains: query.keyword } }];
    }
    const [rows, total] = await Promise.all([
      this.prisma.expenseClaim.findMany({
        where,
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.expenseClaim.count({ where }),
    ]);
    const names = await this.userNames(rows.map((row) => row.userId));
    const accounts = await this.accountMap();
    return {
      items: rows.map((row) => this.toClaimItem(row, names, accounts)),
      total,
    };
  }

  async findClaim(id: number): Promise<ExpenseClaimItem | null> {
    const row = await this.prisma.expenseClaim.findFirst({ where: { id, deletedAt: null } });
    return row ? this.hydrateClaim(row) : null;
  }

  async findClaimBySource(importSourceId: string): Promise<ExpenseClaimItem | null> {
    const row = await this.prisma.expenseClaim.findFirst({ where: { importSourceId, deletedAt: null } });
    return row ? this.hydrateClaim(row) : null;
  }

  private async hydrateClaim(row: Prisma.ExpenseClaimGetPayload<Record<string, never>>): Promise<ExpenseClaimItem> {
    const names = await this.userNames([row.userId]);
    const accounts = await this.accountMap();
    return this.toClaimItem(row, names, accounts);
  }

  async createClaim(input: ExpenseClaimCreateInput, claimNo: string): Promise<ExpenseClaimItem> {
    const row = await this.prisma.expenseClaim.create({
      data: {
        claimNo,
        userId: input.userId,
        accountId: input.accountId,
        amount: new Prisma.Decimal(input.amount),
        summary: input.summary,
        approvalNo: input.approvalNo ?? null,
        invoiceNos: input.invoiceNos ?? [],
        fileIds: input.fileIds ?? [],
        loanId: input.loanId ?? null,
        importSourceId: input.importSourceId ?? null,
        occurredAt: dateOnly(input.occurredAt),
        remark: input.remark ?? null,
        operatorId: input.operatorId,
        status: input.importSourceId ? "approved" : "draft",
      },
    });
    return this.hydrateClaim(row);
  }

  async transitionClaim(
    id: number,
    action: "approve" | "reject" | "pay",
    extra?: { paymentOrderId?: number; voucherId?: number; loanWriteOff?: string }
  ): Promise<"ok" | "not_found" | "bad_state"> {
    const exists = await this.prisma.expenseClaim.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!exists) return "not_found";
    const data: Prisma.ExpenseClaimUncheckedUpdateInput = {};
    if (action === "approve") data.status = "approved";
    if (action === "reject") data.status = "rejected";
    if (action === "pay") {
      data.status = "paid";
      if (extra?.paymentOrderId !== undefined) data.paymentOrderId = extra.paymentOrderId;
      if (extra?.voucherId !== undefined) data.voucherId = extra.voucherId;
      if (extra?.loanWriteOff !== undefined) data.loanWriteOff = new Prisma.Decimal(extra.loanWriteOff);
    }
    const from = action === "approve" || action === "reject" ? "draft" : "approved";
    const result = await this.prisma.expenseClaim.updateMany({ where: { id, status: from, deletedAt: null }, data });
    return result.count > 0 ? "ok" : "bad_state";
  }

  async userExists(userId: number): Promise<boolean> {
    const count = await this.prisma.user.count({ where: { id: userId, deletedAt: null } });
    return count > 0;
  }

  async findLoan(id: number): Promise<LoanItem | null> {
    const row = await this.prisma.loan.findFirst({ where: { id, deletedAt: null } });
    if (!row) return null;
    const names = await this.userNames([row.userId]);
    return {
      id: row.id,
      userId: row.userId,
      userName: names.get(row.userId) ?? "-",
      amount: amountText(row.amount),
      loanDate: row.loanDate.toISOString(),
      status: row.status as "outstanding" | "cleared",
      writeOffAmount: amountText(row.writeOffAmount),
      approvalNo: row.approvalNo,
      remark: row.remark,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async listLoans(userId?: number): Promise<LoanItem[]> {
    const rows = await this.prisma.loan.findMany({
      where: { deletedAt: null, ...(userId !== undefined ? { userId } : {}) },
      orderBy: { id: "desc" },
    });
    const names = await this.userNames(rows.map((row) => row.userId));
    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      userName: names.get(row.userId) ?? "-",
      amount: amountText(row.amount),
      loanDate: row.loanDate.toISOString(),
      status: row.status as "outstanding" | "cleared",
      writeOffAmount: amountText(row.writeOffAmount),
      approvalNo: row.approvalNo,
      remark: row.remark,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async createLoan(input: LoanCreateInput): Promise<LoanItem> {
    const row = await this.prisma.loan.create({
      data: {
        userId: input.userId,
        amount: new Prisma.Decimal(input.amount),
        loanDate: dateOnly(input.loanDate),
        approvalNo: input.approvalNo ?? null,
        remark: input.remark ?? null,
        operatorId: input.operatorId,
      },
    });
    const names = await this.userNames([row.userId]);
    return {
      id: row.id,
      userId: row.userId,
      userName: names.get(row.userId) ?? "-",
      amount: amountText(row.amount),
      loanDate: row.loanDate.toISOString(),
      status: "outstanding",
      writeOffAmount: "0.00",
      approvalNo: row.approvalNo,
      remark: row.remark,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async accumulateLoanWriteOff(loanId: number, amount: string): Promise<void> {
    const loan = await this.prisma.loan.findFirst({ where: { id: loanId, deletedAt: null } });
    if (!loan) return;
    const writeOff = toCents(loan.writeOffAmount.toString()) + toCents(amount);
    const cleared = writeOff >= toCents(loan.amount.toString());
    await this.prisma.loan.update({
      where: { id: loanId },
      data: { writeOffAmount: new Prisma.Decimal(fromCents(writeOff)), status: cleared ? "cleared" : "outstanding" },
    });
  }

  async claimNoExists(claimNo: string): Promise<boolean> {
    const count = await this.prisma.expenseClaim.count({ where: { claimNo } });
    return count > 0;
  }

  private toClaimItem(
    row: Prisma.ExpenseClaimGetPayload<Record<string, never>>,
    names: Map<number, string>,
    accounts: Map<number, { code: string; name: string }>
  ): ExpenseClaimItem {
    return {
      id: row.id,
      claimNo: row.claimNo,
      userId: row.userId,
      userName: names.get(row.userId) ?? "-",
      accountId: row.accountId,
      accountCode: accounts.get(row.accountId)?.code ?? "-",
      accountName: accounts.get(row.accountId)?.name ?? "-",
      amount: amountText(row.amount),
      summary: row.summary,
      status: row.status as ExpenseClaimItem["status"],
      approvalNo: row.approvalNo,
      invoiceNos: (Array.isArray(row.invoiceNos) ? row.invoiceNos : []) as string[],
      fileIds: (Array.isArray(row.fileIds) ? row.fileIds : []) as number[],
      loanId: row.loanId,
      loanWriteOff: amountText(row.loanWriteOff),
      paymentOrderId: row.paymentOrderId,
      voucherId: row.voucherId,
      occurredAt: row.occurredAt.toISOString(),
      remark: row.remark,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private async userNames(ids: number[]): Promise<Map<number, string>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: unique }, deletedAt: null },
      select: { id: true, name: true },
    });
    return new Map(users.map((user) => [user.id, user.name]));
  }

  private async accountMap(): Promise<Map<number, { code: string; name: string }>> {
    const rows = await this.prisma.account.findMany({
      where: { deletedAt: null },
      select: { id: true, code: true, name: true },
    });
    return new Map(rows.map((row) => [row.id, { code: row.code, name: row.name }]));
  }
}
