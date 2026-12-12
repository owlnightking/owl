import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import type { PrismaClient } from "@owl/database";
import type { PayrollDeptRow, PayrollPushInput, PayrollPushItem, PayrollRepositoryPort } from "../domain/payroll.ports";

@Injectable()
export class PrismaPayrollRepository implements PayrollRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  async findPush(period: string): Promise<PayrollPushItem | null> {
    const row = await this.prisma.payrollPush.findFirst({ where: { period, deletedAt: null } });
    if (!row) return null;
    return {
      id: row.id,
      period: row.period,
      rows: Array.isArray(row.payload) ? (row.payload as unknown as PayrollDeptRow[]) : [],
      voucherIds: Array.isArray(row.voucherIds) ? (row.voucherIds as unknown as number[]) : [],
      createdAt: row.createdAt.toISOString(),
    };
  }

  async createPush(input: PayrollPushInput & { voucherIds: number[] }): Promise<PayrollPushItem> {
    const row = await this.prisma.payrollPush.create({
      data: {
        period: input.period,
        payload: input.rows as unknown as object[],
        voucherIds: input.voucherIds,
        operatorId: input.operatorId,
      },
    });
    return {
      id: row.id,
      period: row.period,
      rows: input.rows,
      voucherIds: input.voucherIds,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async findPeriodClose(period: string): Promise<{ status: string; closedAt: string | null } | null> {
    const row = await this.prisma.periodClose.findFirst({ where: { period, deletedAt: null } });
    if (!row) return null;
    return { status: row.status, closedAt: row.closedAt ? row.closedAt.toISOString() : null };
  }

  async closePeriod(period: string, operatorId: number): Promise<boolean> {
    const row = await this.prisma.periodClose.upsert({
      where: { period },
      update: { status: "closed", closedBy: operatorId, closedAt: new Date(), deletedAt: null },
      create: { period, status: "closed", closedBy: operatorId, closedAt: new Date() },
    });
    return row.status === "closed";
  }
}
