import type { PromotionStatus } from "@owl/shared";

export interface PromotionItem {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string | null;
  employeeNo: string | null;
  fromGrade: string;
  toGrade: string;
  track: string;
  status: PromotionStatus;
  defenseMaterialUrl: string | null;
  defenseTeacherId: number | null;
  defenseTeacherName: string | null;
  defenseComment: string | null;
  defendedAt: Date | null;
  approverId: number | null;
  approvedAt: Date | null;
  createdAt: Date;
}

/** 答辩结论对用户职级与经验的落库效果，由 application 层算好后交给 infrastructure 事务执行 */
export interface PromotionOutcome {
  status: "succeeded" | "failed";
  newGrade: string;
  newExp: number;
  newFailCount: number;
}

export interface PromotionDefenseCommand {
  defenseMaterialUrl?: string;
  defenseTeacherId?: number;
  defenseTeacherName?: string;
  defenseComment?: string;
  outcome: PromotionOutcome;
}

/** 答辩表单入参：姓名不进表单，由 application 层按 id 解析后一并落库 */
export interface PromotionDefenseInput {
  result: "succeeded" | "failed";
  defenseMaterialUrl: string;
  defenseTeacherId: number;
  defenseComment: string;
}

export interface PromotionCreateInput {
  track: string;
  targetGrade: string;
}

export interface PromotionQuery {
  page: number;
  pageSize: number;
  status?: PromotionStatus;
  keyword?: string;
}

export interface ActivePromotionBrief {
  id: number;
  status: PromotionStatus;
  toGrade: string;
  createdAt: Date;
}

export interface PromotionRepositoryPort {
  list(query: PromotionQuery): Promise<{ items: PromotionItem[]; total: number }>;
  findById(id: number): Promise<PromotionItem | null>;
  /** 同一人同一时刻只允许一条进行中的申请（applied / defending） */
  findActiveByUser(userId: number): Promise<ActivePromotionBrief | null>;
  create(userId: number, fromGrade: string, input: PromotionCreateInput): Promise<PromotionItem>;
  /** 已申请 → 答辩中 */
  approve(id: number, approverId: number): Promise<boolean>;
  /** 答辩中 → 成功/失败，同一事务内更新申请与用户职级经验 */
  completeDefense(id: number, approverId: number, command: PromotionDefenseCommand): Promise<boolean>;
}

export const PROMOTION_REPOSITORY = Symbol("PROMOTION_REPOSITORY");
export const PROMOTION_SERVICE = Symbol("PROMOTION_SERVICE");
