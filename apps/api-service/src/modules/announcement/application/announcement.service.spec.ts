import { beforeEach, describe, expect, it, vi } from "vitest";
import { AnnouncementService } from "./announcement.service";
import type { AnnouncementRepositoryPort, AnnouncementItem } from "../domain/announcement.ports";
import type { FeishuNotifyPort } from "../domain/feishu-notify.ports";
import type { AnnouncementUserDirectoryPort } from "../domain/user-directory.ports";
import type { NotificationRepositoryPort } from "../../notification/index";

const MISSING_ANNOUNCEMENT_ID = 99;

const baseAnnouncement: AnnouncementItem = {
  id: 1,
  title: "春节放假通知",
  content: "# 春节放假通知\n\n放假安排",
  excerpt: "放假安排",
  status: "draft",
  publishedAt: null,
  createdBy: 9,
  createdByName: "管理员",
  createdByAvatarUrl: "https://example.com/avatar.png",
  createdAt: new Date("2026-12-01T00:00:00Z"),
  updatedAt: new Date("2026-12-01T00:00:00Z"),
};

function createService(overrides?: {
  repo?: Partial<AnnouncementRepositoryPort>;
  notification?: Partial<NotificationRepositoryPort>;
  feishu?: Partial<FeishuNotifyPort>;
  directory?: Partial<AnnouncementUserDirectoryPort>;
}) {
  const repo = {
    findById: vi.fn(async () => ({ ...baseAnnouncement })),
    list: vi.fn(),
    listPublished: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    publish: vi.fn(async () => undefined),
    unpublish: vi.fn(async () => undefined),
    delete: vi.fn(async () => undefined),
    ...overrides?.repo,
  } as AnnouncementRepositoryPort;
  const notification = {
    createMany: vi.fn(async (inputs: unknown[]) => inputs.length),
    create: vi.fn(),
    listByUser: vi.fn(),
    countUnread: vi.fn(),
    findById: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  } as unknown as NotificationRepositoryPort;
  const feishu = {
    broadcast: vi.fn(async () => ({ sent: 2, failed: 0 })),
    ...overrides?.feishu,
  } as FeishuNotifyPort;
  const directory = {
    listActive: vi.fn(async () => [
      { id: 1, unionId: "on_1" },
      { id: 2, unionId: "on_2" },
    ]),
    ...overrides?.directory,
  } as AnnouncementUserDirectoryPort;
  const service = new AnnouncementService(repo, notification, feishu, directory);
  return { service, repo, notification, feishu, directory };
}

describe("AnnouncementService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("publish writes in-app notifications for all active users and broadcasts feishu", async () => {
    const { service, repo, notification, feishu } = createService({
      repo: {
        findById: vi
          .fn()
          .mockResolvedValueOnce({ ...baseAnnouncement })
          .mockResolvedValueOnce({ ...baseAnnouncement, status: "published", publishedAt: new Date() }),
      },
    });

    const result = await service.publish(1);

    expect(repo.publish).toHaveBeenCalledWith(1);
    expect(notification.createMany).toHaveBeenCalledTimes(1);
    expect(feishu.broadcast).toHaveBeenCalledWith(["on_1", "on_2"], "春节放假通知", "放假安排");
    expect(result.inAppCount).toBe(2);
    expect(result.feishuSent).toBe(2);
    expect(result.feishuFailed).toBe(0);
    expect(result.announcement.status).toBe("published");
  });

  it("publish keeps in-app result when feishu fails", async () => {
    const { service, notification } = createService({
      repo: {
        findById: vi
          .fn()
          .mockResolvedValueOnce({ ...baseAnnouncement })
          .mockResolvedValueOnce({ ...baseAnnouncement, status: "published", publishedAt: new Date() }),
      },
      feishu: {
        broadcast: vi.fn(async () => ({ sent: 0, failed: 2 })),
      },
    });

    const result = await service.publish(1);

    expect(notification.createMany).toHaveBeenCalledTimes(1);
    expect(result.inAppCount).toBe(2);
    expect(result.feishuFailed).toBe(2);
  });

  it("publish is idempotent for already published announcements", async () => {
    const { service, notification, feishu } = createService({
      repo: {
        findById: vi.fn(async () => ({ ...baseAnnouncement, status: "published" as const })),
      },
    });

    const result = await service.publish(1);

    expect(notification.createMany).not.toHaveBeenCalled();
    expect(feishu.broadcast).not.toHaveBeenCalled();
    expect(result.inAppCount).toBe(0);
  });

  it("findById throws NotFoundException when missing", async () => {
    const { service } = createService({
      repo: { findById: vi.fn(async () => null) },
    });
    await expect(service.findById(MISSING_ANNOUNCEMENT_ID)).rejects.toThrow(
      `announcement ${MISSING_ANNOUNCEMENT_ID} not found`
    );
  });
});
