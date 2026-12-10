/**
 * 人才中心考勤字典 —— 前后端共用的唯一事实源。
 * 免打卡制度：月度表只汇总请假 / 加班 / 出差，缺勤天数默认 0（人工复核可后续扩展）。
 */
export const ATTENDANCE_REQUEST_TYPES = {
  leave: "请假",
  overtime: "加班",
  trip: "出差",
} as const;

export type AttendanceRequestType = keyof typeof ATTENDANCE_REQUEST_TYPES;
export const ATTENDANCE_REQUEST_TYPE_KEYS = Object.keys(ATTENDANCE_REQUEST_TYPES) as AttendanceRequestType[];

export const ATTENDANCE_REQUEST_STATUS = {
  pending: "待审批",
  approved: "已通过",
  rejected: "已拒绝",
} as const;

export type AttendanceRequestStatus = keyof typeof ATTENDANCE_REQUEST_STATUS;
export const ATTENDANCE_REQUEST_STATUS_KEYS = Object.keys(ATTENDANCE_REQUEST_STATUS) as AttendanceRequestStatus[];

export const MONTHLY_ATTENDANCE_STATUS = {
  draft: "待确认",
  confirmed: "已确认",
  locked: "已锁定",
} as const;

export type MonthlyAttendanceStatus = keyof typeof MONTHLY_ATTENDANCE_STATUS;
export const MONTHLY_ATTENDANCE_STATUS_KEYS = Object.keys(MONTHLY_ATTENDANCE_STATUS) as MonthlyAttendanceStatus[];
