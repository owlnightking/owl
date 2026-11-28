import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import type { PrismaClient } from "@owl/database";
import { PROMOTION_STATUS, type PromotionStatus } from "@owl/shared";
import type {
  ActivePromotionBrief,
  PromotionCreateInput,
  PromotionDefenseCommand,
  PromotionItem,
  PromotionQuery,
  PromotionRepositoryPort,
} from "../domain/promotion.ports";

const ACTIVE_STATUSES: PromotionStatus[] = [PROMOTION_STATUS.APPLIED, PROMOTION_STATUS.DEFENDING];

interface PromotionRow {
  id: number;
  userId: number;
  fromGrade: string;
  toGrade: string;
  track: string;
  status: string;
  defenseMaterialUrl: string | null;
  defenseTeacherId: number | null;
  defenseTeacherName: string | null;
  defenseComment: string | null;
  defendedAt: Date | null;
  approverId: number | null;
  approvedAt: Date | null;
  createdAt: Date;
  user?: { name: string; avatar72?: string | null; employeeNo?: string | null } | null;
}

@Injectable()
export class PrismaPromotionRepository implements PromotionRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  private readonly userSelect = { name: true, avatar72: true, employeeNo: true } as const;

  private toItem(raw: PromotionRow): PromotionItem {
    return {
      id: raw.id,
      userId: raw.userId,
      userName: raw.user?.name ?? "",
      userAvatar: raw.user?.avatar72 ?? null,
      employeeNo: raw.user?.employeeNo ?? null,
      fromGrade: raw.fromGrade,
      toGrade: raw.toGrade,
      track: raw.track,
      status: raw.status as PromotionStatus,
      defenseMaterialUrl: raw.defenseMaterialUrl,
      defenseTeacherId: raw.defenseTeacherId,
      defenseTeacherName: raw.defenseTeacherName,
      defenseComment: raw.defenseComment,
      defendedAt: raw.defendedAt,
      approverId: raw.approverId,
      approvedAt: raw.approvedAt,
      createdAt: raw.createdAt,
    };
  }

  async list(query: PromotionQuery): Promise<{ items: PromotionItem[]; total: number }> {
    const where: Record<string, unknown> = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.keyword) where.user = { name: { contains: query.keyword } };

    const [rows, total] = await Promise.all([
      this.prisma.promotionApplication.findMany({
        where,
        include: { user: { select: this.userSelect } },
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.promotionApplication.count({ where }),
    ]);
    return { items: rows.map((row) => this.toItem(row)), total };
  }

  async findById(id: number): Promise<PromotionItem | null> {
    const row = await this.prisma.promotionApplication.findUnique({
      where: { id, deletedAt: null },
      include: { user: { select: this.userSelect } },
    });
    return row ? this.toItem(row) : null;
  }

  async findActiveByUser(userId: number): Promise<ActivePromotionBrief | null> {
    const row = await this.prisma.promotionApplication.findFirst({
      where: { userId, deletedAt: null, status: { in: ACTIVE_STATUSES } },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true, toGrade: true, createdAt: true },
    });
    if (!row) return null;
    return { ...row, status: row.status as PromotionStatus };
  }

  async create(userId: number, fromGrade: string, input: PromotionCreateInput): Promise<PromotionItem> {
    const row = await this.prisma.promotionApplication.create({
      data: { userId, fromGrade, toGrade: input.targetGrade, track: input.track },
      include: { user: { select: this.userSelect } },
    });
    return this.toItem(row);
  }

  async approve(id: number, approverId: number): Promise<boolean> {
    const updated = await this.prisma.promotionApplication.updateMany({
      where: { id, deletedAt: null, status: PROMOTION_STATUS.APPLIED },
      data: { status: PROMOTION_STATUS.DEFENDING, approverId, approvedAt: new Date() },
    });
    return updated.count > 0;
  }

  async completeDefense(id: number, approverId: number, command: PromotionDefenseCommand): Promise<boolean> {
    const target = await this.prisma.promotionApplication.findFirst({
      where: { id, deletedAt: null, status: PROMOTION_STATUS.DEFENDING },
      select: { id: true, userId: true },
    });
    if (!target) return false;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.promotionApplication.updateMany({
        where: { id: target.id, deletedAt: null, status: PROMOTION_STATUS.DEFENDING },
        data: {
          status: command.outcome.status,
          defenseMaterialUrl: command.defenseMaterialUrl ?? null,
          defenseTeacherId: command.defenseTeacherId ?? null,
          defenseTeacherName: command.defenseTeacherName ?? null,
          defenseComment: command.defenseComment ?? null,
          defendedAt: new Date(),
          approverId,
        },
      });
      if (updated.count === 0) return false;

      await tx.user.update({
        where: { id: target.userId },
        data: {
          grade: command.outcome.newGrade,
          exp: command.outcome.newExp,
          promotionFailCount: command.outcome.newFailCount,
        },
      });
      return true;
    });
  }
}
