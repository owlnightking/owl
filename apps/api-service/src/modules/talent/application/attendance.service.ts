import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@owl/database";
import {
  ATTENDANCE_REPOSITORY,
  type AttendanceRepositoryPort,
  type LeaveQuotaItem,
  type LeaveTypeItem,
  type WorkCalendarItem,
} from "../domain/attendance.ports";

const UNIQUE_VIOLATION_CODE = "P2002";
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_MIN = 1;
const MONTH_MAX = 12;
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;

function assertYearMonth(year: number, month: number): void {
  if (month < MONTH_MIN || month > MONTH_MAX) throw new BadRequestException("月份取值不合法");
  if (year < YEAR_MIN || year > YEAR_MAX) throw new BadRequestException("年份不合法");
}

@Injectable()
export class AttendanceService {
  constructor(@Inject(ATTENDANCE_REPOSITORY) private readonly repo: AttendanceRepositoryPort) {}

  async listCalendar(year: number, month: number): Promise<WorkCalendarItem[]> {
    assertYearMonth(year, month);
    return this.repo.listCalendarExceptions(year, month);
  }

  async setCalendarDay(date: string, isWorkday: boolean, remark: string | null): Promise<WorkCalendarItem> {
    if (!DATE_PATTERN.test(date)) throw new BadRequestException("日期格式应为 YYYY-MM-DD");
    return this.repo.upsertCalendar(date, isWorkday, remark);
  }

  async listLeaveTypes(): Promise<LeaveTypeItem[]> {
    return this.repo.listLeaveTypes();
  }

  async createLeaveType(input: {
    name: string;
    paid: boolean;
    annualQuota: number;
    remark?: string | null;
  }): Promise<LeaveTypeItem> {
    try {
      return await this.repo.createLeaveType(input);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION_CODE) {
        throw new ConflictException("假期类型名称已存在");
      }
      throw error;
    }
  }

  async updateLeaveType(
    id: number,
    input: { name?: string; paid?: boolean; annualQuota?: number; remark?: string | null }
  ): Promise<void> {
    const found = await this.repo.updateLeaveType(id, input);
    if (!found) throw new NotFoundException("假期类型不存在");
  }

  async listQuotas(year: number, userId?: number): Promise<LeaveQuotaItem[]> {
    return this.repo.listLeaveQuotas(year, userId);
  }

  async upsertQuota(input: {
    userId: number;
    leaveTypeId: number;
    year: number;
    totalDays: number;
  }): Promise<LeaveQuotaItem> {
    if (input.totalDays < 0) throw new BadRequestException("额度不能为负数");
    return this.repo.upsertLeaveQuota(input);
  }
}
