import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import { Prisma } from "@owl/database";
import type { PrismaClient } from "@owl/database";
import { USAGE_TOP_LIMIT } from "../domain/usage-stats.constants";
import type {
  UsageDailyTrendData,
  UsageEventRecordInput,
  UsageHeatmapCellData,
  UsageOverviewData,
  UsageOverviewFilter,
  UsageStatsRepositoryPort,
} from "../domain/usage-stats.ports";

@Injectable()
export class PrismaUsageStatsRepository implements UsageStatsRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  async insert(event: UsageEventRecordInput): Promise<void> {
    await this.prisma.usageEvent.create({
      data: {
        userId: event.userId ?? null,
        app: event.app,
        module: event.module,
        page: event.page,
        eventType: event.eventType,
        action: event.action ?? null,
        durationMs: event.durationMs ?? null,
      },
    });
  }

  async overview(filter: UsageOverviewFilter): Promise<UsageOverviewData> {
    const [summary, heatmap, dailyTrend, topPages, topActions, dimensions] = await Promise.all([
      this.loadSummary(filter),
      this.loadHeatmap(filter),
      this.loadDailyTrend(filter),
      this.loadTopPages(filter),
      this.loadTopActions(filter),
      this.loadDimensions(filter),
    ]);
    return { summary, heatmap, dailyTrend, topPages, topActions, dimensions };
  }

  /** 三级筛选 + 时间窗的公共 where 片段（软删除过滤由各查询自行拼入） */
  private scopeOf(filter: UsageOverviewFilter) {
    return {
      ...(filter.app ? { app: filter.app } : {}),
      ...(filter.module ? { module: filter.module } : {}),
      ...(filter.page ? { page: filter.page } : {}),
      createdAt: { gte: filter.from, lt: filter.to },
    };
  }

  private async loadSummary(filter: UsageOverviewFilter) {
    const where = { deletedAt: null, ...this.scopeOf(filter) };
    const pageviewWhere = { ...where, eventType: "pageview" };
    const [pageviews, actions, durationAgg, distinctUsers] = await Promise.all([
      this.prisma.usageEvent.count({ where: pageviewWhere }),
      this.prisma.usageEvent.count({ where: { ...where, eventType: "action" } }),
      this.prisma.usageEvent.aggregate({
        where: { ...pageviewWhere, durationMs: { not: null } },
        _avg: { durationMs: true },
      }),
      this.prisma.usageEvent.findMany({
        where,
        distinct: ["userId"],
        select: { userId: true },
      }),
    ]);
    const activeUsers = distinctUsers.filter((row) => row.userId !== null).length;
    return {
      activeUsers,
      pageviews,
      avgDurationMs: Math.round(durationAgg._avg.durationMs ?? 0),
      actions,
    };
  }

  /** 热力图按星期 × 小时聚合 pageview（date_part 需在 SQL 侧算，groupBy 做不到） */
  private async loadHeatmap(filter: UsageOverviewFilter): Promise<UsageHeatmapCellData[]> {
    const rows = await this.prisma.$queryRaw<Array<{ dow: number; hour: number; count: number }>>(
      Prisma.sql`
        SELECT
          EXTRACT(DOW FROM "created_at")::int AS dow,
          EXTRACT(HOUR FROM "created_at")::int AS hour,
          COUNT(*)::int AS count
        FROM "usage_event"
        WHERE "deleted_at" IS NULL
          AND "event_type" = 'pageview'
          AND "created_at" >= ${filter.from}
          AND "created_at" < ${filter.to}
          ${this.optionalEq("app", filter.app)}
          ${this.optionalEq("module", filter.module)}
          ${this.optionalEq("page", filter.page)}
        GROUP BY 1, 2
      `
    );
    return rows.map((row) => ({ dayOfWeek: row.dow, hour: row.hour, count: row.count }));
  }

  private async loadDailyTrend(filter: UsageOverviewFilter): Promise<UsageDailyTrendData[]> {
    const rows = await this.prisma.$queryRaw<Array<{ day: string; users: number; views: number }>>(
      Prisma.sql`
        SELECT
          TO_CHAR(date_trunc('day', "created_at"), 'YYYY-MM-DD') AS day,
          COUNT(DISTINCT "user_id")::int AS users,
          COUNT(*)::int AS views
        FROM "usage_event"
        WHERE "deleted_at" IS NULL
          AND "event_type" = 'pageview'
          AND "created_at" >= ${filter.from}
          AND "created_at" < ${filter.to}
          ${this.optionalEq("app", filter.app)}
          ${this.optionalEq("module", filter.module)}
          ${this.optionalEq("page", filter.page)}
        GROUP BY 1
        ORDER BY 1
      `
    );
    return rows.map((row) => ({ day: row.day, users: row.users, views: row.views }));
  }

  private async loadTopPages(filter: UsageOverviewFilter) {
    const where = { deletedAt: null, ...this.scopeOf(filter) };
    const rows = await this.prisma.usageEvent.groupBy({
      by: ["page"],
      where: { ...where, eventType: "pageview" },
      _count: { _all: true },
      _avg: { durationMs: true },
      orderBy: { _count: { page: "desc" } },
      take: USAGE_TOP_LIMIT,
    });
    return rows.map((row) => ({
      key: row.page,
      count: row._count._all,
      avgDurationMs: Math.round(row._avg.durationMs ?? 0),
    }));
  }

  private async loadTopActions(filter: UsageOverviewFilter) {
    const where = { deletedAt: null, ...this.scopeOf(filter) };
    const rows = await this.prisma.usageEvent.groupBy({
      by: ["action"],
      where: { ...where, eventType: "action", action: { not: null } },
      _count: { _all: true },
      orderBy: { _count: { action: "desc" } },
      take: USAGE_TOP_LIMIT,
    });
    return rows.map((row) => ({ key: row.action ?? "", count: row._count._all }));
  }

  /** 维度级联：apps 不受 app 筛选影响，modules 受 app 影响，pages 受 app+module 影响 */
  private async loadDimensions(filter: UsageOverviewFilter): Promise<{
    apps: string[];
    modules: string[];
    pages: string[];
  }> {
    const range = { createdAt: { gte: filter.from, lt: filter.to }, deletedAt: null };
    const [apps, modules, pages] = await Promise.all([
      this.prisma.usageEvent.findMany({
        where: range,
        distinct: ["app"],
        select: { app: true },
        orderBy: { app: "asc" },
      }),
      this.prisma.usageEvent.findMany({
        where: {
          ...range,
          ...(filter.app ? { app: filter.app } : {}),
        },
        distinct: ["module"],
        select: { module: true },
        orderBy: { module: "asc" },
      }),
      this.prisma.usageEvent.findMany({
        where: {
          ...range,
          ...(filter.app ? { app: filter.app } : {}),
          ...(filter.module ? { module: filter.module } : {}),
        },
        distinct: ["page"],
        select: { page: true },
        orderBy: { page: "asc" },
      }),
    ]);
    return {
      apps: apps.map((row) => row.app),
      modules: modules.map((row) => row.module),
      pages: pages.map((row) => row.page),
    };
  }

  private optionalEq(column: "app" | "module" | "page", value?: string) {
    if (!value) return Prisma.empty;
    return Prisma.sql`AND "${Prisma.raw(column)}" = ${value}`;
  }
}
