/**
 * 职级与经验规则 —— 人才中心晋升体系的唯一事实源（前后端共用）。
 *
 * G 专业线 / M 管理线各六级，经验上限逐级翻倍；跨线（G2 及以上选 M 线）落到 M0 重新爬。
 */

export const GRADE_TRACKS = {
  G: "G",
  M: "M",
} as const;

export type GradeTrack = (typeof GRADE_TRACKS)[keyof typeof GRADE_TRACKS];

/** 全部职级，按线内升序排列 */
export const GRADES = ["G0", "G1", "G2", "G3", "G4", "G5", "M0", "M1", "M2", "M3", "M4", "M5"] as const;

export type Grade = (typeof GRADES)[number];

export const G_LINE: readonly Grade[] = ["G0", "G1", "G2", "G3", "G4", "G5"];
export const M_LINE: readonly Grade[] = ["M0", "M1", "M2", "M3", "M4", "M5"];

/** 各职级经验上限；未登记的职级按 0 处理 */
export const GRADE_EXP_CAP: Record<Grade, number> = {
  G0: 500,
  G1: 1000,
  G2: 2000,
  G3: 4000,
  G4: 8000,
  G5: 16000,
  M0: 500,
  M1: 1000,
  M2: 2000,
  M3: 4000,
  M4: 8000,
  M5: 16000,
};

/** 年度发放比例：按当前职级经验上限三成发放 */
export const ANNUAL_EXP_GRANT_RATIO = 0.3;

/** 晋升失败扣减比例：随失败次数阶梯上升并封顶，晋升成功后计数清零 */
export const PROMOTION_FAIL_PENALTY_STEP = 0.1;
export const MAX_PROMOTION_FAIL_PENALTY = 1;

/** 跨线（选 M 线）的最低 G 线职级：G0/G1 不可选 M 线 */
export const M_TRACK_MIN_GRADE: Grade = "G2";

/** 晋升申请状态机 */
export const PROMOTION_STATUS = {
  APPLIED: "applied",
  DEFENDING: "defending",
  SUCCEEDED: "succeeded",
  FAILED: "failed",
} as const;

export type PromotionStatus = (typeof PROMOTION_STATUS)[keyof typeof PROMOTION_STATUS];

export const PROMOTION_STATUS_LABELS: Record<PromotionStatus, string> = {
  applied: "已申请",
  defending: "答辩中",
  succeeded: "晋升成功",
  failed: "晋升失败",
};

/** 指定职级的经验上限 */
export function gradeExpCap(grade: string): number {
  return GRADE_EXP_CAP[grade as Grade] ?? 0;
}

/** 该职级所在线 */
export function gradeTrack(grade: string): GradeTrack | null {
  if (G_LINE.includes(grade as Grade)) return GRADE_TRACKS.G;
  if (M_LINE.includes(grade as Grade)) return GRADE_TRACKS.M;
  return null;
}

/** 线内下一级；已是该线顶级则返回 null */
export function nextGrade(grade: string): Grade | null {
  const line = gradeTrack(grade) === GRADE_TRACKS.G ? G_LINE : M_LINE;
  const index = line.indexOf(grade as Grade);
  if (index < 0 || index >= line.length - 1) return null;
  return line[index + 1];
}

/** 是否允许跨到 M 线（G2 及以上） */
export function canCrossToMTrack(grade: string): boolean {
  const index = G_LINE.indexOf(grade as Grade);
  return index >= G_LINE.indexOf(M_TRACK_MIN_GRADE);
}

/** 跨线目标职级；不允许跨线则返回 null */
export function crossTrackTarget(grade: string): Grade | null {
  return canCrossToMTrack(grade) ? "M0" : null;
}

/** 经验是否已达当前职级上限（晋升申请的前置条件） */
export function isExpFull(grade: string, exp: number): boolean {
  return exp >= gradeExpCap(grade);
}

/** 当前职级可申请的目标职级列表（线内下一级 + 可选的跨线目标），经验未达标时为空 */
export function upgradeTargets(grade: string, exp: number): Grade[] {
  if (!isExpFull(grade, exp)) return [];
  const targets: Grade[] = [];
  const withinLine = nextGrade(grade);
  if (withinLine) targets.push(withinLine);
  const cross = crossTrackTarget(grade);
  if (cross) targets.push(cross);
  return targets;
}

/** 晋升失败扣减比例；次数从 1 开始 */
export function promotionFailPenaltyRatio(failCount: number): number {
  if (failCount <= 0) return 0;
  return Math.min(failCount * PROMOTION_FAIL_PENALTY_STEP, MAX_PROMOTION_FAIL_PENALTY);
}

/** 年度发放金额：职级上限按比例折算 */
export function annualExpGrantAmount(grade: string): number {
  return Math.floor(gradeExpCap(grade) * ANNUAL_EXP_GRANT_RATIO);
}
