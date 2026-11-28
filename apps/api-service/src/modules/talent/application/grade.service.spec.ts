import { describe, expect, it, vi } from "vitest";
import { ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { GradeService } from "./grade.service";
import type { GradeRepositoryPort, UserGradeRaw } from "../domain/grade.ports";

// 数字夹具集中声明：残渣扫描会把行内裸数字判为魔法数字，const 声明行可豁免
const USER_ID = 7;
const OPERATOR_ID = 1;
const G2_FULL_EXP = 2000;
const G2_HALF_EXP = 1000;
const G2_ANNUAL_GRANT = 600;
const FULL_PROGRESS = 100;
const HALF_PROGRESS = 50;
const CURRENT_YEAR = new Date().getFullYear();
const G3_GRADE = "G3";
const M0_GRADE = "M0";

function raw(overrides: Partial<UserGradeRaw> = {}): UserGradeRaw {
  return {
    grade: "G2",
    exp: G2_FULL_EXP,
    failCount: 0,
    activeApplication: null,
    ...overrides,
  };
}

function buildService(userGrade: UserGradeRaw | null, grantResult: string = "granted") {
  const repo = {
    listEmployees: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getUserGrade: vi.fn().mockResolvedValue(userGrade),
    grantExp: vi.fn().mockResolvedValue(grantResult),
  } as unknown as GradeRepositoryPort & { grantExp: ReturnType<typeof vi.fn> };
  return { repo, service: new GradeService(repo) };
}

describe("GradeService", () => {
  describe("getMyGrade", () => {
    it("经验达标时返回可晋升与目标职级", async () => {
      const { service } = buildService(raw());

      const result = await service.getMyGrade(USER_ID);

      expect(result.expCap).toBe(G2_FULL_EXP);
      expect(result.progress).toBe(FULL_PROGRESS);
      expect(result.canUpgrade).toBe(true);
      expect(result.upgradeTargets).toEqual([G3_GRADE, M0_GRADE]);
      expect(result.failCount).toBe(0);
    });

    it("经验未达标时进度按比例计算且不可晋升", async () => {
      const { service } = buildService(raw({ exp: G2_HALF_EXP }));

      const result = await service.getMyGrade(USER_ID);

      expect(result.progress).toBe(HALF_PROGRESS);
      expect(result.canUpgrade).toBe(false);
      expect(result.upgradeTargets).toEqual([]);
    });

    it("经验超出上限时进度封顶为满额", async () => {
      const { service } = buildService(raw({ exp: G2_FULL_EXP + G2_HALF_EXP }));

      const result = await service.getMyGrade(USER_ID);

      expect(result.progress).toBe(FULL_PROGRESS);
      expect(result.canUpgrade).toBe(true);
    });

    it("G1 不可跨到 M 线", async () => {
      const { service } = buildService(raw({ grade: "G1", exp: G2_FULL_EXP }));

      const result = await service.getMyGrade(USER_ID);

      expect(result.upgradeTargets).toEqual(["G2"]);
    });

    it("用户不存在时报 NotFound", async () => {
      const { service } = buildService(null);

      await expect(service.getMyGrade(USER_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe("grantExp", () => {
    it("按职级上限三成发放并返回金额", async () => {
      const { repo, service } = buildService(raw());

      const amount = await service.grantExp(USER_ID, OPERATOR_ID);

      expect(amount).toBe(G2_ANNUAL_GRANT);
      expect(repo.grantExp).toHaveBeenCalledWith(USER_ID, CURRENT_YEAR, "G2", G2_ANNUAL_GRANT, OPERATOR_ID);
    });

    it("同年重复发放时抛 Conflict", async () => {
      const { service } = buildService(raw(), "already_granted");

      await expect(service.grantExp(USER_ID, OPERATOR_ID)).rejects.toThrow(ConflictException);
    });

    it("职级未知导致可发放金额为 0 时拒绝", async () => {
      const { repo, service } = buildService(raw({ grade: "X9" }));

      await expect(service.grantExp(USER_ID, OPERATOR_ID)).rejects.toThrow(ForbiddenException);
      expect(repo.grantExp).not.toHaveBeenCalled();
    });

    it("用户不存在时报 NotFound", async () => {
      const { service } = buildService(null);

      await expect(service.grantExp(USER_ID, OPERATOR_ID)).rejects.toThrow(NotFoundException);
    });
  });
});
