import { Injectable } from "@nestjs/common";
import { PrismaClient } from "@owl/database";
import type {
  ContractReminderRepositoryPort,
  ExpiringContractUser,
  NotificationDraft,
} from "../domain/contract-reminder.ports";

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const ADMIN_GROUP_CODE = "system_admin";
const REMINDER_TYPE = "contract_reminder";

@Injectable()
export class PrismaContractReminderRepository implements ContractReminderRepositoryPort {
  constructor(private readonly prisma: PrismaClient) {}

  async findExpiringUsers(withinDays: number, now: Date): Promise<ExpiringContractUser[]> {
    const windowStart = new Date(now.getTime() - withinDays * MILLISECONDS_PER_DAY);
    const windowEnd = new Date(now.getTime() + withinDays * MILLISECONDS_PER_DAY);
    const rows = await this.prisma.user.findMany({
      where: {
        deletedAt: null,
        contractEndAt: { gte: windowStart, lte: windowEnd },
      },
      select: { id: true, name: true, contractEndAt: true },
      orderBy: { contractEndAt: "asc" },
    });
    return rows
      .filter((row) => row.contractEndAt !== null)
      .map((row) => ({ userId: row.id, name: row.name, contractEndAt: row.contractEndAt as Date }));
  }

  async findAdminUserIds(): Promise<number[]> {
    const group = await this.prisma.userGroup.findFirst({
      where: { code: ADMIN_GROUP_CODE, deletedAt: null },
      include: {
        members: { where: { deletedAt: null }, select: { userId: true } },
      },
    });
    if (!group) return [];
    const memberIds = group.members.map((member) => member.userId);
    if (memberIds.length === 0) return [];
    const active = await this.prisma.user.findMany({
      where: { id: { in: memberIds }, deletedAt: null },
      select: { id: true },
    });
    return active.map((user) => user.id);
  }

  async findExistingReminderKeys(drafts: NotificationDraft[]): Promise<Set<string>> {
    if (drafts.length === 0) return new Set();
    const userIds = [...new Set(drafts.map((draft) => draft.userId))];
    const contents = [...new Set(drafts.map((draft) => draft.content))];
    const rows = await this.prisma.notification.findMany({
      where: { type: REMINDER_TYPE, deletedAt: null, userId: { in: userIds }, content: { in: contents } },
      select: { userId: true, content: true },
    });
    return new Set(rows.map((row) => `${row.userId} ${row.content}`));
  }

  async createNotifications(drafts: NotificationDraft[]): Promise<number> {
    if (drafts.length === 0) return 0;
    const result = await this.prisma.notification.createMany({
      data: drafts.map((draft) => ({
        userId: draft.userId,
        title: draft.title,
        content: draft.content,
        type: draft.type,
        channel: draft.channel,
      })),
    });
    return result.count;
  }
}
