import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import type { Prisma, PrismaClient } from "@owl/database";
import type { TransferType } from "@owl/shared";
import type {
  TransferCreateInput,
  TransferItem,
  TransferQuery,
  TransferRepositoryPort,
} from "../domain/transfer.ports";

const TRANSFER_INCLUDE = {
  user: {
    select: {
      name: true,
      avatar72: true,
      employeeNo: true,
      department: { select: { name: true } },
    },
  },
} satisfies Prisma.EmployeeTransferInclude;

type TransferRow = Prisma.EmployeeTransferGetPayload<{ include: typeof TRANSFER_INCLUDE }>;

function toItem(row: TransferRow, operatorNames: Map<number, string>): TransferItem {
  return {
    id: row.id,
    userId: row.userId,
    userName: row.user?.name ?? "",
    userAvatar: row.user?.avatar72 ?? null,
    employeeNo: row.user?.employeeNo ?? null,
    departmentName: row.user?.department?.name ?? null,
    type: row.type as TransferType,
    fromValue: row.fromValue,
    toValue: row.toValue,
    effectiveAt: row.effectiveAt.toISOString(),
    approvalNo: row.approvalNo,
    remark: row.remark,
    operatorId: row.operatorId,
    operatorName: operatorNames.get(row.operatorId) ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class PrismaTransferRepository implements TransferRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  async list(query: TransferQuery): Promise<{ items: TransferItem[]; total: number }> {
    const where: Prisma.EmployeeTransferWhereInput = { deletedAt: null };
    if (query.type) where.type = query.type;
    if (query.effectiveFrom || query.effectiveTo) {
      where.effectiveAt = {};
      if (query.effectiveFrom) where.effectiveAt.gte = new Date(query.effectiveFrom);
      if (query.effectiveTo) where.effectiveAt.lte = new Date(query.effectiveTo);
    }
    if (query.keyword) {
      where.user = {
        OR: [{ name: { contains: query.keyword } }, { employeeNo: { contains: query.keyword } }],
      };
    }

    const [rows, total] = await Promise.all([
      this.prisma.employeeTransfer.findMany({
        where,
        include: TRANSFER_INCLUDE,
        orderBy: [{ effectiveAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.employeeTransfer.count({ where }),
    ]);

    const operatorNames = await this.loadOperatorNames(rows.map((row) => row.operatorId));
    return { items: rows.map((row) => toItem(row, operatorNames)), total };
  }

  async listByUser(userId: number): Promise<TransferItem[]> {
    const rows = await this.prisma.employeeTransfer.findMany({
      where: { userId, deletedAt: null },
      include: TRANSFER_INCLUDE,
      orderBy: [{ effectiveAt: "desc" }, { id: "desc" }],
    });
    const operatorNames = await this.loadOperatorNames(rows.map((row) => row.operatorId));
    return rows.map((row) => toItem(row, operatorNames));
  }

  async create(input: TransferCreateInput): Promise<TransferItem | null> {
    const row = await this.prisma.employeeTransfer.create({
      data: {
        userId: input.userId,
        type: input.type,
        fromValue: input.fromValue,
        toValue: input.toValue,
        effectiveAt: new Date(input.effectiveAt),
        approvalNo: input.approvalNo ?? null,
        remark: input.remark ?? null,
        operatorId: input.operatorId,
      },
      include: TRANSFER_INCLUDE,
    });
    const operatorNames = await this.loadOperatorNames([input.operatorId]);
    return toItem(row, operatorNames);
  }

  async userExists(userId: number): Promise<boolean> {
    const count = await this.prisma.user.count({ where: { id: userId, deletedAt: null } });
    return count > 0;
  }

  private async loadOperatorNames(ids: number[]): Promise<Map<number, string>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: unique }, deletedAt: null },
      select: { id: true, name: true },
    });
    return new Map(users.map((user) => [user.id, user.name]));
  }
}
