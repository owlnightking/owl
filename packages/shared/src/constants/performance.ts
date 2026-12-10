/**
 * 人才中心绩效与奖惩字典 —— 前后端共用。
 * 季度三档 B+ / B（默认）/ C；未录入自动补 B；改档走新记录，历史不回收。
 */
export const PERFORMANCE_GRADES = {
  "B+": "B+",
  B: "B",
  C: "C",
} as const;

export type PerformanceGrade = keyof typeof PERFORMANCE_GRADES;
export const PERFORMANCE_GRADE_KEYS = Object.keys(PERFORMANCE_GRADES) as PerformanceGrade[];

/** 未录入时的默认绩效档 */
export const DEFAULT_PERFORMANCE_GRADE: PerformanceGrade = "B";

export const PERFORMANCE_QUARTERS = [1, 2, 3, 4] as const;
export type PerformanceQuarter = (typeof PERFORMANCE_QUARTERS)[number];

export const REWARD_PUNISHMENT_TYPES = {
  reward: "奖励",
  punishment: "惩罚",
} as const;

export type RewardPunishmentType = keyof typeof REWARD_PUNISHMENT_TYPES;
export const REWARD_PUNISHMENT_TYPE_KEYS = Object.keys(REWARD_PUNISHMENT_TYPES) as RewardPunishmentType[];

/** 由日期推所属季度 */
export function quarterOf(date: Date): PerformanceQuarter {
  const quarter = Math.floor(date.getMonth() / 3) + 1;
  return quarter as PerformanceQuarter;
}
