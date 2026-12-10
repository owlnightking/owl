import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { DEFAULT_PERFORMANCE_GRADE } from "@owl/shared";
import {
  PERFORMANCE_REPOSITORY,
  type PerformanceRatingCreateInput,
  type PerformanceRatingItem,
  type PerformanceRatingQuery,
  type PerformanceRepositoryPort,
} from "../domain/performance.ports";

const QUARTER_MIN = 1;
const QUARTER_MAX = 4;
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;

export interface GenerateRatingsResult {
  created: number;
  grade: string;
}

@Injectable()
export class PerformanceService {
  constructor(@Inject(PERFORMANCE_REPOSITORY) private readonly repo: PerformanceRepositoryPort) {}

  async list(query: PerformanceRatingQuery): Promise<{ items: PerformanceRatingItem[]; total: number }> {
    return this.repo.listRatings(query);
  }

  /** 录入/改档都新增一条记录；同人同季度以最新一条为生效档（历史不回收） */
  async create(input: PerformanceRatingCreateInput): Promise<PerformanceRatingItem> {
    const exists = await this.repo.userExists(input.userId);
    if (!exists) throw new NotFoundException("员工不存在");
    if (input.quarter < QUARTER_MIN || input.quarter > QUARTER_MAX) {
      throw new BadRequestException("季度取值不合法");
    }
    if (input.year < YEAR_MIN || input.year > YEAR_MAX) {
      throw new BadRequestException("年份不合法");
    }
    return this.repo.createRating(input);
  }

  /** 给该季度未录入的在职人员补默认档（B），已录入的跳过；可重复执行 */
  async generateDefaults(year: number, quarter: number): Promise<GenerateRatingsResult> {
    if (quarter < QUARTER_MIN || quarter > QUARTER_MAX) throw new BadRequestException("季度取值不合法");
    const created = await this.repo.generateDefaultRatings(year, quarter, DEFAULT_PERFORMANCE_GRADE);
    return { created, grade: DEFAULT_PERFORMANCE_GRADE };
  }
}
