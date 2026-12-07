export type AnnouncementStatus = "draft" | "published";

export interface AnnouncementItem {
  id: number;
  title: string;
  content: string;
  excerpt: string | null;
  status: AnnouncementStatus;
  publishedAt: Date | null;
  createdBy: number;
  createdByName: string | null;
  /** 创建人飞书头像（取用户头像的列表尺寸档位，供列表小尺寸头像展示） */
  createdByAvatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AnnouncementCreateInput {
  title: string;
  content: string;
  excerpt?: string | null;
}

export interface AnnouncementUpdateInput {
  title?: string;
  content?: string;
  excerpt?: string | null;
}

export interface AnnouncementListQuery {
  page: number;
  pageSize: number;
  q?: string;
  status?: AnnouncementStatus;
}

export interface AnnouncementRepositoryPort {
  findById(id: number): Promise<AnnouncementItem | null>;
  list(query: AnnouncementListQuery): Promise<{ items: AnnouncementItem[]; total: number }>;
  listPublished(query: { page: number; pageSize: number; q?: string }): Promise<{
    items: AnnouncementItem[];
    total: number;
  }>;
  create(createdBy: number, input: AnnouncementCreateInput): Promise<AnnouncementItem>;
  update(id: number, input: AnnouncementUpdateInput): Promise<void>;
  publish(id: number): Promise<void>;
  unpublish(id: number): Promise<void>;
  delete(id: number): Promise<void>;
}

export const ANNOUNCEMENT_REPOSITORY = Symbol("ANNOUNCEMENT_REPOSITORY");
export const ANNOUNCEMENT_SERVICE = Symbol("ANNOUNCEMENT_SERVICE");
