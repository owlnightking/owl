import type { AttendanceRequestStatus, AttendanceRequestType, MonthlyAttendanceStatus } from "@owl/shared";

export interface WorkCalendarItem {
  date: string;
  isWorkday: boolean;
  remark: string | null;
}

export interface LeaveTypeItem {
  id: number;
  name: string;
  paid: boolean;
  annualQuota: number;
  remark: string | null;
}

export interface LeaveQuotaItem {
  id: number;
  userId: number;
  userName: string;
  leaveTypeId: number;
  leaveTypeName: string;
  year: number;
  totalDays: number;
  usedDays: number;
}

export interface AttendanceRequestItem {
  id: number;
  userId: number;
  userName: string;
  employeeNo: string | null;
  type: AttendanceRequestType;
  leaveTypeName: string | null;
  startAt: string;
  endAt: string;
  quantity: number;
  reason: string | null;
  status: AttendanceRequestStatus;
  approverName: string | null;
  approvedAt: string | null;
  remark: string | null;
  createdAt: string;
}

export interface AttendanceRequestQuery {
  year?: number;
  month?: number;
  type?: AttendanceRequestType;
  status?: AttendanceRequestStatus;
  userId?: number;
  page: number;
  pageSize: number;
}

export interface AttendanceRequestCreateInput {
  userId: number;
  type: AttendanceRequestType;
  leaveTypeId?: number | null;
  startAt: string;
  endAt: string;
  quantity: number;
  reason?: string | null;
}

export interface MonthlyAttendanceItem {
  id: number;
  userId: number;
  userName: string;
  employeeNo: string | null;
  departmentName: string | null;
  year: number;
  month: number;
  workDays: number;
  leaveDays: number;
  overtimeHours: number;
  tripDays: number;
  absentDays: number;
  status: MonthlyAttendanceStatus;
  confirmedAt: string | null;
  lockedAt: string | null;
}

export interface MonthlyAttendanceQuery {
  year: number;
  month: number;
  status?: MonthlyAttendanceStatus;
  keyword?: string;
  page: number;
  pageSize: number;
}

/** 月度汇总输入（生成算法在 application 层算好，repository 只负责落库） */
export interface MonthlyUpsertInput {
  userId: number;
  year: number;
  month: number;
  workDays: number;
  leaveDays: number;
  overtimeHours: number;
  tripDays: number;
  absentDays: number;
}

export interface AttendanceRepositoryPort {
  /** 指定年月的日历例外（非默认周一至周五的工作日 / 被调整为休息的周末） */
  listCalendarExceptions(year: number, month: number): Promise<WorkCalendarItem[]>;
  upsertCalendar(date: string, isWorkday: boolean, remark: string | null): Promise<WorkCalendarItem>;
  listLeaveTypes(): Promise<LeaveTypeItem[]>;
  createLeaveType(input: {
    name: string;
    paid: boolean;
    annualQuota: number;
    remark?: string | null;
  }): Promise<LeaveTypeItem>;
  updateLeaveType(
    id: number,
    input: { name?: string; paid?: boolean; annualQuota?: number; remark?: string | null }
  ): Promise<boolean>;
  listLeaveQuotas(year: number, userId?: number): Promise<LeaveQuotaItem[]>;
  upsertLeaveQuota(input: {
    userId: number;
    leaveTypeId: number;
    year: number;
    totalDays: number;
  }): Promise<LeaveQuotaItem>;
  listRequests(query: AttendanceRequestQuery): Promise<{ items: AttendanceRequestItem[]; total: number }>;
  createRequest(input: AttendanceRequestCreateInput): Promise<AttendanceRequestItem>;
  /** 审批：仅 pending 可变更；返回三态便于服务层给出准确错误 */
  decideRequest(
    id: number,
    status: "approved" | "rejected",
    approverId: number,
    remark: string | null
  ): Promise<"ok" | "not_found" | "not_pending">;
  listActiveUserIds(): Promise<number[]>;
  /** 某月已通过的请假 / 加班 / 出差汇总（key=userId） */
  sumApprovedRequests(
    monthStart: Date,
    monthEnd: Date
  ): Promise<Map<number, { leaveDays: number; overtimeHours: number; tripDays: number }>>;
  /** 批量 upsert 月度行；已锁定行跳过，返回 { written, skipped } */
  upsertMonthly(rows: MonthlyUpsertInput[]): Promise<{ written: number; skipped: number }>;
  listMonthly(query: MonthlyAttendanceQuery): Promise<{ items: MonthlyAttendanceItem[]; total: number }>;
  /** 状态流转：draft→confirmed / confirmed→locked；返回 false 表示不存在或状态不允许 */
  transitionMonthly(
    id: number,
    from: MonthlyAttendanceStatus,
    to: MonthlyAttendanceStatus,
    operatorId: number
  ): Promise<boolean>;
}

export const ATTENDANCE_REPOSITORY = Symbol("ATTENDANCE_REPOSITORY");
export const ATTENDANCE_SERVICE = Symbol("ATTENDANCE_SERVICE");
export const ATTENDANCE_REQUEST_SERVICE = Symbol("ATTENDANCE_REQUEST_SERVICE");
export const MONTHLY_ATTENDANCE_SERVICE = Symbol("MONTHLY_ATTENDANCE_SERVICE");
