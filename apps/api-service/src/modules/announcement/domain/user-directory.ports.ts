export interface AnnouncementUserRef {
  id: number;
  openId: string;
}

export interface AnnouncementUserDirectoryPort {
  listActive(): Promise<AnnouncementUserRef[]>;
}

export const ANNOUNCEMENT_USER_DIRECTORY = Symbol("ANNOUNCEMENT_USER_DIRECTORY");
