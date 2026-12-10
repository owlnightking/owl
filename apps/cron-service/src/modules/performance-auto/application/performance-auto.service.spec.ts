import { describe, expect, it, vi } from "vitest";
import { PerformanceAutoService } from "./performance-auto.service";
import type { PerformanceAutoRepositoryPort } from "../domain/performance-auto.ports";

const YEAR = 2027;
const QUARTER = 4;
const ACTIVE_IDS = [1, 2, 3];
const RATED_IDS = [1];

function makeRepo(overrides: Partial<PerformanceAutoRepositoryPort> = {}): PerformanceAutoRepositoryPort {
  return {
    findActiveUserIds: vi.fn(async () => ACTIVE_IDS),
    findRatedUserIds: vi.fn(async () => RATED_IDS),
    createDefaultRatings: vi.fn(async (userIds: number[]) => userIds.length),
    ...overrides,
  };
}

describe("PerformanceAutoService", () => {
  it("成功路径：季度首日给未录入人员补 B", async () => {
    const repo = makeRepo();
    const service = new PerformanceAutoService(repo);
    // 2027-01-01 → 上一季度为 2026 Q4
    const result = await service.execute(new Date("2027-01-01T02:10:00.000Z"));
    expect(result).toEqual({ created: ACTIVE_IDS.length - RATED_IDS.length, year: YEAR - 1, quarter: QUARTER });
    expect(repo.createDefaultRatings).toHaveBeenCalledWith(
      ACTIVE_IDS.filter((id) => !RATED_IDS.includes(id)),
      YEAR - 1,
      QUARTER,
      "B"
    );
  });

  it("成功路径：已录入全部人员时不写库", async () => {
    const repo = makeRepo({ findRatedUserIds: vi.fn(async () => ACTIVE_IDS) });
    const service = new PerformanceAutoService(repo);
    const result = await service.execute(new Date("2027-04-01T02:10:00.000Z"));
    expect(result).toEqual({ created: 0, year: YEAR, quarter: 1 });
    expect(repo.createDefaultRatings).toHaveBeenCalledWith([], YEAR, 1, "B");
  });
});
