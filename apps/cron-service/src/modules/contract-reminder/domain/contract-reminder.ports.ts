/** 合同即将到期（或已过期未续签）的员工 */
export interface ExpiringContractUser {
  userId: number;
  name: string;
  contractEndAt: Date;
}

/** 待创建的站内通知草稿 */
export interface NotificationDraft {
  userId: number;
  title: string;
  content: string;
  type: string;
  channel: string;
}

export interface ContractReminderRepositoryPort {
  /** 合同到期日落在 [now - withinDays, now + withinDays] 窗口内的在职员工 */
  findExpiringUsers(withinDays: number, now: Date): Promise<ExpiringContractUser[]>;
  /** 系统管理员组成员（提醒接收人） */
  findAdminUserIds(): Promise<number[]>;
  /** 已存在同内容合同提醒的（userId, content）集合，用于幂等去重 */
  findExistingReminderKeys(drafts: NotificationDraft[]): Promise<Set<string>>;
  createNotifications(drafts: NotificationDraft[]): Promise<number>;
}

export const CONTRACT_REMINDER_REPOSITORY = Symbol("CONTRACT_REMINDER_REPOSITORY");
export const CONTRACT_REMINDER_SERVICE = Symbol("CONTRACT_REMINDER_SERVICE");
