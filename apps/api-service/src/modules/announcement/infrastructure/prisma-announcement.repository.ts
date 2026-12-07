import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import type { PrismaClient } from "@owl/database";
import type {
  AnnouncementCreateInput,
  AnnouncementItem,
  AnnouncementListQuery,
  AnnouncementRepositoryPort,
  AnnouncementStatus,
  AnnouncementUpdateInput,
} from "../domain/announcement.ports";

const EXCERPT_MAX_LENGTH = 120;
const TITLE_MAX_LENGTH = 80;

/** 从 Markdown 提取一级标题作为通知标题；无 H1 时回退到首个非空行 */
export function extractTitleFromMarkdown(content: string): string {
  for (const line of content.split("\n")) {
    const h1 = line.match(/^#\s+(.+)$/);
    if (h1?.[1]) return h1[1].trim().slice(0, TITLE_MAX_LENGTH);
  }
  for (const line of content.split("\n")) {
    const plain = line.replace(/^#+\s*/, "").trim();
    if (plain) return plain.slice(0, TITLE_MAX_LENGTH);
  }
  return "行政公告";
}

export function extractExcerpt(content: string): string {
  const lines: string[] = [];
  for (const line of content.split("\n")) {
    const plain = line
      .replace(/^#+\s*/, "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .trim();
    if (!plain) continue;
    lines.push(plain);
    if (lines.join(" ").length >= EXCERPT_MAX_LENGTH) break;
  }
  return lines.join(" ").slice(0, EXCERPT_MAX_LENGTH);
}

interface RawAnnouncement {
  id: number;
  title: string;
  content: string;
  excerpt: string | null;
  status: string;
  publishedAt: Date | null;
  createdBy: number;
  createdAt: Date;
  updatedAt: Date;
  creator: { name: string; avatar240: string | null } | null;
}

const INCLUDE_CREATOR = { creator: { select: { name: true, avatar240: true } } } as const;

@Injectable()
export class PrismaAnnouncementRepository implements AnnouncementRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  private toItem(raw: RawAnnouncement): AnnouncementItem {
    return {
      id: raw.id,
      title: raw.title,
      content: raw.content,
      excerpt: raw.excerpt,
      status: raw.status === "published" ? "published" : "draft",
      publishedAt: raw.publishedAt,
      createdBy: raw.createdBy,
      createdByName: raw.creator?.name ?? null,
      createdByAvatarUrl: raw.creator?.avatar240 ?? null,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    };
  }

  async findById(id: number): Promise<AnnouncementItem | null> {
    const row = await this.prisma.announcement.findUnique({
      where: { id, deletedAt: null },
      include: INCLUDE_CREATOR,
    });
    return row ? this.toItem(row) : null;
  }

  async list(query: AnnouncementListQuery): Promise<{ items: AnnouncementItem[]; total: number }> {
    const where: Record<string, unknown> = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: "insensitive" } },
        { excerpt: { contains: query.q, mode: "insensitive" } },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.announcement.findMany({
        where,
        include: INCLUDE_CREATOR,
        orderBy: [{ updatedAt: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.announcement.count({ where }),
    ]);
    return { items: rows.map((row) => this.toItem(row)), total };
  }

  async listPublished(query: {
    page: number;
    pageSize: number;
    q?: string;
  }): Promise<{ items: AnnouncementItem[]; total: number }> {
    const where: Record<string, unknown> = { deletedAt: null, status: "published" };
    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: "insensitive" } },
        { excerpt: { contains: query.q, mode: "insensitive" } },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.announcement.findMany({
        where,
        include: INCLUDE_CREATOR,
        orderBy: { publishedAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.announcement.count({ where }),
    ]);
    return { items: rows.map((row) => this.toItem(row)), total };
  }

  async create(createdBy: number, input: AnnouncementCreateInput): Promise<AnnouncementItem> {
    const title = input.title.trim() || extractTitleFromMarkdown(input.content);
    const excerpt = input.excerpt ?? extractExcerpt(input.content);
    const row = await this.prisma.announcement.create({
      data: {
        createdBy,
        title,
        content: input.content,
        excerpt,
        status: "draft",
      },
      include: INCLUDE_CREATOR,
    });
    return this.toItem(row);
  }

  async update(id: number, input: AnnouncementUpdateInput): Promise<void> {
    const data: Record<string, unknown> = {};
    if (input.content !== undefined) {
      data.content = input.content;
      data.title = input.title?.trim() || extractTitleFromMarkdown(input.content);
      data.excerpt = input.excerpt ?? extractExcerpt(input.content);
    } else if (input.title !== undefined) {
      data.title = input.title;
    }
    await this.prisma.announcement.update({ where: { id }, data });
  }

  async publish(id: number): Promise<void> {
    await this.prisma.announcement.update({
      where: { id },
      data: { status: "published", publishedAt: new Date() },
    });
  }

  async unpublish(id: number): Promise<void> {
    await this.prisma.announcement.update({
      where: { id },
      data: { status: "draft", publishedAt: null },
    });
  }

  async delete(id: number): Promise<void> {
    await this.prisma.announcement.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}

export type { AnnouncementStatus };
