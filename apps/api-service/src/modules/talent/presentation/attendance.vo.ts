import { ApiProperty } from "@nestjs/swagger";
import { PageMetaVo } from "../../../common/response/page.vo";

export class WorkCalendarVo {
  @ApiProperty({ description: "日期（YYYY-MM-DD）", example: "2026-12-25" })
  date!: string;

  @ApiProperty({ description: "是否工作日", example: false })
  isWorkday!: boolean;

  @ApiProperty({ description: "备注", nullable: true, example: "圣诞节" })
  remark!: string | null;
}

export class LeaveTypeVo {
  @ApiProperty({ description: "假期类型 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "名称", example: "年假" })
  name!: string;

  @ApiProperty({ description: "是否带薪", example: true })
  paid!: boolean;

  @ApiProperty({ description: "默认年额度（天）", example: 5 })
  annualQuota!: number;

  @ApiProperty({ description: "备注", nullable: true })
  remark!: string | null;
}

export class LeaveQuotaVo {
  @ApiProperty({ description: "额度 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "员工 user id", example: 404 })
  userId!: number;

  @ApiProperty({ description: "员工姓名", example: "Michael" })
  userName!: string;

  @ApiProperty({ description: "假期类型 id", example: 1 })
  leaveTypeId!: number;

  @ApiProperty({ description: "假期类型名称", example: "年假" })
  leaveTypeName!: string;

  @ApiProperty({ description: "年度", example: 2026 })
  year!: number;

  @ApiProperty({ description: "总额度（天）", example: 5 })
  totalDays!: number;

  @ApiProperty({ description: "已使用（已通过请假天数）", example: 1.5 })
  usedDays!: number;
}

export class AttendanceRequestVo {
  @ApiProperty({ description: "申请 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "员工 user id", example: 404 })
  userId!: number;

  @ApiProperty({ description: "员工姓名", example: "Michael" })
  userName!: string;

  @ApiProperty({ description: "工号", nullable: true, example: "007" })
  employeeNo!: string | null;

  @ApiProperty({ description: "类型", enum: ["leave", "overtime", "trip"], example: "leave" })
  type!: string;

  @ApiProperty({ description: "假期类型名称", nullable: true, example: "年假" })
  leaveTypeName!: string | null;

  @ApiProperty({ description: "开始日期", example: "2026-12-05T00:00:00.000Z" })
  startAt!: string;

  @ApiProperty({ description: "结束日期", example: "2026-12-06T00:00:00.000Z" })
  endAt!: string;

  @ApiProperty({ description: "数量（请假/出差为天，加班为小时）", example: 2 })
  quantity!: number;

  @ApiProperty({ description: "事由", nullable: true })
  reason!: string | null;

  @ApiProperty({ description: "状态", enum: ["pending", "approved", "rejected"], example: "pending" })
  status!: string;

  @ApiProperty({ description: "审批人姓名", nullable: true })
  approverName!: string | null;

  @ApiProperty({ description: "审批时间", nullable: true })
  approvedAt!: string | null;

  @ApiProperty({ description: "审批备注", nullable: true })
  remark!: string | null;

  @ApiProperty({ description: "创建时间", example: "2026-12-10T10:00:00.000Z" })
  createdAt!: string;
}

export class AttendanceRequestPageVo extends PageMetaVo {
  @ApiProperty({ description: "考勤申请列表", type: [AttendanceRequestVo] })
  list!: AttendanceRequestVo[];
}

export class MonthlyAttendanceVo {
  @ApiProperty({ description: "月度表 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "员工 user id", example: 404 })
  userId!: number;

  @ApiProperty({ description: "员工姓名", example: "Michael" })
  userName!: string;

  @ApiProperty({ description: "工号", nullable: true, example: "007" })
  employeeNo!: string | null;

  @ApiProperty({ description: "部门", nullable: true })
  departmentName!: string | null;

  @ApiProperty({ description: "年", example: 2026 })
  year!: number;

  @ApiProperty({ description: "月", example: 11 })
  month!: number;

  @ApiProperty({ description: "工作日天数", example: 21 })
  workDays!: number;

  @ApiProperty({ description: "请假天数", example: 1.5 })
  leaveDays!: number;

  @ApiProperty({ description: "加班小时", example: 8 })
  overtimeHours!: number;

  @ApiProperty({ description: "出差天数", example: 2 })
  tripDays!: number;

  @ApiProperty({ description: "缺勤天数（免打卡默认 0）", example: 0 })
  absentDays!: number;

  @ApiProperty({ description: "状态", enum: ["draft", "confirmed", "locked"], example: "draft" })
  status!: string;

  @ApiProperty({ description: "确认时间", nullable: true })
  confirmedAt!: string | null;

  @ApiProperty({ description: "锁定时间", nullable: true })
  lockedAt!: string | null;
}

export class MonthlyAttendancePageVo extends PageMetaVo {
  @ApiProperty({ description: "月度考勤列表", type: [MonthlyAttendanceVo] })
  list!: MonthlyAttendanceVo[];
}

export class GenerateMonthlyResultVo {
  @ApiProperty({ description: "写入行数", example: 7 })
  written!: number;

  @ApiProperty({ description: "跳过行数（已锁定）", example: 0 })
  skipped!: number;

  @ApiProperty({ description: "该月工作日天数", example: 22 })
  workDays!: number;
}
