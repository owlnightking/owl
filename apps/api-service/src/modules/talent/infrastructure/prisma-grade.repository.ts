import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import { Prisma, type PrismaClient } from "@owl/database";
import { gradeExpCap } from "@owl/shared";
import type {
  EmployeeItem,
  EmployeeQuery,
  GradeRepositoryPort,
  GrantExpResult,
  UserGradeRaw,
} from "../domain/grade.ports";

/** Prisma 唯一约束冲突错误码，(userId, year) 重复发放时捕获 */
const UNIQUE_VIOLATION_CODE = "P2002";

@Injectable()
export class PrismaGradeRepository implements GradeRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  async listEmployees(query: EmployeeQuery): Promise<{ items: EmployeeItem[]; total: number }> {
    const where: Record<string, unknown> = { deletedAt: null };
    if (query.grade) where.grade = query.grade;
    if (query.keyword) {
      where.OR = [{ name: { contains: query.keyword } }, { employeeNo: { contains: query.keyword } }];
    }

    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: { department: { select: { name: true } } },
        // 工号从大到小；无工号沉底，同工号按 id 倒序保证分页稳定
        orderBy: [{ employeeNo: { sort: "desc", nulls: "last" } }, { id: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);

    const year = new Date().getFullYear();
    const granted = await this.prisma.employeeExpGrant.findMany({
      where: { year, deletedAt: null, userId: { in: rows.map((row) => row.id) } },
      select: { userId: true },
    });
    const grantedUserIds = new Set(granted.map((row) => row.userId));

    return {
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        avatar: row.avatar72,
        employeeNo: row.employeeNo,
        departmentName: row.department?.name ?? null,
        grade: row.grade,
        exp: row.exp,
        expCap: gradeExpCap(row.grade),
        grantedThisYear: grantedUserIds.has(row.id),
      })),
      total,
    };
  }

  async getUserGrade(userId: number): Promise<UserGradeRaw | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId, deletedAt: null },
      select: { grade: true, exp: true, promotionFailCount: true },
    });
    if (!user) return null;

    const active = await this.prisma.promotionApplication.findFirst({
      where: { userId, deletedAt: null, status: { in: ["applied", "defending"] } },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true, toGrade: true, createdAt: true },
    });

    return {
      grade: user.grade,
      exp: user.exp,
      failCount: user.promotionFailCount,
      activeApplication: active,
    };
  }

  async getUserName(userId: number): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId, deletedAt: null },
      select: { name: true },
    });
    return user?.name ?? null;
  }

  async grantExp(
    userId: number,
    year: number,
    grade: string,
    amount: number,
    operatorId: number
  ): Promise<GrantExpResult> {
    try {
      await this.prisma.$transaction([
        this.prisma.employeeExpGrant.create({ data: { userId, year, grade, amount, operatorId } }),
        this.prisma.user.update({ where: { id: userId }, data: { exp: { increment: amount } } }),
      ]);
      return "granted";
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION_CODE) {
        return "already_granted";
      }
      throw error;
    }
  }
}
