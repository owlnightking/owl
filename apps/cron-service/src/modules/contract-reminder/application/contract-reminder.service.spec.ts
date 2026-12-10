import { describe, expect, it, vi } from "vitest";
import { ContractReminderService } from "./contract-reminder.service";
import type {
  ContractReminderRepositoryPort,
  ExpiringContractUser,
  NotificationDraft,
} from "../domain/contract-reminder.ports";

const EMPLOYEE_USER_ID = 7;
const ADMIN_USER_ID = 1;
const NOW = new Date("2026-12-10T00:00:00.000Z");
const CONTRACT_END = "2026-12-31T00:00:00.000Z";
const CONTRACT_END_DATE_TEXT = "2026-12-31";

function makeUser(overrides: Partial<ExpiringContractUser> = {}): ExpiringContractUser {
  return { userId: EMPLOYEE_USER_ID, name: "张三", contractEndAt: new Date(CONTRACT_END), ...overrides };
}

function makeRepo(overrides: Partial<ContractReminderRepositoryPort> = {}): ContractReminderRepositoryPort {
  return {
    findExpiringUsers: vi.fn(async () => [makeUser()]),
    findAdminUserIds: vi.fn(async () => [ADMIN_USER_ID]),
    findExistingReminderKeys: vi.fn(async () => new Set<string>()),
    createNotifications: vi.fn(async (drafts: NotificationDraft[]) => drafts.length),
    ...overrides,
  };
}

describe("ContractReminderService", () => {
  it("成功路径：到期员工各生成本人 + 管理员两条提醒", async () => {
    const repo = makeRepo();
    const service = new ContractReminderService(repo);
    const result = await service.execute(NOW);

    expect(result).toEqual({ notified: 2, skipped: 0 });
    const drafts = vi.mocked(repo.createNotifications).mock.calls[0][0];
    expect(drafts).toHaveLength(2);
    expect(drafts.map((draft) => draft.userId).sort()).toEqual([ADMIN_USER_ID, EMPLOYEE_USER_ID]);
    expect(drafts.every((draft) => draft.type === "contract_reminder")).toBe(true);
    expect(drafts.every((draft) => draft.channel === "in-app")).toBe(true);
    expect(drafts.some((draft) => draft.content.includes(CONTRACT_END_DATE_TEXT))).toBe(true);
  });

  it("成功路径：无到期合同时不查管理员、不写通知", async () => {
    const repo = makeRepo({ findExpiringUsers: vi.fn(async () => []) });
    const service = new ContractReminderService(repo);
    const result = await service.execute();

    expect(result).toEqual({ notified: 0, skipped: 0 });
    expect(repo.findAdminUserIds).not.toHaveBeenCalled();
    expect(repo.createNotifications).not.toHaveBeenCalled();
  });

  it("幂等：已存在同内容提醒的接收人跳过，不重复写入", async () => {
    const repo = makeRepo({
      findExistingReminderKeys: vi.fn(
        async (drafts: NotificationDraft[]) =>
          new Set(drafts.filter((d) => d.userId === EMPLOYEE_USER_ID).map((d) => `${d.userId} ${d.content}`))
      ),
    });
    const service = new ContractReminderService(repo);
    const result = await service.execute(NOW);

    expect(result).toEqual({ notified: 1, skipped: 1 });
    const drafts = vi.mocked(repo.createNotifications).mock.calls[0][0];
    expect(drafts).toHaveLength(1);
    expect(drafts[0].userId).toBe(ADMIN_USER_ID);
  });

  it("失败路径：仓储抛错时向上抛出", async () => {
    const repo = makeRepo({ findExpiringUsers: vi.fn(async () => Promise.reject(new Error("db down"))) });
    const service = new ContractReminderService(repo);
    await expect(service.execute()).rejects.toThrow("db down");
  });
});
