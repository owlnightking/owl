import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { CANDIDATE_STATUS, CANDIDATE_STATUS_TRANSITIONS, type CandidateStatus } from "@owl/shared";
import {
  CANDIDATE_REPOSITORY,
  type CandidateCreateInput,
  type CandidateDetail,
  type CandidateListItem,
  type CandidateQuery,
  type CandidateRepositoryPort,
  type CandidateUpdateInput,
  type InterviewRoundCreateInput,
  type InterviewRoundUpdateInput,
  type JobOfferCreateInput,
  type OnboardInput,
} from "../domain/recruit.ports";

function assertTransition(from: CandidateStatus, to: CandidateStatus): void {
  if (from === to) return;
  const allowed = CANDIDATE_STATUS_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException(`不允许从「${CANDIDATE_STATUS[from]}」流转到「${CANDIDATE_STATUS[to]}」`);
  }
}

@Injectable()
export class CandidateService {
  constructor(@Inject(CANDIDATE_REPOSITORY) private readonly repo: CandidateRepositoryPort) {}

  async list(query: CandidateQuery): Promise<{ items: CandidateListItem[]; total: number }> {
    return this.repo.listCandidates(query);
  }

  async getDetail(id: number): Promise<CandidateDetail> {
    const detail = await this.repo.findCandidate(id);
    if (!detail) throw new NotFoundException("候选人不存在");
    return detail;
  }

  async create(input: CandidateCreateInput): Promise<CandidateDetail> {
    const result = await this.repo.createCandidate(input);
    if (result === "mobile_duplicated") throw new ConflictException("该手机号已存在候选人记录");
    return result;
  }

  /** 更新字段；带 status 时按状态机校验流转 */
  async update(id: number, input: CandidateUpdateInput): Promise<CandidateDetail> {
    const current = await this.getDetail(id);
    if (input.status && input.status !== current.status) {
      assertTransition(current.status, input.status);
    }
    const result = await this.repo.updateCandidate(id, input);
    if (result === "mobile_duplicated") throw new ConflictException("该手机号已存在候选人记录");
    if (!result) throw new NotFoundException("候选人不存在");
    return this.getDetail(id);
  }

  async addRound(input: InterviewRoundCreateInput) {
    await this.getDetail(input.candidateId);
    return this.repo.addRound(input);
  }

  async updateRound(candidateId: number, roundId: number, input: InterviewRoundUpdateInput): Promise<void> {
    const found = await this.repo.updateRound(candidateId, roundId, input);
    if (!found) throw new NotFoundException("面试轮次不存在");
  }

  async createOffer(input: JobOfferCreateInput) {
    await this.getDetail(input.candidateId);
    return this.repo.createOffer(input);
  }

  /** 入职：仅「Offer」状态可入职，绑定系统用户并自动写入职异动 */
  async onboard(input: OnboardInput): Promise<void> {
    const candidate = await this.getDetail(input.candidateId);
    assertTransition(candidate.status, "hired");
    const result = await this.repo.onboard(input);
    if (result === "user_not_found") throw new NotFoundException("绑定的系统用户不存在");
    if (!result) throw new NotFoundException("候选人不存在");
  }
}
