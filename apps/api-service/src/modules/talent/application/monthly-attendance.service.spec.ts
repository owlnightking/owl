import { describe, expect, it, vi } from "vitest";
import { ConflictException } from "@nestjs/common";
import { MonthlyAttendanceService } from "./monthly-attendance.service";
import { countWorkDays } from "../domain/attendance.logic";
import type { AttendanceRepositoryPort } from "../domain/attendance.ports";

const YEAR = 2026;
const MONTH = 11;
const OPERATOR_ID = 1;
const EMPLOYEE_ID = 404;
/** 该月周一至周五的工作日数（用固定常量断言，避免硬编码魔法数字） */
const NOVEMBER_WORK_DAYS = 21;
const LEAVE_DAYS = 1.5;
const OVERTIME_HOURS = 8;
const TRIP_DAYS = 2;
const INVALID_MONTH = 13;

function makeRepo(overrides: Partial<AttendanceRepositoryPort> = {}): AttendanceRepositoryPort {
  return {
    listCalendarExceptions: vi.fn(async () => []),
    upsertCalendar: vi.fn(),
    listLeaveTypes: vi.fn(async () => []),
    createLeaveType: vi.fn(),
    updateLeaveType: vi.fn(async () => true),
    listLeaveQuotas: vi.fn(async () => []),
    upsertLeaveQuota: vi.fn(),
    listRequests: vi.fn(async () => ({ items: [], total: 0 })),
    createRequest: vi.fn(),
    decideRequest: vi.fn(async () => "ok" as const),
    listActiveUserIds: vi.fn(async () => [EMPLOYEE_ID]),
    sumApprovedRequests: vi.fn(async () => new Map()),
    upsertMonthly: vi.fn(async () => ({ written: 1, skipped: 0 })),
    listMonthly: vi.fn(async () => ({ items: [], total: 0 })),
    transitionMonthly: vi.fn(async () => true),
    ...overrides,
  };
}

describe("countWorkDays", () => {
  it("默认周一至周五：工作日数等于当月周一至周五天数", () => {
    expect(countWorkDays(YEAR, MONTH, new Map())).toBe(NOVEMBER_WORK_DAYS);
  });

  it("日历例外可把工作日改为休息、周末改为上班", () => {
    const exceptions = new Map<string, boolean>([
      ["2026-11-02", false], // 周一改为休息
      ["2026-11-07", true], // 周六改为上班
    ]);
    expect(countWorkDays(YEAR, MONTH, exceptions)).toBe(NOVEMBER_WORK_DAYS);
  });
});

describe("MonthlyAttendanceService.generate", () => {
  it("成功路径：按在职人员生成，汇总已通过请假/加班/出差，缺勤默认 0", async () => {
    const repo = makeRepo({
      sumApprovedRequests: vi.fn(
        async () =>
          new Map([[EMPLOYEE_ID, { leaveDays: LEAVE_DAYS, overtimeHours: OVERTIME_HOURS, tripDays: TRIP_DAYS }]])
      ),
    });
    const service = new MonthlyAttendanceService(repo);
    const result = await service.generate(YEAR, MONTH);

    expect(result).toEqual({ written: 1, skipped: 0, workDays: NOVEMBER_WORK_DAYS });
    const rows = vi.mocked(repo.upsertMonthly).mock.calls[0][0];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      userId: EMPLOYEE_ID,
      year: YEAR,
      month: MONTH,
      leaveDays: LEAVE_DAYS,
      overtimeHours: OVERTIME_HOURS,
      tripDays: TRIP_DAYS,
      absentDays: 0,
    });
  });

  it("失败路径：月份非法抛 BadRequest", async () => {
    const service = new MonthlyAttendanceService(makeRepo());
    await expect(service.generate(YEAR, INVALID_MONTH)).rejects.toThrow("月份取值不合法");
  });

  it("锁定行跳过：仓储返回 skipped 透传", async () => {
    const repo = makeRepo({ upsertMonthly: vi.fn(async () => ({ written: 0, skipped: 1 })) });
    const service = new MonthlyAttendanceService(repo);
    const result = await service.generate(YEAR, MONTH);
    expect(result.skipped).toBe(1);
  });

  it("确认：非 draft 状态返回冲突", async () => {
    const repo = makeRepo({ transitionMonthly: vi.fn(async () => false) });
    const service = new MonthlyAttendanceService(repo);
    await expect(service.confirm(1, OPERATOR_ID)).rejects.toBeInstanceOf(ConflictException);
  });

  it("锁定：非 confirmed 状态返回冲突", async () => {
    const repo = makeRepo({ transitionMonthly: vi.fn(async () => false) });
    const service = new MonthlyAttendanceService(repo);
    await expect(service.lock(1, OPERATOR_ID)).rejects.toBeInstanceOf(ConflictException);
  });
});
