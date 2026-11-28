export interface AnnouncementUserRef {
  id: number;
  /** 飞书 union_id：同一开发者应用下一致，通知应用可直接用 */
  unionId: string;
}

export interface AnnouncementUserDirectoryPort {
  listActive(): Promise<AnnouncementUserRef[]>;
}

export const ANNOUNCEMENT_USER_DIRECTORY = Symbol("ANNOUNCEMENT_USER_DIRECTORY");
