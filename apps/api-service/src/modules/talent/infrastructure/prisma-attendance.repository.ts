import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import { Prisma, type PrismaClient } from "@owl/database";
import type { AttendanceRequestStatus, AttendanceRequestType, MonthlyAttendanceStatus } from "@owl/shared";
import type {
  AttendanceRepositoryPort,
  AttendanceRequestCreateInput,
  AttendanceRequestItem,
  AttendanceRequestQuery,
  LeaveQuotaItem,
  LeaveTypeItem,
  MonthlyAttendanceItem,
  MonthlyAttendanceQuery,
  MonthlyUpsertInput,
  WorkCalendarItem,
} from "../domain/attendance.ports";

function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function dateOnlyIso(value: Date): string {
  return value.toISOString().slice(0, 10);
}

@Injectable()
export class PrismaAttendanceRepository implements AttendanceRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  async listCalendarExceptions(year: number, month: number): Promise<WorkCalendarItem[]> {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));
    const rows = await this.prisma.workCalendar.findMany({
      where: { deletedAt: null, date: { gte: start, lt: end } },
      orderBy: { date: "asc" },
    });
    return rows.map((row) => ({ date: dateOnlyIso(row.date), isWorkday: row.isWorkday, remark: row.remark }));
  }

  async upsertCalendar(date: string, isWorkday: boolean, remark: string | null): Promise<WorkCalendarItem> {
    const value = parseDateOnly(date);
    const row = await this.prisma.workCalendar.upsert({
      where: { date: value },
      update: { isWorkday, remark, deletedAt: null },
      create: { date: value, isWorkday, remark },
    });
    return { date: dateOnlyIso(row.date), isWorkday: row.isWorkday, remark: row.remark };
  }

  async listLeaveTypes(): Promise<LeaveTypeItem[]> {
    const rows = await this.prisma.leaveType.findMany({ where: { deletedAt: null }, orderBy: { id: "asc" } });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      paid: row.paid,
      annualQuota: row.annualQuota,
      remark: row.remark,
    }));
  }

  async createLeaveType(input: {
    name: string;
    paid: boolean;
    annualQuota: number;
    remark?: string | null;
  }): Promise<LeaveTypeItem> {
    const row = await this.prisma.leaveType.create({
      data: { name: input.name, paid: input.paid, annualQuota: input.annualQuota, remark: input.remark ?? null },
    });
    return {
      id: row.id,
      name: row.name,
      paid: row.paid,
      annualQuota: row.annualQuota,
      remark: row.remark,
    };
  }

  async updateLeaveType(
    id: number,
    input: { name?: string; paid?: boolean; annualQuota?: number; remark?: string | null }
  ): Promise<boolean> {
    const data: Prisma.LeaveTypeUpdateManyMutationInput = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.paid !== undefined) data.paid = input.paid;
    if (input.annualQuota !== undefined) data.annualQuota = input.annualQuota;
    if (input.remark !== undefined) data.remark = input.remark;
    const result = await this.prisma.leaveType.updateMany({ where: { id, deletedAt: null }, data });
    return result.count > 0;
  }

  async listLeaveQuotas(year: number, userId?: number): Promise<LeaveQuotaItem[]> {
    const rows = await this.prisma.leaveQuota.findMany({
      where: { deletedAt: null, year, ...(userId !== undefined ? { userId } : {}) },
      include: { leaveType: { select: { name: true } } },
      orderBy: [{ userId: "asc" }, { leaveTypeId: "asc" }],
    });
    const userNames = await this.loadUserNames(rows.map((row) => row.userId));
    const yearStart = new Date(Date.UTC(year, 0, 1));
    const yearEnd = new Date(Date.UTC(year + 1, 0, 1));
    const used = await this.prisma.attendanceRequest.groupBy({
      by: ["userId", "leaveTypeId"],
      where: {
        deletedAt: null,
        status: "approved",
        type: "leave",
        leaveTypeId: { not: null },
        startAt: { gte: yearStart, lt: yearEnd },
      },
      _sum: { quantity: true },
    });
    const usedMap = new Map(used.map((row) => [`${row.userId}:${row.leaveTypeId}`, row._sum.quantity ?? 0] as const));
    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      userName: userNames.get(row.userId) ?? "-",
      leaveTypeId: row.leaveTypeId,
      leaveTypeName: row.leaveType?.name ?? "-",
      year: row.year,
      totalDays: row.totalDays,
      usedDays: usedMap.get(`${row.userId}:${row.leaveTypeId}`) ?? 0,
    }));
  }

  async upsertLeaveQuota(input: {
    userId: number;
    leaveTypeId: number;
    year: number;
    totalDays: number;
  }): Promise<LeaveQuotaItem> {
    const row = await this.prisma.leaveQuota.upsert({
      where: {
        userId_leaveTypeId_year: {
          userId: input.userId,
          leaveTypeId: input.leaveTypeId,
          year: input.year,
        },
      },
      update: { totalDays: input.totalDays, deletedAt: null },
      create: input,
      include: { leaveType: { select: { name: true } } },
    });
    const userNames = await this.loadUserNames([row.userId]);
    const usedRows = await this.prisma.attendanceRequest.aggregate({
      where: {
        deletedAt: null,
        status: "approved",
        type: "leave",
        userId: input.userId,
        leaveTypeId: input.leaveTypeId,
        startAt: { gte: new Date(Date.UTC(input.year, 0, 1)), lt: new Date(Date.UTC(input.year + 1, 0, 1)) },
      },
      _sum: { quantity: true },
    });
    return {
      id: row.id,
      userId: row.userId,
      userName: userNames.get(row.userId) ?? "-",
      leaveTypeId: row.leaveTypeId,
      leaveTypeName: row.leaveType?.name ?? "-",
      year: row.year,
      totalDays: row.totalDays,
      usedDays: usedRows._sum.quantity ?? 0,
    };
  }

  async listRequests(query: AttendanceRequestQuery): Promise<{ items: AttendanceRequestItem[]; total: number }> {
    const where: Prisma.AttendanceRequestWhereInput = { deletedAt: null };
    if (query.type) where.type = query.type;
    if (query.status) where.status = query.status;
    if (query.userId !== undefined) where.userId = query.userId;
    if (query.year !== undefined && query.month !== undefined) {
      const start = new Date(Date.UTC(query.year, query.month - 1, 1));
      const end = new Date(Date.UTC(query.year, query.month, 1));
      where.startAt = { gte: start, lt: end };
    }

    const [rows, total] = await Promise.all([
      this.prisma.attendanceRequest.findMany({
        where,
        include: { leaveType: { select: { name: true } } },
        orderBy: [{ startAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.attendanceRequest.count({ where }),
    ]);
    const userNames = await this.loadUserNames(rows.map((row) => row.userId));
    const approverNames = await this.loadUserNames(
      rows.map((row) => row.approverId).filter((id): id is number => id !== null)
    );
    const employeeNos = await this.loadEmployeeNos(rows.map((row) => row.userId));
    return {
      items: rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        userName: userNames.get(row.userId) ?? "-",
        employeeNo: employeeNos.get(row.userId) ?? null,
        type: row.type as AttendanceRequestType,
        leaveTypeName: row.leaveType?.name ?? null,
        startAt: row.startAt.toISOString(),
        endAt: row.endAt.toISOString(),
        quantity: row.quantity,
        reason: row.reason,
        status: row.status as AttendanceRequestStatus,
        approverName: row.approverId !== null ? (approverNames.get(row.approverId) ?? null) : null,
        approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
        remark: row.remark,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
    };
  }

  async createRequest(input: AttendanceRequestCreateInput): Promise<AttendanceRequestItem> {
    const row = await this.prisma.attendanceRequest.create({
      data: {
        userId: input.userId,
        type: input.type,
        leaveTypeId: input.leaveTypeId ?? null,
        startAt: parseDateOnly(input.startAt),
        endAt: parseDateOnly(input.endAt),
        quantity: input.quantity,
        reason: input.reason ?? null,
      },
      include: { leaveType: { select: { name: true } } },
    });
    const userNames = await this.loadUserNames([row.userId]);
    return {
      id: row.id,
      userId: row.userId,
      userName: userNames.get(row.userId) ?? "-",
      employeeNo: null,
      type: row.type as AttendanceRequestType,
      leaveTypeName: row.leaveType?.name ?? null,
      startAt: row.startAt.toISOString(),
      endAt: row.endAt.toISOString(),
      quantity: row.quantity,
      reason: row.reason,
      status: row.status as AttendanceRequestStatus,
      approverName: null,
      approvedAt: null,
      remark: row.remark,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async decideRequest(
    id: number,
    status: "approved" | "rejected",
    approverId: number,
    remark: string | null
  ): Promise<"ok" | "not_found" | "not_pending"> {
    const exists = await this.prisma.attendanceRequest.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!exists) return "not_found";
    const result = await this.prisma.attendanceRequest.updateMany({
      where: { id, status: "pending", deletedAt: null },
      data: { status, approverId, approvedAt: new Date(), remark },
    });
    return result.count > 0 ? "ok" : "not_pending";
  }

  async listActiveUserIds(): Promise<number[]> {
    const rows = await this.prisma.user.findMany({
      where: { deletedAt: null, status: "active" },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    return rows.map((row) => row.id);
  }

  async sumApprovedRequests(
    monthStart: Date,
    monthEnd: Date
  ): Promise<Map<number, { leaveDays: number; overtimeHours: number; tripDays: number }>> {
    const rows = await this.prisma.attendanceRequest.findMany({
      where: {
        deletedAt: null,
        status: "approved",
        startAt: { gte: monthStart, lt: monthEnd },
      },
      select: { userId: true, type: true, quantity: true },
    });
    const map = new Map<number, { leaveDays: number; overtimeHours: number; tripDays: number }>();
    for (const row of rows) {
      const entry = map.get(row.userId) ?? { leaveDays: 0, overtimeHours: 0, tripDays: 0 };
      if (row.type === "leave") entry.leaveDays += row.quantity;
      if (row.type === "overtime") entry.overtimeHours += row.quantity;
      if (row.type === "trip") entry.tripDays += row.quantity;
      map.set(row.userId, entry);
    }
    return map;
  }

  async upsertMonthly(rows: MonthlyUpsertInput[]): Promise<{ written: number; skipped: number }> {
    let written = 0;
    let skipped = 0;
    for (const row of rows) {
      const existing = await this.prisma.monthlyAttendance.findFirst({
        where: { userId: row.userId, year: row.year, month: row.month, deletedAt: null },
        select: { id: true, status: true },
      });
      if (existing?.status === "locked") {
        skipped += 1;
        continue;
      }
      if (existing) {
        await this.prisma.monthlyAttendance.update({
          where: { id: existing.id },
          data: {
            workDays: row.workDays,
            leaveDays: row.leaveDays,
            overtimeHours: row.overtimeHours,
            tripDays: row.tripDays,
            absentDays: row.absentDays,
          },
        });
      } else {
        await this.prisma.monthlyAttendance.create({ data: row });
      }
      written += 1;
    }
    return { written, skipped };
  }

  async listMonthly(query: MonthlyAttendanceQuery): Promise<{ items: MonthlyAttendanceItem[]; total: number }> {
    const where: Prisma.MonthlyAttendanceWhereInput = {
      deletedAt: null,
      year: query.year,
      month: query.month,
    };
    if (query.status) where.status = query.status;
    if (query.keyword) {
      where.user = {
        OR: [{ name: { contains: query.keyword } }, { employeeNo: { contains: query.keyword } }],
      };
    }

    const [rows, total] = await Promise.all([
      this.prisma.monthlyAttendance.findMany({
        where,
        include: {
          user: {
            select: {
              name: true,
              employeeNo: true,
              department: { select: { name: true } },
            },
          },
        },
        orderBy: [{ user: { employeeNo: "desc" } }, { userId: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.monthlyAttendance.count({ where }),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        userName: row.user?.name ?? "-",
        employeeNo: row.user?.employeeNo ?? null,
        departmentName: row.user?.department?.name ?? null,
        year: row.year,
        month: row.month,
        workDays: row.workDays,
        leaveDays: row.leaveDays,
        overtimeHours: row.overtimeHours,
        tripDays: row.tripDays,
        absentDays: row.absentDays,
        status: row.status as MonthlyAttendanceStatus,
        confirmedAt: row.confirmedAt ? row.confirmedAt.toISOString() : null,
        lockedAt: row.lockedAt ? row.lockedAt.toISOString() : null,
      })),
      total,
    };
  }

  async transitionMonthly(
    id: number,
    from: MonthlyAttendanceStatus,
    to: MonthlyAttendanceStatus,
    operatorId: number
  ): Promise<boolean> {
    const data: Prisma.MonthlyAttendanceUpdateManyMutationInput = { status: to };
    if (to === "confirmed") {
      data.confirmedBy = operatorId;
      data.confirmedAt = new Date();
    } else {
      data.lockedBy = operatorId;
      data.lockedAt = new Date();
    }
    const result = await this.prisma.monthlyAttendance.updateMany({
      where: { id, status: from, deletedAt: null },
      data,
    });
    return result.count > 0;
  }

  private async loadUserNames(ids: number[]): Promise<Map<number, string>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: unique }, deletedAt: null },
      select: { id: true, name: true },
    });
    return new Map(users.map((user) => [user.id, user.name]));
  }

  private async loadEmployeeNos(ids: number[]): Promise<Map<number, string>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: unique }, deletedAt: null },
      select: { id: true, employeeNo: true },
    });
    return new Map(
      users.filter((user) => user.employeeNo !== null).map((user) => [user.id, user.employeeNo as string])
    );
  }
}
