import { Body, Controller, Get, Inject, Param, ParseIntPipe, Post, Put, Query, UseGuards } from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import {
  ATTENDANCE_REQUEST_STATUS_KEYS,
  ATTENDANCE_REQUEST_TYPE_KEYS,
  MONTHLY_ATTENDANCE_STATUS_KEYS,
  type AttendanceRequestStatus,
  type AttendanceRequestType,
  type MonthlyAttendanceStatus,
} from "@owl/shared";
import { ATTENDANCE_REQUEST_SERVICE, ATTENDANCE_SERVICE, MONTHLY_ATTENDANCE_SERVICE } from "../domain/attendance.ports";
import { AttendanceService } from "../application/attendance.service";
import { AttendanceRequestService } from "../application/attendance-request.service";
import { MonthlyAttendanceService } from "../application/monthly-attendance.service";
import { ok, page } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission, CurrentUser, type AuthPrincipal } from "../../auth/index";
import {
  AttendanceRequestPageVo,
  AttendanceRequestVo,
  GenerateMonthlyResultVo,
  LeaveQuotaVo,
  LeaveTypeVo,
  MonthlyAttendancePageVo,
  WorkCalendarVo,
} from "./attendance.vo";

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const NAME_MAX_LENGTH = 50;
const REMARK_MAX_LENGTH = 500;
const QUOTA_MAX_DAYS = 365;
const QUANTITY_MAX = 1000;
const MONTH_MIN = 1;
const MONTH_MAX = 12;
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;

class CalendarQueryDto {
  @ApiProperty({ description: "年", example: 2026 })
  @Type(() => Number)
  @IsInt()
  @Min(YEAR_MIN)
  @Max(YEAR_MAX)
  year!: number;

  @ApiProperty({ description: "月", example: 12 })
  @Type(() => Number)
  @IsInt()
  @Min(MONTH_MIN)
  @Max(MONTH_MAX)
  month!: number;
}

class SetCalendarDayDto {
  @ApiProperty({ description: "是否工作日", example: false })
  @IsBoolean()
  isWorkday!: boolean;

  @ApiPropertyOptional({ description: "备注", example: "法定节假日" })
  @IsOptional()
  @IsString()
  @MaxLength(REMARK_MAX_LENGTH)
  remark?: string | null;
}

class CreateLeaveTypeDto {
  @ApiProperty({ description: "名称", example: "年假" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ description: "是否带薪", example: true })
  @IsBoolean()
  paid!: boolean;

