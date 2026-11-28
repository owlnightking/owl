import { get } from "./client";
import type { UsageOverviewResult } from "@owl/shared";

export interface UsageOverviewParams {
  app?: string;
  module?: string;
  page?: string;
  /** YYYY-MM-DD（含） */
  from?: string;
  /** YYYY-MM-DD（含） */
  to?: string;
}

export function fetchUsageOverview(params: UsageOverviewParams): Promise<UsageOverviewResult> {
  const query: Record<string, unknown> = { ...params };
  return get<UsageOverviewResult>("/usage-stats/overview", query);
}
