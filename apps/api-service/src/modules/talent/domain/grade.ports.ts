export interface EmployeeItem {
  id: number;
  name: string;
  avatar: string | null;
  employeeNo: string | null;
  departmentName: string | null;
  grade: string;
  exp: number;
  expCap: number;
  /** 本自然年是否已发放过年度经验 */
  grantedThisYear: boolean;
}

export interface EmployeeQuery {
  page: number;
  pageSize: number;
  keyword?: string;
  grade?: string;
}

export interface ActiveApplicationBrief {
  id: number;
  status: string;
  toGrade: string;
  createdAt: Date;
}

/** 用户职级经验原始数据；进度、可否晋升等派生字段由 application 层按共享规则计算 */
export interface UserGradeRaw {
  grade: string;
  exp: number;
  failCount: number;
  activeApplication: ActiveApplicationBrief | null;
}

/** 派生后的「我的职级经验」视图 */
export interface MyGradeItem extends UserGradeRaw {
  expCap: number;
  /** 经验进度百分比，超出上限按满额展示 */
  progress: number;
  /** 经验是否已达上限（可发起晋升） */
  canUpgrade: boolean;
  /** 当前可申请的目标职级，经验未达标时为空 */
  upgradeTargets: string[];
}

export type GrantExpResult = "granted" | "already_granted" | "user_not_found";

export interface GradeRepositoryPort {
  listEmployees(query: EmployeeQuery): Promise<{ items: EmployeeItem[]; total: number }>;
  getUserGrade(userId: number): Promise<UserGradeRaw | null>;
  /** 按 id 取姓名，用于答辩老师等人员选择的姓名快照 */
  getUserName(userId: number): Promise<string | null>;
  /** 按（人员, 自然年）唯一发放；重复发放返回 already_granted */
  grantExp(userId: number, year: number, grade: string, amount: number, operatorId: number): Promise<GrantExpResult>;
}

export const GRADE_REPOSITORY = Symbol("GRADE_REPOSITORY");
export const GRADE_SERVICE = Symbol("GRADE_SERVICE");
