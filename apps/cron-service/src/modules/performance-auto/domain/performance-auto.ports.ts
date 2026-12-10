export interface PerformanceAutoRepositoryPort {
  /** 在职用户 id 列表 */
  findActiveUserIds(): Promise<number[]>;
  /** 已录入该季度绩效的用户 id */
  findRatedUserIds(year: number, quarter: number): Promise<number[]>;
  /** 为缺失用户批量补默认档，返回新增条数 */
  createDefaultRatings(userIds: number[], year: number, quarter: number, grade: string): Promise<number>;
}

export const PERFORMANCE_AUTO_REPOSITORY = Symbol("PERFORMANCE_AUTO_REPOSITORY");
