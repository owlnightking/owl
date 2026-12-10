import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import type { PrismaClient } from "@owl/database";
import { gradeExpCap } from "@owl/shared";
import type {
  CertificateItem,
  EmployeeProfileDetail,
  ProfileExportQuery,
  ProfileExportRow,
  ProfileRepositoryPort,
  ProfileUpdateInput,
  WorkExperienceItem,
} from "../domain/profile.ports";

/** JSON 列读取兜底：脏数据或历史 null 一律按空数组处理 */
function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function asIsoDate(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

/** 空串与 null 等价，统一落库为 null（清空语义）；undefined 表示未传，不更新 */
function normalizeText(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function normalizeDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  return value === null || value === "" ? null : new Date(value);
}

@Injectable()
export class PrismaProfileRepository implements ProfileRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  async getDetail(id: number): Promise<EmployeeProfileDetail | null> {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: { department: { select: { name: true } } },
    });
    if (!user) return null;

    const contractEndAt = user.contractEndAt;
    const now = new Date();
    const contractDaysLeft = contractEndAt
      ? Math.ceil((contractEndAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
      : null;

    return {
      id: user.id,
      name: user.name,
      avatar: user.avatar72,
      employeeNo: user.employeeNo,
      departmentName: user.department?.name ?? null,
      email: user.email,
      status: user.status,
      grade: user.grade,
      exp: user.exp,
      expCap: gradeExpCap(user.grade),
      idCard: user.idCard,
      education: user.education,
      school: user.school,
      major: user.major,
      emergencyContactName: user.emergencyContactName,
      emergencyContactPhone: user.emergencyContactPhone,
      emergencyContactRelation: user.emergencyContactRelation,
      bankName: user.bankName,
      bankAccount: user.bankAccount,
      socialInsuranceNo: user.socialInsuranceNo,
      housingFundNo: user.housingFundNo,
      contractType: user.contractType,
      contractNo: user.contractNo,
      contractStartAt: asIsoDate(user.contractStartAt),
      contractEndAt: asIsoDate(contractEndAt),
      contractDaysLeft,
      workExperiences: asArray<WorkExperienceItem>(user.workExperiences),
      certificates: asArray<CertificateItem>(user.certificates),
    };
  }

  async update(id: number, input: ProfileUpdateInput): Promise<boolean> {
    const data: Record<string, unknown> = {};
    const textKeys = [
      "idCard",
      "education",
      "school",
      "major",
      "emergencyContactName",
      "emergencyContactPhone",
      "emergencyContactRelation",
      "bankName",
      "bankAccount",
      "socialInsuranceNo",
      "housingFundNo",
      "contractType",
      "contractNo",
    ] as const;
    for (const key of textKeys) {
      if (key in input) data[key] = normalizeText(input[key]);
    }
    if ("contractStartAt" in input) data.contractStartAt = normalizeDate(input.contractStartAt);
    if ("contractEndAt" in input) data.contractEndAt = normalizeDate(input.contractEndAt);
    if ("workExperiences" in input) data.workExperiences = input.workExperiences ?? [];
    if ("certificates" in input) data.certificates = input.certificates ?? [];

    const result = await this.prisma.user.updateMany({
      where: { id, deletedAt: null },
      data,
    });
    return result.count > 0;
  }

  async listForExport(query: ProfileExportQuery): Promise<ProfileExportRow[]> {
    const where: Record<string, unknown> = { deletedAt: null };
    if (query.grade) where.grade = query.grade;
    if (query.keyword) {
      where.OR = [{ name: { contains: query.keyword } }, { employeeNo: { contains: query.keyword } }];
    }

    const rows = await this.prisma.user.findMany({
      where,
      include: { department: { select: { name: true } } },
      orderBy: [{ employeeNo: { sort: "desc", nulls: "last" } }, { id: "desc" }],
    });

    return rows.map((row) => ({
      name: row.name,
      employeeNo: row.employeeNo,
      departmentName: row.department?.name ?? null,
      grade: row.grade,
      email: row.email,
      idCard: row.idCard,
      education: row.education,
      school: row.school,
      major: row.major,
      emergencyContactName: row.emergencyContactName,
      emergencyContactPhone: row.emergencyContactPhone,
      emergencyContactRelation: row.emergencyContactRelation,
      bankName: row.bankName,
      bankAccount: row.bankAccount,
      socialInsuranceNo: row.socialInsuranceNo,
      housingFundNo: row.housingFundNo,
      contractType: row.contractType,
      contractNo: row.contractNo,
      contractStartAt: asIsoDate(row.contractStartAt),
      contractEndAt: asIsoDate(row.contractEndAt),
    }));
  }
}
