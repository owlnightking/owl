import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import { Prisma, type PrismaClient } from "@owl/database";
import type { CandidateSource, CandidateStatus, InterviewResult, OfferStatus, RequirementStatus } from "@owl/shared";
import type {
  CandidateCreateInput,
  CandidateDetail,
  CandidateListItem,
  CandidateQuery,
  CandidateRepositoryPort,
  CandidateUpdateInput,
  InterviewRoundCreateInput,
  InterviewRoundItem,
  InterviewRoundUpdateInput,
  JobOfferCreateInput,
  JobOfferItem,
  OnboardInput,
  RequirementCreateInput,
  RequirementItem,
  RequirementQuery,
  RequirementRepositoryPort,
  RequirementUpdateInput,
} from "../domain/recruit.ports";

const UNIQUE_VIOLATION_CODE = "P2002";
const RECORD_NOT_FOUND_CODE = "P2025";
const PROBATION_TRANSFER_TYPE = "probation";

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION_CODE;
}

function asIso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function optionalDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  return value === null || value === "" ? null : new Date(value);
}

const CANDIDATE_BASE_INCLUDE = {
  requirement: { select: { title: true } },
  rounds: { where: { deletedAt: null }, select: { id: true } },
} satisfies Prisma.CandidateInclude;

type CandidateRow = Prisma.CandidateGetPayload<{ include: typeof CANDIDATE_BASE_INCLUDE }>;

const CANDIDATE_DETAIL_INCLUDE = {
  requirement: { select: { title: true } },
  rounds: { where: { deletedAt: null }, orderBy: { roundNo: "asc" } },
  offers: { where: { deletedAt: null }, orderBy: { id: "desc" } },
} satisfies Prisma.CandidateInclude;

type CandidateDetailRow = Prisma.CandidateGetPayload<{ include: typeof CANDIDATE_DETAIL_INCLUDE }>;

function toCandidateItem(row: CandidateRow): CandidateListItem {
  return {
    id: row.id,
    requirementId: row.requirementId,
    requirementTitle: row.requirement?.title ?? null,
    name: row.name,
    mobile: row.mobile,
    email: row.email,
    source: (row.source as CandidateSource | null) ?? null,
    status: row.status as CandidateStatus,
    currentCompany: row.currentCompany,
    currentTitle: row.currentTitle,
    expectedSalary: row.expectedSalary,
    ownerId: row.ownerId,
    userId: row.userId,
    remark: row.remark,
    roundCount: row.rounds.length,
    createdAt: row.createdAt.toISOString(),
  };
}

function toRoundItem(row: {
  id: number;
  roundNo: number;
  interviewerName: string | null;
  scheduledAt: Date | null;
  result: string;
  score: number | null;
  comment: string | null;
}): InterviewRoundItem {
  return {
    id: row.id,
    roundNo: row.roundNo,
    interviewerName: row.interviewerName,
    scheduledAt: asIso(row.scheduledAt),
    result: row.result as InterviewResult,
    score: row.score,
    comment: row.comment,
  };
}

function toOfferItem(row: {
  id: number;
  title: string;
  salary: number | null;
  expectedOnboardAt: Date | null;
  approvalNo: string | null;
  status: string;
  remark: string | null;
}): JobOfferItem {
  return {
    id: row.id,
    title: row.title,
    salary: row.salary,
    expectedOnboardAt: asIso(row.expectedOnboardAt),
    approvalNo: row.approvalNo,
    status: row.status as OfferStatus,
    remark: row.remark,
  };
}

function toCandidateDetail(row: CandidateDetailRow): CandidateDetail {
  return {
    ...toCandidateItem(row as unknown as CandidateRow),
    rounds: row.rounds.map(toRoundItem),
    offers: row.offers.map(toOfferItem),
  };
}

