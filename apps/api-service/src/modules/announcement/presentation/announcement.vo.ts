import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { PageMetaVo } from "../../../common/response/page.vo";

export class AnnouncementVo {
  @ApiProperty({ description: "公告 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "通知标题（一级标题）", example: "春节放假通知" })
  title!: string;

  @ApiProperty({ description: "公告正文（Markdown）", example: "# 春节放假通知\n\n放假安排…" })
  content!: string;

  @ApiProperty({ description: "摘要", nullable: true, example: "放假安排…" })
  excerpt!: string | null;

  @ApiProperty({ description: "状态", example: "published", enum: ["draft", "published"] })
  status!: string;

  @ApiProperty({ description: "发布时间", nullable: true, example: "2026-12-01T10:00:00.000Z" })
  publishedAt!: string | null;

  @ApiProperty({ description: "创建人 id", example: 1 })
  createdBy!: number;

  @ApiProperty({ description: "创建人姓名", nullable: true, example: "张三" })
  createdByName!: string | null;

  @ApiProperty({ description: "创建人飞书头像", nullable: true, example: "https://example.com/avatar.png" })
  createdByAvatarUrl!: string | null;

  @ApiProperty({ description: "创建时间", example: "2026-12-01T10:00:00.000Z" })
  createdAt!: string;

  @ApiProperty({ description: "更新时间", example: "2026-12-01T10:00:00.000Z" })
  updatedAt!: string;
}

export class AnnouncementPageVo extends PageMetaVo {
  @ApiProperty({ description: "公告列表", type: [AnnouncementVo] })
  list!: AnnouncementVo[];
}

export class PublishAnnouncementVo {
  @ApiProperty({ description: "公告", type: AnnouncementVo })
  announcement!: AnnouncementVo;

  @ApiProperty({ description: "站内通知写入条数", example: 42 })
  inAppCount!: number;

  @ApiProperty({ description: "飞书发送成功数", example: 40 })
  feishuSent!: number;

  @ApiProperty({ description: "飞书发送失败数", example: 2 })
  feishuFailed!: number;
}

export class AnnouncementListQueryVo {
  @ApiPropertyOptional({ description: "页码", example: 1, default: 1 })
  page?: number;

  @ApiPropertyOptional({ description: "每页条数", example: 20, default: 20 })
  pageSize?: number;

  @ApiPropertyOptional({ description: "标题关键字", example: "放假" })
  q?: string;

  @ApiPropertyOptional({ description: "状态过滤", example: "draft", enum: ["draft", "published"] })
  status?: "draft" | "published";
}
