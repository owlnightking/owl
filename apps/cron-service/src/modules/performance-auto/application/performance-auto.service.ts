import { Inject, Injectable, Logger } from "@nestjs/common";
import { PERFORMANCE_AUTO_REPOSITORY, type PerformanceAutoRepositoryPort } from "../domain/performance-auto.ports";

const QUARTERS_PER_YEAR = 4;
const DEFAULT_GRADE = "B";

export interface PerformanceAutoResult {
  created: number;
  year: number;
  quarter: number;
}

function previousQuarter(now: Date): { year: number; quarter: number } {
  const currentQuarter = Math.floor(now.getMonth() / 3) + 1;
  if (currentQuarter === 1) {
    return { year: now.getFullYear() - 1, quarter: QUARTERS_PER_YEAR };
  }
  return { year: now.getFullYear(), quarter: currentQuarter - 1 };
}

@Injectable()
export class PerformanceAutoService {
  private readonly logger = new Logger(PerformanceAutoService.name);

  constructor(@Inject(PERFORMANCE_AUTO_REPOSITORY) private readonly repo: PerformanceAutoRepositoryPort) {}

  /** 季度结束后给未录入人员补默认档 B（幂等：已录入的跳过） */
  async execute(now: Date = new Date()): Promise<PerformanceAutoResult> {
    const { year, quarter } = previousQuarter(now);
    const activeIds = await this.repo.findActiveUserIds();
    const ratedIds = new Set(await this.repo.findRatedUserIds(year, quarter));
    const missing = activeIds.filter((id) => !ratedIds.has(id));
    const created = await this.repo.createDefaultRatings(missing, year, quarter, DEFAULT_GRADE);
    this.logger.log(`绩效自动补档：${year}Q${quarter} 新增 ${created} 条，跳过已录入 ${ratedIds.size} 人`);
    return { created, year, quarter };
  }
}
