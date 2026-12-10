import { describe, expect, it, vi } from "vitest";
import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { CandidateService } from "./candidate.service";
import type { CandidateDetail, CandidateRepositoryPort, OnboardInput } from "../domain/recruit.ports";

const CANDIDATE_ID = 1;
const MISSING_ID = 999;
const USER_ID = 405;
const MOBILE = "13800000000";
const EFFECTIVE_DATE = "2026-12-20";

function makeDetail(overrides: Partial<CandidateDetail> = {}): CandidateDetail {
  return {
    id: CANDIDATE_ID,
    requirementId: 1,
    requirementTitle: "前端工程师",
    name: "张三",
    mobile: MOBILE,
    email: null,
    source: "boss",
    status: "screening",
    currentCompany: null,
    currentTitle: null,
    expectedSalary: null,
    ownerId: null,
    userId: null,
    remark: null,
    roundCount: 0,
    createdAt: "2026-12-10T00:00:00.000Z",
    rounds: [],
    offers: [],
    ...overrides,
  };
}

function makeRepo(overrides: Partial<CandidateRepositoryPort> = {}): CandidateRepositoryPort {
  return {
    listCandidates: vi.fn(async () => ({ items: [], total: 0 })),
    findCandidate: vi.fn(async () => makeDetail()),
    createCandidate: vi.fn(async () => makeDetail()),
    updateCandidate: vi.fn(async () => true),
    addRound: vi.fn(async () => ({
      id: 1,
      roundNo: 1,
      interviewerName: "王五",
      scheduledAt: null,
      result: "pending" as const,
      score: null,
      comment: null,
    })),
    updateRound: vi.fn(async () => true),
    createOffer: vi.fn(async () => ({
      id: 1,
      title: "前端工程师",
      salary: null,
      expectedOnboardAt: null,
      approvalNo: null,
      status: "draft" as const,
      remark: null,
    })),
    onboard: vi.fn(async () => true),
    ...overrides,
  };
}

const BASE_CREATE = {
  name: "张三",
  mobile: MOBILE,
};

describe("CandidateService", () => {
  it("成功路径：新建候选人", async () => {
    const repo = makeRepo();
    const service = new CandidateService(repo);
    const created = await service.create(BASE_CREATE);
    expect(created.id).toBe(CANDIDATE_ID);
    expect(repo.createCandidate).toHaveBeenCalledWith(BASE_CREATE);
  });

  it("失败路径：手机号重复返回冲突", async () => {
    const repo = makeRepo({ createCandidate: vi.fn(async () => "mobile_duplicated" as const) });
    const service = new CandidateService(repo);
    await expect(service.create(BASE_CREATE)).rejects.toBeInstanceOf(ConflictException);
  });

  it("失败路径：候选人不存在时 getDetail 抛 NotFound", async () => {
    const repo = makeRepo({ findCandidate: vi.fn(async () => null) });
    const service = new CandidateService(repo);
    await expect(service.getDetail(MISSING_ID)).rejects.toBeInstanceOf(NotFoundException);
  });

  it("状态机：初筛 → 面试中 允许", async () => {
    const repo = makeRepo();
    const service = new CandidateService(repo);
    await expect(service.update(CANDIDATE_ID, { status: "interview" })).resolves.toBeTruthy();
    expect(repo.updateCandidate).toHaveBeenCalledWith(CANDIDATE_ID, { status: "interview" });
  });

  it("状态机：初筛 → 已入职 拒绝", async () => {
    const repo = makeRepo();
    const service = new CandidateService(repo);
    await expect(service.update(CANDIDATE_ID, { status: "hired" })).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.updateCandidate).not.toHaveBeenCalled();
  });

  it("状态机：已入职为终态，不可再流转", async () => {
    const repo = makeRepo({ findCandidate: vi.fn(async () => makeDetail({ status: "hired" })) });
    const service = new CandidateService(repo);
    await expect(service.update(CANDIDATE_ID, { status: "interview" })).rejects.toBeInstanceOf(BadRequestException);
  });

  it("成功路径：新增面试轮次自动取下一轮", async () => {
    const repo = makeRepo();
    const service = new CandidateService(repo);
    const round = await service.addRound({ candidateId: CANDIDATE_ID, interviewerName: "王五" });
    expect(round.roundNo).toBe(1);
    expect(repo.addRound).toHaveBeenCalledWith({ candidateId: CANDIDATE_ID, interviewerName: "王五" });
  });

  it("入职：仅 Offer 状态可入职；非 Offer 状态拒绝", async () => {
    const repo = makeRepo();
    const service = new CandidateService(repo);
    const input: OnboardInput = {
      candidateId: CANDIDATE_ID,
      userId: USER_ID,
      effectiveAt: EFFECTIVE_DATE,
    };
    await expect(service.onboard(input)).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.onboard).not.toHaveBeenCalled();
  });

  it("入职：Offer 状态可入职，仓储返回缺失用户时抛 NotFound", async () => {
    const repo = makeRepo({
      findCandidate: vi.fn(async () => makeDetail({ status: "offer" })),
      onboard: vi.fn(async () => "user_not_found" as const),
    });
    const service = new CandidateService(repo);
    await expect(
      service.onboard({ candidateId: CANDIDATE_ID, userId: USER_ID, effectiveAt: EFFECTIVE_DATE })
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
