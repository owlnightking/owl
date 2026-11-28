// 使用统计领域端口：埋点写入与概览聚合（零基础设施依赖）

export const USAGE_STATS_REPOSITORY = Symbol("USAGE_STATS_REPOSITORY");
export const USAGE_STATS_SERVICE = Symbol("USAGE_STATS_SERVICE");

export interface UsageEventRecordInput {
  userId?: number;
  app: string;
  module: string;
  page: string;
  eventType: string;
  action?: string;
  durationMs?: number;
}

export interface UsageOverviewFilter {
  app?: string;
  module?: string;
  page?: string;
  /** 起始时间（含） */
  from: Date;
  /** 结束时间（不含） */
  to: Date;
}

export interface UsageSummaryData {
  activeUsers: number;
  pageviews: number;
  avgDurationMs: number;
  actions: number;
}

export interface UsageHeatmapCellData {
  dayOfWeek: number;
  hour: number;
  count: number;
}

export interface UsageDailyTrendData {
  day: string;
  users: number;
  views: number;
}

export interface UsageTopItemData {
  key: string;
  count: number;
  avgDurationMs?: number;
}

export interface UsageTopUserItemData {
  userId: number;
  name: string;
  nickname: string | null;
  avatar72: string | null;
  pageviews: number;
  durationMs: number;
}

export interface UsageTopDwellItemData {
  userId: number;
  name: string;
  nickname: string | null;
  avatar72: string | null;
  page: string;
  durationMs: number;
}

export interface UsageDimensionTreeData {
  app: string;
  modules: { module: string; pages: string[] }[];
}

export interface UsageOverviewData {
  summary: UsageSummaryData;
  heatmap: UsageHeatmapCellData[];
  dailyTrend: UsageDailyTrendData[];
  topPages: UsageTopItemData[];
  topActions: UsageTopItemData[];
  topUsers: UsageTopUserItemData[];
  topDwell: UsageTopDwellItemData[];
  dimensionTree: UsageDimensionTreeData[];
}

export interface UsageStatsRepositoryPort {
  insert(event: UsageEventRecordInput): Promise<void>;
  overview(filter: UsageOverviewFilter): Promise<UsageOverviewData>;
}
