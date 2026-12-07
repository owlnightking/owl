import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from "@nestjs/swagger";
import { IsNotEmpty, IsOptional, IsString } from "class-validator";
import { Type } from "class-transformer";
import { Inject } from "@nestjs/common";
import { SUPER_PERMISSION_CODE } from "@owl/permission";
import { ANNOUNCEMENT_SERVICE, type AnnouncementItem } from "../domain/announcement.ports";
import { AnnouncementService, type PublishResult } from "../application/announcement.service";
import { ok, page } from "../../../common/response/api-response";
import {
  CurrentUser,
  JwtAuthGuard,
  PermissionGuard,
  RequirePermission,
  USER_REPOSITORY_PORT,
  type AuthPrincipal,
  type UserRepository,
} from "../../auth/index";
import { AnnouncementPageVo, AnnouncementVo, PublishAnnouncementVo } from "./announcement.vo";

const DEFAULT_PAGE_SIZE = 20;
const PUBLISHED_PAGE_SIZE = 10;

class CreateAnnouncementDto {
  @ApiProperty({ description: "通知标题（一级标题）", example: "春节放假通知" })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiProperty({ description: "公告正文（Markdown，一级标题与 title 一致）", example: "# 春节放假通知\n\n…" })
  @IsString()
  @IsNotEmpty()
  content!: string;
}

class UpdateAnnouncementDto {
  @ApiPropertyOptional({ description: "通知标题", example: "春节放假通知" })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({ description: "公告正文（Markdown）", example: "# 春节放假通知\n\n…" })
  @IsString()
  @IsNotEmpty()
  content!: string;
}

class AnnouncementQueryDto {
  @ApiPropertyOptional({ description: "页码", example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  page?: number;

  @ApiPropertyOptional({ description: "每页条数", example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  pageSize?: number;

  @ApiPropertyOptional({ description: "标题关键字", example: "放假" })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ description: "状态", example: "draft", enum: ["draft", "published"] })
  @IsOptional()
  @IsString()
  status?: "draft" | "published";
}

@ApiTags("行政公告")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("announcements")
export class AnnouncementController {
  constructor(
    @Inject(ANNOUNCEMENT_SERVICE) private readonly service: AnnouncementService,
    @Inject(USER_REPOSITORY_PORT) private readonly users: UserRepository
  ) {}

  @Get()
  @RequirePermission("talent:announcement:read")
  @ApiOperation({ summary: "公告分页列表（管理）" })
  @ApiOkResponse({ description: "公告分页列表", type: AnnouncementPageVo })
  async list(@Query() query: AnnouncementQueryDto) {
    const pageNum = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const result = await this.service.list({
      page: pageNum,
      pageSize,
      q: query.q,
      status: query.status,
    });
    return page(result.items.map(toResponse), pageNum, pageSize, result.total);
  }

  /** 门户首页「企业通知」等已登录用户可读的已发布公告 */
  @Get("published")
  @ApiOperation({ summary: "已发布公告列表（全员可读）" })
  @ApiOkResponse({ description: "已发布公告分页列表", type: AnnouncementPageVo })
  async listPublished(@Query() query: AnnouncementQueryDto) {
    const pageNum = query.page ?? 1;
    const pageSize = query.pageSize ?? PUBLISHED_PAGE_SIZE;
    const result = await this.service.listPublished({ page: pageNum, pageSize, q: query.q });
    return page(result.items.map(toResponse), pageNum, pageSize, result.total);
  }

  @Get(":id")
  @ApiOperation({ summary: "公告详情（已发布全员可读；草稿需管理权限）" })
  @ApiParam({ name: "id", description: "主键 id", example: 1 })
  @ApiOkResponse({ description: "公告详情", type: AnnouncementVo })
  async findById(@Param("id", ParseIntPipe) id: number, @CurrentUser() user: AuthPrincipal) {
    const item = await this.service.findById(id);
    const isDraft = item.status === "draft";
    if (isDraft) {
      const codes = await this.users.findPermissionCodes(Number(user.userId));
      const allowed = codes.includes(SUPER_PERMISSION_CODE) || codes.includes("talent:announcement:read");
      if (!allowed) {
        throw new ForbiddenException("draft announcement not accessible");
      }
    }
    return ok(toResponse(item));
  }

  @Post()
  @RequirePermission("talent:announcement:create")
  @ApiOperation({ summary: "新建公告（草稿）" })
  @ApiCreatedResponse({ description: "创建成功", type: AnnouncementVo })
  async create(@Body() dto: CreateAnnouncementDto, @CurrentUser() user: AuthPrincipal) {
    const item = await this.service.create(Number(user.userId), {
      title: dto.title,
      content: dto.content,
    });
    return ok(toResponse(item));
  }

  @Put(":id")
  @RequirePermission("talent:announcement:update")
  @ApiOperation({ summary: "编辑公告" })
  @ApiParam({ name: "id", description: "主键 id", example: 1 })
  @ApiOkResponse({ description: "更新成功", type: AnnouncementVo })
  async update(@Param("id", ParseIntPipe) id: number, @Body() dto: UpdateAnnouncementDto) {
    const item = await this.service.update(id, { title: dto.title, content: dto.content });
    return ok(toResponse(item));
  }

  @Post(":id/publish")
  @RequirePermission("talent:announcement:publish")
  @ApiOperation({ summary: "发布公告：站内全员通知 + 飞书逐人私聊" })
  @ApiParam({ name: "id", description: "主键 id", example: 1 })
  @ApiOkResponse({ description: "发布结果", type: PublishAnnouncementVo })
  async publish(@Param("id", ParseIntPipe) id: number) {
    const result = await this.service.publish(id);
    return ok(toPublishResponse(result));
  }

  @Post(":id/unpublish")
  @RequirePermission("talent:announcement:update")
  @ApiOperation({ summary: "撤回公告（回到草稿）" })
  @ApiParam({ name: "id", description: "主键 id", example: 1 })
  @ApiOkResponse({ description: "撤回成功", type: AnnouncementVo })
  async unpublish(@Param("id", ParseIntPipe) id: number) {
    const item = await this.service.unpublish(id);
    return ok(toResponse(item));
  }

  @Delete(":id")
  @RequirePermission("talent:announcement:delete")
  @ApiOperation({ summary: "删除公告（软删除）" })
  @ApiParam({ name: "id", description: "主键 id", example: 1 })
  @ApiOkResponse({ description: "删除成功" })
  async remove(@Param("id", ParseIntPipe) id: number) {
    await this.service.delete(id);
    return ok(undefined);
  }
}

function toResponse(item: AnnouncementItem) {
  return {
    id: item.id,
    title: item.title,
    content: item.content,
    excerpt: item.excerpt,
    status: item.status,
    publishedAt: item.publishedAt?.toISOString() ?? null,
    createdBy: item.createdBy,
    createdByName: item.createdByName,
    createdByAvatarUrl: item.createdByAvatarUrl,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

function toPublishResponse(result: PublishResult) {
  return {
    announcement: toResponse(result.announcement),
    inAppCount: result.inAppCount,
    feishuSent: result.feishuSent,
    feishuFailed: result.feishuFailed,
  };
}
