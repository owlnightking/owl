// 使用统计（概览页）共享契约：三端埋点上报与统计查询共用

/** 业务模块（三个前端应用） */
export const USAGE_APPS = [
  { app: "owl-web", label: "业务前台" },
  { app: "cron-web", label: "定时任务" },
  { app: "admin-web", label: "系统管理" },
] as const;

export type UsageApp = (typeof USAGE_APPS)[number]["app"];

export const USAGE_EVENT_TYPES = {
  PAGEVIEW: "pageview",
  ACTION: "action",
} as const;

export type UsageEventType = (typeof USAGE_EVENT_TYPES)[keyof typeof USAGE_EVENT_TYPES];

/** 单条埋点上报载荷（POST /usage-events） */
export interface UsageEventInput {
  app: UsageApp | string;
  module: string;
  page: string;
  eventType: UsageEventType;
  action?: string;
  /** 页面停留时长（毫秒），仅 pageview 携带 */
  durationMs?: number;
}

/** 概览聚合查询条件 */
export interface UsageOverviewQuery {
  app?: string;
  module?: string;
  page?: string;
  /** 起始日期（含），YYYY-MM-DD */
  from?: string;
  /** 结束日期（含），YYYY-MM-DD */
  to?: string;
}

export interface UsageSummary {
  activeUsers: number;
  pageviews: number;
  avgDurationMs: number;
  actions: number;
}

export interface UsageHeatmapCell {
  // 星期字段，取值与 JS Date.getDay 一致（周日为零）
  dayOfWeek: number;
  // 小时字段（Hour of day）
  hour: number;
  count: number;
}

export interface UsageDailyTrendItem {
  day: string;
  users: number;
  views: number;
}

export interface UsageTopItem {
  key: string;
  count: number;
  avgDurationMs?: number;
}

/** 使用人榜单（按访问次数排名） */
export interface UsageTopUserItem {
  userId: number;
  name: string;
  /** 飞书别名 */
  nickname: string | null;
  avatar72: string | null;
  pageviews: number;
  durationMs: number;
}

/** 页面停留榜单（按 人 × 页面 总停留时长排名） */
export interface UsageTopDwellItem {
  userId: number;
  name: string;
  /** 飞书别名 */
  nickname: string | null;
  avatar72: string | null;
  page: string;
  durationMs: number;
}

/** 级联筛选树：业务模块 → 模块 → 页面 */
export interface UsageDimensionTree {
  app: string;
  modules: { module: string; pages: string[] }[];
}

export interface UsageOverviewResult {
  summary: UsageSummary;
  heatmap: UsageHeatmapCell[];
  dailyTrend: UsageDailyTrendItem[];
  topPages: UsageTopItem[];
  topActions: UsageTopItem[];
  topUsers: UsageTopUserItem[];
  topDwell: UsageTopDwellItem[];
  dimensionTree: UsageDimensionTree[];
}