@Injectable()
export class PrismaRecruitRepository implements RequirementRepositoryPort, CandidateRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  async listRequirements(query: RequirementQuery): Promise<{ items: RequirementItem[]; total: number }> {
    const where: Prisma.RecruitRequirementWhereInput = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.keyword) where.title = { contains: query.keyword };

    const [rows, total] = await Promise.all([
      this.prisma.recruitRequirement.findMany({
        where,
        include: { candidates: { where: { deletedAt: null }, select: { id: true } } },
        orderBy: [{ id: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.recruitRequirement.count({ where }),
    ]);

    const ownerNames = await this.loadUserNames(
      rows.map((row) => row.ownerId).filter((id): id is number => id !== null)
    );
    return {
      items: rows.map((row) => ({
        id: row.id,
        title: row.title,
        departmentName: row.departmentName,
        headcount: row.headcount,
        requirement: row.requirement,
        status: row.status as RequirementStatus,
        ownerId: row.ownerId,
        ownerName: row.ownerId !== null ? (ownerNames.get(row.ownerId) ?? null) : null,
        remark: row.remark,
        candidateCount: row.candidates.length,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
      total,
    };
  }

  async findRequirement(id: number): Promise<RequirementItem | null> {
    const row = await this.prisma.recruitRequirement.findFirst({
      where: { id, deletedAt: null },
      include: { candidates: { where: { deletedAt: null }, select: { id: true } } },
    });
    if (!row) return null;
    const ownerNames = await this.loadUserNames(row.ownerId !== null ? [row.ownerId] : []);
    return {
      id: row.id,
      title: row.title,
      departmentName: row.departmentName,
      headcount: row.headcount,
      requirement: row.requirement,
      status: row.status as RequirementStatus,
      ownerId: row.ownerId,
      ownerName: row.ownerId !== null ? (ownerNames.get(row.ownerId) ?? null) : null,
      remark: row.remark,
      candidateCount: row.candidates.length,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async createRequirement(input: RequirementCreateInput): Promise<RequirementItem> {
    const row = await this.prisma.recruitRequirement.create({
      data: {
        title: input.title,
        departmentId: input.departmentId ?? null,
        departmentName: input.departmentName ?? null,
        headcount: input.headcount,
        requirement: input.requirement ?? null,
        ownerId: input.ownerId ?? null,
        remark: input.remark ?? null,
      },
      include: { candidates: { where: { deletedAt: null }, select: { id: true } } },
    });
    const ownerNames = await this.loadUserNames(row.ownerId !== null ? [row.ownerId] : []);
    return {
      id: row.id,
      title: row.title,
      departmentName: row.departmentName,
      headcount: row.headcount,
      requirement: row.requirement,
      status: row.status as RequirementStatus,
      ownerId: row.ownerId,
      ownerName: row.ownerId !== null ? (ownerNames.get(row.ownerId) ?? null) : null,
      remark: row.remark,
      candidateCount: row.candidates.length,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async updateRequirement(id: number, input: RequirementUpdateInput): Promise<boolean> {
    const data: Prisma.RecruitRequirementUpdateManyMutationInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.departmentId !== undefined) data.departmentId = input.departmentId;
    if (input.departmentName !== undefined) data.departmentName = input.departmentName;
    if (input.headcount !== undefined) data.headcount = input.headcount;
    if (input.requirement !== undefined) data.requirement = input.requirement;
    if (input.ownerId !== undefined) data.ownerId = input.ownerId;
    if (input.remark !== undefined) data.remark = input.remark;
    if (input.status !== undefined) data.status = input.status;
    const result = await this.prisma.recruitRequirement.updateMany({ where: { id, deletedAt: null }, data });
    return result.count > 0;
  }

  async listCandidates(query: CandidateQuery): Promise<{ items: CandidateListItem[]; total: number }> {
    const where: Prisma.CandidateWhereInput = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.requirementId !== undefined) where.requirementId = query.requirementId;
    if (query.keyword) {
      where.OR = [
        { name: { contains: query.keyword } },
        { mobile: { contains: query.keyword } },
        { currentCompany: { contains: query.keyword } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.candidate.findMany({
        where,
        include: CANDIDATE_BASE_INCLUDE,
        orderBy: [{ id: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.candidate.count({ where }),
    ]);
    return { items: rows.map(toCandidateItem), total };
  }

  async findCandidate(id: number): Promise<CandidateDetail | null> {
    const row = await this.prisma.candidate.findFirst({
      where: { id, deletedAt: null },
      include: CANDIDATE_DETAIL_INCLUDE,
    });
    return row ? toCandidateDetail(row) : null;
  }

  async createCandidate(input: CandidateCreateInput): Promise<CandidateDetail | "mobile_duplicated"> {
    try {
      const row = await this.prisma.candidate.create({
        data: {
          requirementId: input.requirementId ?? null,
          name: input.name,
          mobile: input.mobile,
          email: input.email ?? null,
          source: input.source ?? null,
          currentCompany: input.currentCompany ?? null,
          currentTitle: input.currentTitle ?? null,
          expectedSalary: input.expectedSalary ?? null,
          ownerId: input.ownerId ?? null,
          remark: input.remark ?? null,
        },
        include: CANDIDATE_DETAIL_INCLUDE,
      });
      return toCandidateDetail(row);
    } catch (error) {
      if (isUniqueViolation(error)) return "mobile_duplicated";
      throw error;
    }
  }

  async updateCandidate(id: number, input: CandidateUpdateInput): Promise<boolean | "mobile_duplicated"> {
    const data: Prisma.CandidateUncheckedUpdateInput = {};
    if (input.requirementId !== undefined) data.requirementId = input.requirementId;
    if (input.name !== undefined) data.name = input.name;
    if (input.mobile !== undefined) data.mobile = input.mobile;
    if (input.email !== undefined) data.email = input.email;
    if (input.source !== undefined) data.source = input.source;
    if (input.status !== undefined) data.status = input.status;
    if (input.currentCompany !== undefined) data.currentCompany = input.currentCompany;
    if (input.currentTitle !== undefined) data.currentTitle = input.currentTitle;
    if (input.expectedSalary !== undefined) data.expectedSalary = input.expectedSalary;
    if (input.ownerId !== undefined) data.ownerId = input.ownerId;
    if (input.remark !== undefined) data.remark = input.remark;
    try {
      await this.prisma.candidate.update({ where: { id }, data });
      return true;
    } catch (error) {
      if (isUniqueViolation(error)) return "mobile_duplicated";
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === RECORD_NOT_FOUND_CODE) return false;
      throw error;
    }
  }

  async addRound(input: InterviewRoundCreateInput): Promise<InterviewRoundItem> {
    const last = await this.prisma.interviewRound.findFirst({
      where: { candidateId: input.candidateId, deletedAt: null },
      orderBy: { roundNo: "desc" },
      select: { roundNo: true },
    });
    const row = await this.prisma.interviewRound.create({
      data: {
        candidateId: input.candidateId,
        roundNo: (last?.roundNo ?? 0) + 1,
        interviewerId: input.interviewerId ?? null,
        interviewerName: input.interviewerName ?? null,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        score: input.score ?? null,
        comment: input.comment ?? null,
      },
    });
    return toRoundItem(row);
  }

  async updateRound(candidateId: number, roundId: number, input: InterviewRoundUpdateInput): Promise<boolean> {
    const data: Prisma.InterviewRoundUpdateManyMutationInput = {};
    if (input.result !== undefined) data.result = input.result;
    if (input.score !== undefined) data.score = input.score;
    if (input.comment !== undefined) data.comment = input.comment;
    if (input.scheduledAt !== undefined) data.scheduledAt = optionalDate(input.scheduledAt);
    const result = await this.prisma.interviewRound.updateMany({
      where: { id: roundId, candidateId, deletedAt: null },
      data,
    });
    return result.count > 0;
  }

  async createOffer(input: JobOfferCreateInput): Promise<JobOfferItem> {
    const row = await this.prisma.jobOffer.create({
      data: {
        candidateId: input.candidateId,
        title: input.title,
        salary: input.salary ?? null,
        expectedOnboardAt: input.expectedOnboardAt ? new Date(input.expectedOnboardAt) : null,
        approvalNo: input.approvalNo ?? null,
        status: input.status ?? "draft",
        remark: input.remark ?? null,
      },
    });
    return toOfferItem(row);
  }

  /**
   * 入职一件事：候选人置 hired、绑定系统用户、最新 Offer 置 onboarded、写一条「转正」类入职异动。
   * 事务内完成，避免状态与异动记录不一致。
   */
  async onboard(input: OnboardInput): Promise<boolean | "user_not_found"> {
    const user = await this.prisma.user.findFirst({
      where: { id: input.userId, deletedAt: null },
      select: { id: true, name: true, employeeNo: true },
    });
    if (!user) return "user_not_found";

    const candidate = await this.prisma.candidate.findFirst({
      where: { id: input.candidateId, deletedAt: null },
      select: { id: true, name: true },
    });
    if (!candidate) return false;

    const latestOffer = await this.prisma.jobOffer.findFirst({
      where: { candidateId: input.candidateId, deletedAt: null },
      orderBy: { id: "desc" },
      select: { id: true },
    });

    await this.prisma.$transaction([
      this.prisma.candidate.update({
        where: { id: input.candidateId },
        data: { status: "hired", userId: input.userId },
      }),
      ...(latestOffer
        ? [this.prisma.jobOffer.update({ where: { id: latestOffer.id }, data: { status: "onboarded" } })]
        : []),
      this.prisma.employeeTransfer.create({
        data: {
          userId: input.userId,
          type: PROBATION_TRANSFER_TYPE,
          fromValue: `候选人 ${candidate.name}`,
          toValue: `入职（工号 ${user.employeeNo ?? "-"}）`,
          effectiveAt: new Date(input.effectiveAt),
          approvalNo: input.approvalNo ?? null,
          remark: "招聘入职",
          operatorId: input.userId,
        },
      }),
    ]);
    return true;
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
}
