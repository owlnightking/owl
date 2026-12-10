import type { CandidateSource, CandidateStatus, InterviewResult, OfferStatus, RequirementStatus } from "@owl/shared";

export interface RequirementItem {
  id: number;
  title: string;
  departmentName: string | null;
  headcount: number;
  requirement: string | null;
  status: RequirementStatus;
  ownerId: number | null;
  ownerName: string | null;
  remark: string | null;
  candidateCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface RequirementQuery {
  keyword?: string;
  status?: RequirementStatus;
  page: number;
  pageSize: number;
}

export interface RequirementCreateInput {
  title: string;
  departmentId?: string | null;
  departmentName?: string | null;
  headcount: number;
  requirement?: string | null;
  ownerId?: number | null;
  remark?: string | null;
}

export interface RequirementUpdateInput {
  title?: string;
  departmentId?: string | null;
  departmentName?: string | null;
  headcount?: number;
  requirement?: string | null;
  ownerId?: number | null;
  remark?: string | null;
  status?: RequirementStatus;
}

export interface InterviewRoundItem {
  id: number;
  roundNo: number;
  interviewerName: string | null;
  scheduledAt: string | null;
  result: InterviewResult;
  score: number | null;
  comment: string | null;
}

export interface JobOfferItem {
  id: number;
  title: string;
  salary: number | null;
  expectedOnboardAt: string | null;
  approvalNo: string | null;
  status: OfferStatus;
  remark: string | null;
}

export interface CandidateListItem {
  id: number;
  requirementId: number | null;
  requirementTitle: string | null;
  name: string;
  mobile: string;
  email: string | null;
  source: CandidateSource | null;
  status: CandidateStatus;
  currentCompany: string | null;
  currentTitle: string | null;
  expectedSalary: number | null;
  ownerId: number | null;
  userId: number | null;
  remark: string | null;
  roundCount: number;
  createdAt: string;
}

export interface CandidateDetail extends CandidateListItem {
  rounds: InterviewRoundItem[];
  offers: JobOfferItem[];
}

export interface CandidateQuery {
  keyword?: string;
  status?: CandidateStatus;
  requirementId?: number;
  page: number;
  pageSize: number;
}

export interface CandidateCreateInput {
  requirementId?: number | null;
  name: string;
  mobile: string;
  email?: string | null;
  source?: CandidateSource | null;
  currentCompany?: string | null;
  currentTitle?: string | null;
  expectedSalary?: number | null;
  ownerId?: number | null;
  remark?: string | null;
}

export interface CandidateUpdateInput {
  requirementId?: number | null;
  name?: string;
  mobile?: string;
  email?: string | null;
  source?: CandidateSource | null;
  status?: CandidateStatus;
  currentCompany?: string | null;
  currentTitle?: string | null;
  expectedSalary?: number | null;
  ownerId?: number | null;
  remark?: string | null;
}

export interface InterviewRoundCreateInput {
  candidateId: number;
  interviewerId?: number | null;
  interviewerName?: string | null;
  scheduledAt?: string | null;
  score?: number | null;
  comment?: string | null;
}

export interface InterviewRoundUpdateInput {
  result?: InterviewResult;
  score?: number | null;
  comment?: string | null;
  scheduledAt?: string | null;
}

export interface JobOfferCreateInput {
  candidateId: number;
  title: string;
  salary?: number | null;
  expectedOnboardAt?: string | null;
  approvalNo?: string | null;
  status?: OfferStatus;
  remark?: string | null;
}

export interface OnboardInput {
  candidateId: number;
  userId: number;
  effectiveAt: string;
  approvalNo?: string | null;
}

export interface RequirementRepositoryPort {
  listRequirements(query: RequirementQuery): Promise<{ items: RequirementItem[]; total: number }>;
  findRequirement(id: number): Promise<RequirementItem | null>;
  createRequirement(input: RequirementCreateInput): Promise<RequirementItem>;
  updateRequirement(id: number, input: RequirementUpdateInput): Promise<boolean>;
}

export interface CandidateRepositoryPort {
  listCandidates(query: CandidateQuery): Promise<{ items: CandidateListItem[]; total: number }>;
  findCandidate(id: number): Promise<CandidateDetail | null>;
  createCandidate(input: CandidateCreateInput): Promise<CandidateDetail | "mobile_duplicated">;
  updateCandidate(id: number, input: CandidateUpdateInput): Promise<boolean | "mobile_duplicated">;
  addRound(input: InterviewRoundCreateInput): Promise<InterviewRoundItem>;
  updateRound(candidateId: number, roundId: number, input: InterviewRoundUpdateInput): Promise<boolean>;
  createOffer(input: JobOfferCreateInput): Promise<JobOfferItem>;
  /** 入职：绑定系统用户 + 候选人置 hired + Offer 置 onboarded + 写异动记录（事务） */
  onboard(input: OnboardInput): Promise<boolean | "user_not_found">;
}

export const REQUIREMENT_REPOSITORY = Symbol("REQUIREMENT_REPOSITORY");
export const CANDIDATE_REPOSITORY = Symbol("CANDIDATE_REPOSITORY");
export const REQUIREMENT_SERVICE = Symbol("REQUIREMENT_SERVICE");
export const CANDIDATE_SERVICE = Symbol("CANDIDATE_SERVICE");