  @ApiProperty({ description: "默认年额度（天）", example: 5 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(QUOTA_MAX_DAYS)
  annualQuota!: number;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(REMARK_MAX_LENGTH)
  remark?: string | null;
}

class UpdateLeaveTypeDto {
  @ApiPropertyOptional({ description: "名称" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({ description: "是否带薪" })
  @IsOptional()
  @IsBoolean()
  paid?: boolean;

  @ApiPropertyOptional({ description: "默认年额度（天）" })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(QUOTA_MAX_DAYS)
  annualQuota?: number;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(REMARK_MAX_LENGTH)
  remark?: string | null;
}

class QuotaQueryDto {
  @ApiProperty({ description: "年", example: 2026 })
  @Type(() => Number)
  @IsInt()
  year!: number;

  @ApiPropertyOptional({ description: "员工 user id", example: 404 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userId?: number;
}

class UpsertQuotaDto {
  @ApiProperty({ description: "员工 user id", example: 404 })
  @Type(() => Number)
  @IsInt()
  userId!: number;

  @ApiProperty({ description: "假期类型 id", example: 1 })
  @Type(() => Number)
  @IsInt()
  leaveTypeId!: number;

  @ApiProperty({ description: "年", example: 2026 })
  @Type(() => Number)
  @IsInt()
  year!: number;

  @ApiProperty({ description: "总额度（天）", example: 5 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(QUOTA_MAX_DAYS)
  totalDays!: number;
}

class ListRequestsQueryDto {
  @ApiPropertyOptional({ description: "年（与 month 同时传才生效）", example: 2026 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  year?: number;

  @ApiPropertyOptional({ description: "月", example: 12 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MONTH_MIN)
  @Max(MONTH_MAX)
  month?: number;

  @ApiPropertyOptional({ description: "类型", enum: ATTENDANCE_REQUEST_TYPE_KEYS })
  @IsOptional()
  @IsIn(ATTENDANCE_REQUEST_TYPE_KEYS)
  type?: AttendanceRequestType;

  @ApiPropertyOptional({ description: "状态", enum: ATTENDANCE_REQUEST_STATUS_KEYS })
  @IsOptional()
  @IsIn(ATTENDANCE_REQUEST_STATUS_KEYS)
  status?: AttendanceRequestStatus;

  @ApiPropertyOptional({ description: "员工 user id", example: 404 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userId?: number;

  @ApiPropertyOptional({ description: "页码", example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = DEFAULT_PAGE;

  @ApiPropertyOptional({ description: "每页条数", example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = DEFAULT_PAGE_SIZE;
}

class CreateRequestDto {
  @ApiProperty({ description: "员工 user id", example: 404 })
  @Type(() => Number)
  @IsInt()
  userId!: number;

  @ApiProperty({ description: "类型", enum: ATTENDANCE_REQUEST_TYPE_KEYS, example: "leave" })
  @IsIn(ATTENDANCE_REQUEST_TYPE_KEYS)
  type!: AttendanceRequestType;

  @ApiPropertyOptional({ description: "假期类型 id（请假必填）", example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  leaveTypeId?: number | null;

  @ApiProperty({ description: "开始日期（YYYY-MM-DD）", example: "2026-12-05" })
  @IsString()
  @IsNotEmpty()
  startAt!: string;

  @ApiProperty({ description: "结束日期（YYYY-MM-DD）", example: "2026-12-06" })
  @IsString()
  @IsNotEmpty()
  endAt!: string;

  @ApiProperty({ description: "数量（请假/出差为天，加班为小时）", example: 2 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(QUANTITY_MAX)
  quantity!: number;

  @ApiPropertyOptional({ description: "事由" })
  @IsOptional()
  @IsString()
  @MaxLength(REMARK_MAX_LENGTH)
  reason?: string | null;
}

class DecideRequestDto {
  @ApiProperty({ description: "审批结论", enum: ["approved", "rejected"], example: "approved" })
  @IsIn(["approved", "rejected"])
  status!: "approved" | "rejected";

  @ApiPropertyOptional({ description: "审批备注" })
  @IsOptional()
  @IsString()
  @MaxLength(REMARK_MAX_LENGTH)
  remark?: string | null;
}

class ListMonthlyQueryDto {
  @ApiProperty({ description: "年", example: 2026 })
  @Type(() => Number)
  @IsInt()
  year!: number;

  @ApiProperty({ description: "月", example: 11 })
  @Type(() => Number)
  @IsInt()
  @Min(MONTH_MIN)
  @Max(MONTH_MAX)
  month!: number;

  @ApiPropertyOptional({ description: "状态", enum: MONTHLY_ATTENDANCE_STATUS_KEYS })
  @IsOptional()
  @IsIn(MONTHLY_ATTENDANCE_STATUS_KEYS)
  status?: MonthlyAttendanceStatus;

  @ApiPropertyOptional({ description: "姓名 / 工号关键字", example: "Michael" })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: "页码", example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = DEFAULT_PAGE;

  @ApiPropertyOptional({ description: "每页条数", example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = DEFAULT_PAGE_SIZE;
}

class GenerateMonthlyDto {
  @ApiProperty({ description: "年", example: 2026 })
  @Type(() => Number)
  @IsInt()
  @Min(YEAR_MIN)
  @Max(YEAR_MAX)
  year!: number;

  @ApiProperty({ description: "月", example: 11 })
  @Type(() => Number)
  @IsInt()
  @Min(MONTH_MIN)
  @Max(MONTH_MAX)
  month!: number;
}

@ApiTags("人才中心")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("talent")
export class AttendanceController {
  constructor(
    @Inject(ATTENDANCE_SERVICE) private readonly attendance: AttendanceService,
    @Inject(ATTENDANCE_REQUEST_SERVICE) private readonly requests: AttendanceRequestService,
    @Inject(MONTHLY_ATTENDANCE_SERVICE) private readonly monthly: MonthlyAttendanceService
  ) {}

  @Get("work-calendar")
  @RequirePermission("talent:attendance:read")
  @ApiOperation({ summary: "工作日历例外（默认周一至周五工作日）" })
  @ApiOkResponse({ description: "日历例外列表", type: [WorkCalendarVo] })
  async calendar(@Query() query: CalendarQueryDto) {
    return ok(await this.attendance.listCalendar(query.year, query.month));
  }

  @Put("work-calendar/:date")
  @RequirePermission("talent:attendance:write")
  @ApiOperation({ summary: "设置某日是否工作日（节假日 / 调休）" })
  @ApiParam({ name: "date", description: "日期 YYYY-MM-DD", example: "2026-12-25" })
  @ApiOkResponse({ description: "更新后的日历项", type: WorkCalendarVo })
  async setCalendar(@Param("date") date: string, @Body() dto: SetCalendarDayDto) {
    return ok(await this.attendance.setCalendarDay(date, dto.isWorkday, dto.remark ?? null));
  }

  @Get("leave-types")
  @RequirePermission("talent:attendance:read")
  @ApiOperation({ summary: "假期类型列表" })
  @ApiOkResponse({ description: "假期类型列表", type: [LeaveTypeVo] })
  async leaveTypes() {
    return ok(await this.attendance.listLeaveTypes());
  }

  @Post("leave-types")
  @RequirePermission("talent:attendance:write")
  @ApiOperation({ summary: "新建假期类型" })
  @ApiCreatedResponse({ description: "新建成功", type: LeaveTypeVo })
  async createLeaveType(@Body() dto: CreateLeaveTypeDto) {
    return ok(await this.attendance.createLeaveType(dto));
  }

  @Put("leave-types/:id")
  @RequirePermission("talent:attendance:write")
  @ApiOperation({ summary: "编辑假期类型" })
  @ApiParam({ name: "id", description: "假期类型 id", example: 1 })
  @ApiOkResponse({ description: "更新结果" })
  async updateLeaveType(@Param("id", ParseIntPipe) id: number, @Body() dto: UpdateLeaveTypeDto) {
    await this.attendance.updateLeaveType(id, dto);
    return ok({ updated: true });
  }

  @Get("leave-quotas")
  @RequirePermission("talent:attendance:read")
  @ApiOperation({ summary: "员工年度假期额度（含已用天数）" })
  @ApiOkResponse({ description: "额度列表", type: [LeaveQuotaVo] })
  async quotas(@Query() query: QuotaQueryDto) {
    return ok(await this.attendance.listQuotas(query.year, query.userId));
  }

  @Post("leave-quotas")
  @RequirePermission("talent:attendance:write")
  @ApiOperation({ summary: "设置员工年度假期额度（按人/类型/年 upsert）" })
  @ApiCreatedResponse({ description: "额度结果", type: LeaveQuotaVo })
  async upsertQuota(@Body() dto: UpsertQuotaDto) {
    return ok(await this.attendance.upsertQuota(dto));
  }

  @Get("attendance-requests")
  @RequirePermission("talent:attendance:read")
  @ApiOperation({ summary: "请假 / 加班 / 出差记录分页列表" })
  @ApiOkResponse({ description: "申请分页列表", type: AttendanceRequestPageVo })
  async listRequests(@Query() query: ListRequestsQueryDto) {
    const { items, total } = await this.requests.list(query);
    return page(items, query.page, query.pageSize, total);
  }

  @Post("attendance-requests")
  @RequirePermission("talent:attendance:write")
  @ApiOperation({ summary: "登记请假 / 加班 / 出差（待审批）" })
  @ApiCreatedResponse({ description: "登记成功", type: AttendanceRequestVo })
  async createRequest(@Body() dto: CreateRequestDto) {
    return ok(await this.requests.create(dto));
  }

  @Put("attendance-requests/:id/decide")
  @RequirePermission("talent:attendance:approve")
  @ApiOperation({ summary: "审批请假 / 加班 / 出差" })
  @ApiParam({ name: "id", description: "申请 id", example: 1 })
  @ApiOkResponse({ description: "审批结果" })
  async decide(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: DecideRequestDto,
    @CurrentUser() user: AuthPrincipal
  ) {
    await this.requests.decide(id, dto.status, user.userId, dto.remark ?? null);
    return ok({ decided: true });
  }

  @Get("monthly-attendance")
  @RequirePermission("talent:attendance:read")
  @ApiOperation({ summary: "月度考勤表分页列表" })
  @ApiOkResponse({ description: "月度考勤分页列表", type: MonthlyAttendancePageVo })
  async listMonthly(@Query() query: ListMonthlyQueryDto) {
    const { items, total } = await this.monthly.list(query);
    return page(items, query.page, query.pageSize, total);
  }

  @Post("monthly-attendance/generate")
  @RequirePermission("talent:attendance:write")
  @ApiOperation({ summary: "生成 / 重算某月月度考勤表（已锁定行跳过）" })
  @ApiCreatedResponse({ description: "生成结果", type: GenerateMonthlyResultVo })
  async generate(@Body() dto: GenerateMonthlyDto) {
    return ok(await this.monthly.generate(dto.year, dto.month));
  }

  @Put("monthly-attendance/:id/confirm")
  @RequirePermission("talent:attendance:approve")
  @ApiOperation({ summary: "上级确认月度考勤表" })
  @ApiParam({ name: "id", description: "月度表 id", example: 1 })
  @ApiOkResponse({ description: "确认结果" })
  async confirm(@Param("id", ParseIntPipe) id: number, @CurrentUser() user: AuthPrincipal) {
    await this.monthly.confirm(id, user.userId);
    return ok({ confirmed: true });
  }

  @Put("monthly-attendance/:id/lock")
  @RequirePermission("talent:attendance:approve")
  @ApiOperation({ summary: "锁定月度考勤表（锁定后才可推财务）" })
  @ApiParam({ name: "id", description: "月度表 id", example: 1 })
  @ApiOkResponse({ description: "锁定结果" })
  async lock(@Param("id", ParseIntPipe) id: number, @CurrentUser() user: AuthPrincipal) {
    await this.monthly.lock(id, user.userId);
    return ok({ locked: true });
  }
}
