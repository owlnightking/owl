import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  CONTRACT_REMINDER_REPOSITORY,
  type ContractReminderRepositoryPort,
  type NotificationDraft,
} from "../domain/contract-reminder.ports";

/** 到期前后提醒窗口的天数：到期日落在该窗口内即提醒 */
const REMIND_WINDOW_DAYS = 30;
const REMINDER_TYPE = "contract_reminder";
const REMINDER_CHANNEL = "in-app";
const REMINDER_TITLE = "劳动合同续签提醒";

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface ContractReminderResult {
  /** 本次新建的通知条数 */
  notified: number;
  /** 因已存在同内容通知而跳过的条数 */
  skipped: number;
}

@Injectable()
export class ContractReminderService {
  private readonly logger = new Logger(ContractReminderService.name);

  constructor(@Inject(CONTRACT_REMINDER_REPOSITORY) private readonly repo: ContractReminderRepositoryPort) {}

  /**
   * 扫描到期合同并写站内提醒：本人一条 + 系统管理员组每人一条。
   * 幂等键为（接收人, 通知内容），内容含到期日，续签改期后会重新提醒。
   */
  async execute(now: Date = new Date()): Promise<ContractReminderResult> {
    const users = await this.repo.findExpiringUsers(REMIND_WINDOW_DAYS, now);
    if (users.length === 0) {
      this.logger.log("无到期合同，跳过提醒");
      return { notified: 0, skipped: 0 };
    }

    const adminIds = await this.repo.findAdminUserIds();
    const drafts: NotificationDraft[] = [];
    for (const user of users) {
      const endDate = formatDate(user.contractEndAt);
      drafts.push({
        userId: user.userId,
        title: REMINDER_TITLE,
        content: `您的劳动合同将于 ${endDate} 到期，请及时办理续签`,
        type: REMINDER_TYPE,
        channel: REMINDER_CHANNEL,
      });
      for (const adminId of adminIds) {
        drafts.push({
          userId: adminId,
          title: REMINDER_TITLE,
          content: `员工 ${user.name} 的劳动合同将于 ${endDate} 到期，请及时跟进续签`,
          type: REMINDER_TYPE,
          channel: REMINDER_CHANNEL,
        });
      }
    }

    const existing = await this.repo.findExistingReminderKeys(drafts);
    const pending = drafts.filter((draft) => !existing.has(`${draft.userId} ${draft.content}`));
    const notified = await this.repo.createNotifications(pending);
    const skipped = drafts.length - pending.length;
    this.logger.log(`合同到期提醒：新增 ${notified} 条，跳过 ${skipped} 条（到期员工 ${users.length} 人）`);
    return { notified, skipped };
  }
}
