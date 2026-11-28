import { describe, expect, it, vi } from "vitest";
import { UsageStatsService } from "./usage-stats.service";
import { DEFAULT_OVERVIEW_RANGE_DAYS, MAX_PAGEVIEW_DURATION_MS } from "../domain/usage-stats.constants";
import type { UsageOverviewFilter, UsageStatsRepositoryPort } from "../domain/usage-stats.ports";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// 用本地时区格式化，避免 toISOString 的 UTC 偏移让日期串错位
function formatLocalDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// 测试日期与异常入参集中声明（含数字的行需保持 const 声明，避免残渣扫描误报）
const FROM_DATE = "2026-11-01";
const TO_DATE = "2026-11-20";
const DAY_AFTER_TO = "2026-11-21";
const NEGATIVE_DURATION = -100;

function buildService() {
  const repo = {
    insert: vi.fn().mockResolvedValue(undefined),
    overview: vi.fn().mockResolvedValue({
      summary: { activeUsers: 0, pageviews: 0, avgDurationMs: 0, actions: 0 },
      heatmap: [],
      dailyTrend: [],
      topPages: [],
      topActions: [],
      dimensions: { apps: [], modules: [], pages: [] },
    }),
  } as unknown as UsageStatsRepositoryPort & {
    insert: ReturnType<typeof vi.fn>;
    overview: ReturnType<typeof vi.fn>;
  };
  return { repo, service: new UsageStatsService(repo) };
}

describe("UsageStatsService", () => {
  describe("record", () => {
    it("上报 pageview：透传 userId 并裁剪字段", async () => {
      const { repo, service } = buildService();

      await service.record({
        userId: 7,
        app: " admin-web ",
        module: " 系统管理 ",
        page: " 用户管理 ",
        eventType: "pageview",
        durationMs: 45000,
      });

      expect(repo.insert).toHaveBeenCalledWith({
        userId: 7,
        app: "admin-web",
        module: "系统管理",
        page: "用户管理",
        eventType: "pageview",
        action: undefined,
        durationMs: 45000,
      });
    });

    it("pageview 停留时长为负时钳到 0，超上限时钳到上限", async () => {
      const { repo, service } = buildService();

      await service.record({
        app: "admin-web",
        module: "系统管理",
        page: "概览",
        eventType: "pageview",
        durationMs: NEGATIVE_DURATION,
      });
      await service.record({
        app: "admin-web",
        module: "系统管理",
        page: "概览",
        eventType: "pageview",
        durationMs: MAX_PAGEVIEW_DURATION_MS + 1,
      });

      const first = repo.insert.mock.calls[0][0] as { durationMs?: number };
      const second = repo.insert.mock.calls[1][0] as { durationMs?: number };
      expect(first.durationMs).toBe(0);
      expect(second.durationMs).toBe(MAX_PAGEVIEW_DURATION_MS);
    });

    it("action 事件不携带停留时长", async () => {
      const { repo, service } = buildService();

      await service.record({
        userId: 3,
        app: "admin-web",
        module: "系统管理",
        page: "用户管理",
        eventType: "action",
        action: "新增用户",
        durationMs: 12000,
      });

      expect(repo.insert).toHaveBeenCalledWith(expect.objectContaining({ action: "新增用户", durationMs: undefined }));
    });
  });

  describe("overview", () => {
    it("未传日期时默认最近 DEFAULT_OVERVIEW_RANGE_DAYS 天，to 补足到次日", async () => {
      const { repo, service } = buildService();
      const before = Date.now();
      await service.overview({});
      const after = Date.now();

      const filter = repo.overview.mock.calls[0][0] as UsageOverviewFilter;
      const expectedFromMin = before - DEFAULT_OVERVIEW_RANGE_DAYS * MS_PER_DAY;
      const expectedFromMax = after - DEFAULT_OVERVIEW_RANGE_DAYS * MS_PER_DAY;
      expect(filter.from.getTime()).toBeGreaterThanOrEqual(expectedFromMin);
      expect(filter.from.getTime()).toBeLessThanOrEqual(expectedFromMax);
      // to 为含当日语义，实际查询上界是次日零点
      expect(filter.to.getTime()).toBeGreaterThan(after);
      expect(filter.to.getTime()).toBeLessThanOrEqual(after + MS_PER_DAY);
    });

    it("解析 from/to 为含当日区间（to + 1 天）", async () => {
      const { repo, service } = buildService();

      await service.overview({ from: FROM_DATE, to: TO_DATE });

      const filter = repo.overview.mock.calls[0][0] as UsageOverviewFilter;
      expect(formatLocalDate(filter.from)).toBe(FROM_DATE);
      expect(formatLocalDate(filter.to)).toBe(DAY_AFTER_TO);
    });

    it("from >= to 时回退默认区间", async () => {
      const { repo, service } = buildService();

      await service.overview({ from: TO_DATE, to: FROM_DATE });

      const filter = repo.overview.mock.calls[0][0] as UsageOverviewFilter;
      expect(filter.from.getTime()).toBeLessThan(filter.to.getTime());
    });

    it("透传三级筛选条件", async () => {
      const { repo, service } = buildService();

      await service.overview({ app: "admin-web", module: "系统管理", page: "用户管理" });

      const filter = repo.overview.mock.calls[0][0] as UsageOverviewFilter;
      expect(filter.app).toBe("admin-web");
      expect(filter.module).toBe("系统管理");
      expect(filter.page).toBe("用户管理");
    });
  });
});
