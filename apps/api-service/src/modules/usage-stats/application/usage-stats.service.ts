import { Inject, Injectable } from "@nestjs/common";
import {
  USAGE_STATS_REPOSITORY,
  type UsageEventRecordInput,
  type UsageOverviewData,
  type UsageOverviewFilter,
  type UsageStatsRepositoryPort,
} from "../domain/usage-stats.ports";
import { DEFAULT_OVERVIEW_RANGE_DAYS, MAX_PAGEVIEW_DURATION_MS } from "../domain/usage-stats.constants";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface UsageOverviewInput {
  app?: string;
  module?: string;
  page?: string;
  from?: string;
  to?: string;
}

@Injectable()
export class UsageStatsService {
  constructor(@Inject(USAGE_STATS_REPOSITORY) private readonly repo: UsageStatsRepositoryPort) {}

  async record(event: UsageEventRecordInput): Promise<void> {
    await this.repo.insert({
      ...event,
      app: event.app.trim(),
      module: event.module.trim(),
      page: event.page.trim(),
      action: event.action?.trim() || undefined,
      durationMs:
        event.eventType === "pageview"
          ? Math.min(Math.max(event.durationMs ?? 0, 0), MAX_PAGEVIEW_DURATION_MS)
          : undefined,
    });
  }

  async overview(input: UsageOverviewInput): Promise<UsageOverviewData> {
    return this.repo.overview(this.buildFilter(input));
  }

  private buildFilter(input: UsageOverviewInput): UsageOverviewFilter {
    const { from, to } = this.resolveRange(input.from, input.to);
    return {
      app: input.app?.trim() || undefined,
      module: input.module?.trim() || undefined,
      page: input.page?.trim() || undefined,
      from,
      to,
    };
  }

  /** 解析 YYYY-MM-DD 区间：缺省为最近 N 天；只给一侧时补另一侧；非法值回退默认 */
  private resolveRange(fromParam?: string, toParam?: string): { from: Date; to: Date } {
    const now = Date.now();
    const defaultTo = new Date(now);
    const defaultFrom = new Date(now - DEFAULT_OVERVIEW_RANGE_DAYS * MS_PER_DAY);
    const from = this.parseDate(fromParam) ?? defaultFrom;
    const to = this.parseDate(toParam) ?? defaultTo;
    if (from.getTime() >= to.getTime()) {
      return { from: defaultFrom, to: defaultTo };
    }
    // to 为含当日：补足到次日零点，查询用 lt 边界
    const toExclusive = new Date(to.getTime());
    toExclusive.setDate(toExclusive.getDate() + 1);
    return { from, to: toExclusive };
  }

  private parseDate(value?: string): Date | null {
    if (!value) return null;
    const parsed = new Date(`${value}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
}
