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
    const [summary, heatmap, dailyTrend, topPages, topActions, topUsers, topDwell, dimensionTree] = await Promise.all([
      this.loadSummary(filter),
      this.loadHeatmap(filter),
      this.loadDailyTrend(filter),
      this.loadTopPages(filter),
      this.loadTopActions(filter),
      this.loadTopUsers(filter),
      this.loadTopDwell(filter),
      this.loadDimensionTree(filter),
    ]);
    return {
      summary,
      heatmap,
      dailyTrend,
      topPages,
      topActions,
      topUsers,
      topDwell,
      dimensionTree,
    };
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

  /** 使用人榜单：按 pageview 次数排名，附带总停留时长 */
  private async loadTopUsers(filter: UsageOverviewFilter) {
    const rows = await this.prisma.$queryRaw<Array<{ userId: number; pageviews: number; durationMs: number }>>(
      Prisma.sql`
        SELECT
          "user_id" AS "userId",
          COUNT(*)::int AS "pageviews",
          COALESCE(SUM("duration_ms"), 0)::int AS "durationMs"
        FROM "usage_event"
        WHERE "deleted_at" IS NULL
          AND "event_type" = 'pageview'
          AND "user_id" IS NOT NULL
          AND "created_at" >= ${filter.from}
          AND "created_at" < ${filter.to}
          ${this.optionalEq("app", filter.app)}
          ${this.optionalEq("module", filter.module)}
          ${this.optionalEq("page", filter.page)}
        GROUP BY "user_id"
        ORDER BY "pageviews" DESC
        LIMIT ${USAGE_TOP_LIMIT}
      `
    );
    const users = await this.loadUsers(rows.map((row) => row.userId));
    return rows.map((row) => {
      const user = users.get(row.userId);
      return {
        userId: row.userId,
        name: user?.name ?? "未知用户",
        nickname: user?.nickname ?? null,
        avatar72: user?.avatar72 ?? null,
        pageviews: row.pageviews,
        durationMs: row.durationMs,
      };
    });
  }

  /** 页面停留榜单：按 人 × 页面 的累计停留时长排名 */
  private async loadTopDwell(filter: UsageOverviewFilter) {
    const rows = await this.prisma.$queryRaw<Array<{ userId: number; page: string; durationMs: number }>>(
      Prisma.sql`
        SELECT
          "user_id" AS "userId",
          "page",
          COALESCE(SUM("duration_ms"), 0)::int AS "durationMs"
        FROM "usage_event"
        WHERE "deleted_at" IS NULL
          AND "event_type" = 'pageview'
          AND "user_id" IS NOT NULL
          AND "duration_ms" IS NOT NULL
          AND "created_at" >= ${filter.from}
          AND "created_at" < ${filter.to}
          ${this.optionalEq("app", filter.app)}
          ${this.optionalEq("module", filter.module)}
          ${this.optionalEq("page", filter.page)}
        GROUP BY "user_id", "page"
        ORDER BY "durationMs" DESC
        LIMIT ${USAGE_TOP_LIMIT}
      `
    );
    const users = await this.loadUsers(rows.map((row) => row.userId));
    return rows.map((row) => {
      const user = users.get(row.userId);
      return {
        userId: row.userId,
        name: user?.name ?? "未知用户",
        nickname: user?.nickname ?? null,
        avatar72: user?.avatar72 ?? null,
        page: row.page,
        durationMs: row.durationMs,
      };
    });
  }

  private async loadUsers(ids: number[]) {
    if (ids.length === 0) {
      return new Map<number, { name: string; nickname: string | null; avatar72: string | null }>();
    }
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids }, deletedAt: null },
      select: { id: true, name: true, nickname: true, avatar72: true },
    });
    return new Map(
      users.map((user) => [user.id, { name: user.name, nickname: user.nickname, avatar72: user.avatar72 }])
    );
  }

  /**
   * 级联筛选树：只按时间窗取 app/module/page 全组合，不受当前 app/module/page 筛选影响
   * （级联控件需要展示完整层级，筛选只作用于统计数据）。
   */
  private async loadDimensionTree(filter: UsageOverviewFilter) {
    const rows = await this.prisma.$queryRaw<Array<{ app: string; module: string; page: string }>>(
      Prisma.sql`
        SELECT DISTINCT "app", "module", "page"
        FROM "usage_event"
        WHERE "deleted_at" IS NULL
          AND "created_at" >= ${filter.from}
          AND "created_at" < ${filter.to}
        ORDER BY "app", "module", "page"
      `
    );
    const tree: Array<{ app: string; modules: Array<{ module: string; pages: string[] }> }> = [];
    for (const row of rows) {
      let appEntry = tree.find((item) => item.app === row.app);
      if (!appEntry) {
        appEntry = { app: row.app, modules: [] };
        tree.push(appEntry);
      }
      let moduleEntry = appEntry.modules.find((item) => item.module === row.module);
      if (!moduleEntry) {
        moduleEntry = { module: row.module, pages: [] };
        appEntry.modules.push(moduleEntry);
      }
      if (!moduleEntry.pages.includes(row.page)) {
        moduleEntry.pages.push(row.page);
      }
    }
    return tree;
  }

  private optionalEq(column: "app" | "module" | "page", value?: string) {
    if (!value) return Prisma.empty;
    return Prisma.sql`AND "${Prisma.raw(column)}" = ${value}`;
  }
}
