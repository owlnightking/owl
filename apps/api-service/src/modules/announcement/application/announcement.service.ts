import { Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import {
  ANNOUNCEMENT_REPOSITORY,
  type AnnouncementCreateInput,
  type AnnouncementItem,
  type AnnouncementListQuery,
  type AnnouncementRepositoryPort,
  type AnnouncementUpdateInput,
} from "../domain/announcement.ports";
import { FEISHU_NOTIFY, type FeishuNotifyPort } from "../domain/feishu-notify.ports";
import { ANNOUNCEMENT_USER_DIRECTORY, type AnnouncementUserDirectoryPort } from "../domain/user-directory.ports";
import { NOTIFICATION_SERVICE, type NotificationRepositoryPort } from "../../notification/index";

export interface PublishResult {
  announcement: AnnouncementItem;
  inAppCount: number;
  feishuSent: number;
  feishuFailed: number;
}

@Injectable()
export class AnnouncementService {
  private readonly logger = new Logger(AnnouncementService.name);

  constructor(
    @Inject(ANNOUNCEMENT_REPOSITORY) private readonly repo: AnnouncementRepositoryPort,
    @Inject(NOTIFICATION_SERVICE) private readonly notificationRepo: NotificationRepositoryPort,
    @Inject(FEISHU_NOTIFY) private readonly feishuNotify: FeishuNotifyPort,
    @Inject(ANNOUNCEMENT_USER_DIRECTORY) private readonly userDirectory: AnnouncementUserDirectoryPort
  ) {}

  async list(query: AnnouncementListQuery): Promise<{ items: AnnouncementItem[]; total: number }> {
    return this.repo.list(query);
  }

  async listPublished(query: {
    page: number;
    pageSize: number;
    q?: string;
  }): Promise<{ items: AnnouncementItem[]; total: number }> {
    return this.repo.listPublished(query);
  }

  async findById(id: number): Promise<AnnouncementItem> {
    const item = await this.repo.findById(id);
    if (!item) throw new NotFoundException(`announcement ${id} not found`);
    return item;
  }

  async create(createdBy: number, input: AnnouncementCreateInput): Promise<AnnouncementItem> {
    return this.repo.create(createdBy, input);
  }

  async update(id: number, input: AnnouncementUpdateInput): Promise<AnnouncementItem> {
    await this.findById(id);
    await this.repo.update(id, input);
    return this.findById(id);
  }

  async delete(id: number): Promise<void> {
    await this.findById(id);
    await this.repo.delete(id);
  }

  /** 发布：站内全员通知 + 飞书逐人私聊；飞书失败不影响站内结果 */
  async publish(id: number): Promise<PublishResult> {
    const announcement = await this.findById(id);
    if (announcement.status === "published") {
      return { announcement, inAppCount: 0, feishuSent: 0, feishuFailed: 0 };
    }

    const targets = await this.userDirectory.listActive();
    // 先写站内信再改状态：避免状态已发布但 createMany 失败导致移动端无消息
    const inAppCount = await this.notificationRepo.createMany(
      targets.map((user) => ({
        userId: user.id,
        title: announcement.title,
        content: announcement.excerpt ?? announcement.title,
        type: "announcement",
        channel: "in-app",
        announcementId: announcement.id,
      }))
    );
    await this.repo.publish(id);
    const published = await this.findById(id);

    let feishuSent = 0;
    let feishuFailed = 0;
    try {
      const result = await this.feishuNotify.broadcast(
        targets.map((user) => user.unionId),
        published.title,
        published.excerpt ?? published.title
      );
      feishuSent = result.sent;
      feishuFailed = result.failed;
    } catch (error) {
      this.logger.error(`feishu broadcast unexpected error: ${error instanceof Error ? error.message : String(error)}`);
      feishuFailed = targets.length;
    }

    return { announcement: published, inAppCount, feishuSent, feishuFailed };
  }

  async unpublish(id: number): Promise<AnnouncementItem> {
    await this.findById(id);
    await this.repo.unpublish(id);
    return this.findById(id);
  }
}
