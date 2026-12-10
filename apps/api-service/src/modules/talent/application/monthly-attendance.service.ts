import { BadRequestException, ConflictException, Inject, Injectable } from "@nestjs/common";
import { countWorkDays } from "../domain/attendance.logic";
import {
  ATTENDANCE_REPOSITORY,
  type AttendanceRepositoryPort,
  type MonthlyAttendanceItem,
  type MonthlyAttendanceQuery,
  type MonthlyUpsertInput,
} from "../domain/attendance.ports";

const MONTH_MIN = 1;
const MONTH_MAX = 12;
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;

@Injectable()
export class MonthlyAttendanceService {
  constructor(@Inject(ATTENDANCE_REPOSITORY) private readonly repo: AttendanceRepositoryPort) {}

  /**
   * 生成/重算月度考勤：按工作日历算工作日，汇总当月已通过的请假/加班/出差；
   * 已锁定的行跳过（锁定即不可改），返回写入与跳过条数。
   */
  async generate(year: number, month: number): Promise<{ written: number; skipped: number; workDays: number }> {
    if (month < MONTH_MIN || month > MONTH_MAX) throw new BadRequestException("月份取值不合法");
    if (year < YEAR_MIN || year > YEAR_MAX) throw new BadRequestException("年份不合法");

    const exceptions = await this.repo.listCalendarExceptions(year, month);
    const exceptionMap = new Map(exceptions.map((item) => [item.date, item.isWorkday]));
    const workDays = countWorkDays(year, month, exceptionMap);

    const monthStart = new Date(Date.UTC(year, month - 1, 1));
    const monthEnd = new Date(Date.UTC(year, month, 1));
    const sums = await this.repo.sumApprovedRequests(monthStart, monthEnd);
    const userIds = await this.repo.listActiveUserIds();

    const rows: MonthlyUpsertInput[] = userIds.map((userId) => {
      const sum = sums.get(userId) ?? { leaveDays: 0, overtimeHours: 0, tripDays: 0 };
      return {
        userId,
        year,
        month,
        workDays,
        leaveDays: sum.leaveDays,
        overtimeHours: sum.overtimeHours,
        tripDays: sum.tripDays,
        // 免打卡制度：缺勤天数不自动判定，默认 0
        absentDays: 0,
      };
    });

    const result = await this.repo.upsertMonthly(rows);
    return { ...result, workDays };
  }

  async list(query: MonthlyAttendanceQuery): Promise<{ items: MonthlyAttendanceItem[]; total: number }> {
    return this.repo.listMonthly(query);
  }

  /** 上级确认：draft → confirmed */
  async confirm(id: number, operatorId: number): Promise<void> {
    const ok = await this.repo.transitionMonthly(id, "draft", "confirmed", operatorId);
    if (!ok) throw new ConflictException("只有待确认状态的月度表可以确认（已确认或已锁定不可重复操作）");
  }

  /** 锁定：confirmed → locked；锁定后才可推财务 */
  async lock(id: number, operatorId: number): Promise<void> {
    const ok = await this.repo.transitionMonthly(id, "confirmed", "locked", operatorId);
    if (!ok) throw new ConflictException("只有已确认状态的月度表可以锁定（待确认请先确认）");
  }
}
