import { describe, expect, it, vi } from "vitest";
import { ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { PromotionService } from "./promotion.service";
import { PROMOTION_STATUS, type PromotionStatus } from "@owl/shared";
import type { GradeRepositoryPort } from "../domain/grade.ports";
import type {
  PromotionDefenseCommand,
  PromotionItem,
  PromotionOutcome,
  PromotionRepositoryPort,
} from "../domain/promotion.ports";

// 数字夹具集中声明：残渣扫描会把行内裸数字判为魔法数字，const 声明行可豁免
const APPLICANT_ID = 7;
const APPROVER_ID = 1;
const PROMOTION_ID = 12;
const G2_FULL_EXP = 2000;
const G2_PARTIAL_EXP = 1500;
const EXP_AFTER_FIRST_FAIL = 1800;
const EXP_AFTER_SECOND_FAIL = 1600;
const ZERO_FAIL_COUNT = 0;
const ONE_FAIL_COUNT = 1;
const TWO_FAIL_COUNT = 2;
const DRAIN_FAIL_COUNT = 9;
const TEACHER_ID = 3;
const G3_GRADE = "G3";
const EMPLOYEE_NO = "E10023";

function buildItem(overrides: Partial<PromotionItem> = {}): PromotionItem {
  return {
    id: PROMOTION_ID,
    userId: APPLICANT_ID,
    userName: "张三",
    userAvatar: null,
    employeeNo: EMPLOYEE_NO,
    fromGrade: "G2",
    toGrade: G3_GRADE,
    track: "G",
    status: PROMOTION_STATUS.APPLIED,
    defenseMaterialUrl: null,
    defenseTeacherId: null,
    defenseTeacherName: null,
    defenseComment: null,
    defendedAt: null,
    approverId: null,
    approvedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

function buildService(
  options: {
    grade?: { grade: string; exp: number; failCount: number } | null;
    active?: { id: number; status: PromotionStatus; toGrade: string; createdAt: Date } | null;
    item?: PromotionItem | null;
    approveOk?: boolean;
    defenseOk?: boolean;
    /** 答辩老师姓名解析结果；null 模拟人员不存在 */
    teacherName?: string | null;
  } = {}
) {
  const promotionRepo = {
    list: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    findById: vi.fn().mockResolvedValue(options.item === undefined ? buildItem() : options.item),
    findActiveByUser: vi.fn().mockResolvedValue(options.active ?? null),
    create: vi.fn().mockResolvedValue(buildItem()),
    approve: vi.fn().mockResolvedValue(options.approveOk ?? true),
    completeDefense: vi.fn().mockResolvedValue(options.defenseOk ?? true),
  } as unknown as PromotionRepositoryPort & {
    create: ReturnType<typeof vi.fn>;
    completeDefense: ReturnType<typeof vi.fn>;
    approve: ReturnType<typeof vi.fn>;
  };

  const gradeRepo = {
    listEmployees: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getUserGrade: vi
      .fn()
      .mockResolvedValue(
        options.grade === undefined
          ? { grade: "G2", exp: G2_FULL_EXP, failCount: ZERO_FAIL_COUNT, activeApplication: null }
          : options.grade === null
            ? null
            : { ...options.grade, activeApplication: null }
      ),
    getUserName: vi.fn().mockResolvedValue(options.teacherName === undefined ? "李四" : options.teacherName),
    grantExp: vi.fn().mockResolvedValue("granted"),
  } as unknown as GradeRepositoryPort;

  return { promotionRepo, gradeRepo, service: new PromotionService(promotionRepo, gradeRepo) };
}

describe("PromotionService", () => {
  describe("create", () => {
    it("经验达标且线路匹配时创建申请", async () => {
      const { promotionRepo, service } = buildService();

      await service.create(APPLICANT_ID, { track: "G", targetGrade: G3_GRADE });

      expect(promotionRepo.create).toHaveBeenCalledWith(APPLICANT_ID, "G2", {
        track: "G",
        targetGrade: G3_GRADE,
      });
    });

    it("跨线申请允许 G2 落到 M0", async () => {
      const { promotionRepo, service } = buildService();

      await service.create(APPLICANT_ID, { track: "M", targetGrade: "M0" });

      expect(promotionRepo.create).toHaveBeenCalledWith(APPLICANT_ID, "G2", {
        track: "M",
        targetGrade: "M0",
      });
    });

    it("经验未达标时拒绝", async () => {
      const { promotionRepo, service } = buildService({
        grade: { grade: "G2", exp: G2_PARTIAL_EXP, failCount: ZERO_FAIL_COUNT },
      });

      await expect(service.create(APPLICANT_ID, { track: "G", targetGrade: G3_GRADE })).rejects.toThrow(
        ForbiddenException
      );
      expect(promotionRepo.create).not.toHaveBeenCalled();
    });

    it("目标职级与所选线路不符时拒绝", async () => {
      const { service } = buildService();

      await expect(service.create(APPLICANT_ID, { track: "G", targetGrade: "M0" })).rejects.toThrow(ForbiddenException);
    });

    it("已有进行中的申请时拒绝重复提交", async () => {
      const { promotionRepo, service } = buildService({
        active: { id: PROMOTION_ID, status: PROMOTION_STATUS.APPLIED, toGrade: G3_GRADE, createdAt: new Date() },
      });

      await expect(service.create(APPLICANT_ID, { track: "G", targetGrade: G3_GRADE })).rejects.toThrow(
        ConflictException
      );
      expect(promotionRepo.create).not.toHaveBeenCalled();
    });

    it("用户不存在时报 NotFound", async () => {
      const { service } = buildService({ grade: null });

      await expect(service.create(APPLICANT_ID, { track: "G", targetGrade: G3_GRADE })).rejects.toThrow(
        NotFoundException
      );
    });
  });

  describe("approve", () => {
    it("已申请状态同意后流转为答辩中", async () => {
      const { promotionRepo, service } = buildService();

      await service.approve(PROMOTION_ID, APPROVER_ID);

      expect(promotionRepo.approve).toHaveBeenCalledWith(PROMOTION_ID, APPROVER_ID);
    });

    it("非已申请状态不可同意", async () => {
      const { promotionRepo, service } = buildService({
        item: buildItem({ status: PROMOTION_STATUS.DEFENDING }),
      });

      await expect(service.approve(PROMOTION_ID, APPROVER_ID)).rejects.toThrow(ForbiddenException);
      expect(promotionRepo.approve).not.toHaveBeenCalled();
    });

    it("并发下已被处理时抛 Conflict", async () => {
      const { service } = buildService({ approveOk: false });

      await expect(service.approve(PROMOTION_ID, APPROVER_ID)).rejects.toThrow(ConflictException);
    });

    it("申请不存在时报 NotFound", async () => {
      const { service } = buildService({ item: null });

      await expect(service.approve(PROMOTION_ID, APPROVER_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe("defense", () => {
    const defenseInput = {
      defenseMaterialUrl: "https://example.feishu.cn/docx/abc",
      defenseTeacherId: TEACHER_ID,
      defenseComment: "答辩通过",
    };

    async function captureOutcome(service: PromotionService, result: "succeeded" | "failed") {
      return service.defense(PROMOTION_ID, APPROVER_ID, { ...defenseInput, result });
    }

    it("答辩成功：晋升到目标职级、经验保留、失败计数清零", async () => {
      const { promotionRepo, service } = buildService({
        item: buildItem({ status: PROMOTION_STATUS.DEFENDING }),
        grade: { grade: "G2", exp: G2_FULL_EXP, failCount: TWO_FAIL_COUNT },
      });

      await captureOutcome(service, "succeeded");

      const command = promotionRepo.completeDefense.mock.calls[0][2] as PromotionDefenseCommand;
      expect(command.outcome).toEqual<PromotionOutcome>({
        status: "succeeded",
        newGrade: G3_GRADE,
        newExp: G2_FULL_EXP,
        newFailCount: ZERO_FAIL_COUNT,
      });
    });

    it("答辩失败首次扣当前经验一成", async () => {
      const { promotionRepo, service } = buildService({
        item: buildItem({ status: PROMOTION_STATUS.DEFENDING }),
        grade: { grade: "G2", exp: G2_FULL_EXP, failCount: ZERO_FAIL_COUNT },
      });

      await captureOutcome(service, "failed");

      const command = promotionRepo.completeDefense.mock.calls[0][2] as PromotionDefenseCommand;
      expect(command.outcome).toEqual<PromotionOutcome>({
        status: "failed",
        newGrade: "G2",
        newExp: EXP_AFTER_FIRST_FAIL,
        newFailCount: ONE_FAIL_COUNT,
      });
    });

    it("答辩失败第二次扣当前经验两成，职级不变", async () => {
      const { promotionRepo, service } = buildService({
        item: buildItem({ status: PROMOTION_STATUS.DEFENDING }),
        grade: { grade: "G2", exp: G2_FULL_EXP, failCount: ONE_FAIL_COUNT },
      });

      await captureOutcome(service, "failed");

      const command = promotionRepo.completeDefense.mock.calls[0][2] as PromotionDefenseCommand;
      expect(command.outcome).toEqual<PromotionOutcome>({
        status: "failed",
        newGrade: "G2",
        newExp: EXP_AFTER_SECOND_FAIL,
        newFailCount: TWO_FAIL_COUNT,
      });
    });

    it("失败次数累计满额后把当前经验扣尽", async () => {
      const { promotionRepo, service } = buildService({
        item: buildItem({ status: PROMOTION_STATUS.DEFENDING }),
        grade: { grade: "G2", exp: G2_FULL_EXP, failCount: DRAIN_FAIL_COUNT },
      });

      await captureOutcome(service, "failed");

      const command = promotionRepo.completeDefense.mock.calls[0][2] as PromotionDefenseCommand;
      expect(command.outcome.newExp).toBe(0);
      expect(command.outcome.newGrade).toBe("G2");
    });

    it("答辩老师不存在时拒绝", async () => {
      const { promotionRepo, service } = buildService({
        item: buildItem({ status: PROMOTION_STATUS.DEFENDING }),
        teacherName: null,
      });

      await expect(captureOutcome(service, "succeeded")).rejects.toThrow(ForbiddenException);
      expect(promotionRepo.completeDefense).not.toHaveBeenCalled();
    });

    it("非答辩中状态不可填写结果", async () => {
      const { promotionRepo, service } = buildService({
        item: buildItem({ status: PROMOTION_STATUS.APPLIED }),
      });

      await expect(captureOutcome(service, "succeeded")).rejects.toThrow(ForbiddenException);
      expect(promotionRepo.completeDefense).not.toHaveBeenCalled();
    });

    it("并发下已被处理时抛 Conflict", async () => {
      const { service } = buildService({
        item: buildItem({ status: PROMOTION_STATUS.DEFENDING }),
        defenseOk: false,
      });

      await expect(captureOutcome(service, "succeeded")).rejects.toThrow(ConflictException);
    });
  });
});
