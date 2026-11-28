import { Body, Controller, Get, Inject, Param, ParseIntPipe, Post, Put, Query, UseGuards } from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUrl, Max, MaxLength, Min } from "class-validator";
import type { PromotionStatus } from "@owl/shared";
import { PROMOTION_SERVICE, type PromotionItem } from "../domain/promotion.ports";
import { PromotionService } from "../application/promotion.service";
import { ok, page } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission, CurrentUser, type AuthPrincipal } from "../../auth/index";
import { PromotionPageVo, PromotionVo } from "./talent.vo";

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const DEFENSE_URL_MAX_LENGTH = 1000;
const DEFENSE_COMMENT_MAX_LENGTH = 2000;

class CreatePromotionDto {
  @ApiProperty({ description: "申请线路", enum: ["G", "M"], example: "G" })
  @IsIn(["G", "M"])
  track!: "G" | "M";

  @ApiProperty({ description: "目标职级", example: "G3" })
  @IsString()
  @IsNotEmpty()
  targetGrade!: string;
}

class DefenseDto {
  @ApiProperty({ description: "答辩结论", enum: ["succeeded", "failed"], example: "succeeded" })
  @IsIn(["succeeded", "failed"])
  result!: "succeeded" | "failed";

  @ApiProperty({ description: "答辩材料飞书链接", example: "https://xxx.feishu.cn/docx/abc" })
  @IsUrl({ require_tld: false })
  @MaxLength(DEFENSE_URL_MAX_LENGTH)
  defenseMaterialUrl!: string;

  @ApiProperty({ description: "答辩老师 id", example: 3 })
  @Type(() => Number)
  @IsInt()
  defenseTeacherId!: number;

  @ApiProperty({ description: "答辩评语", example: "方案阐述清晰，建议加强落地节奏" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(DEFENSE_COMMENT_MAX_LENGTH)
  defenseComment!: string;
}

class ListPromotionsQueryDto {
  @ApiPropertyOptional({
    description: "状态筛选",
    enum: ["applied", "defending", "succeeded", "failed"],
    example: "applied",
  })
  @IsOptional()
  @IsIn(["applied", "defending", "succeeded", "failed"])
  status?: PromotionStatus;

  @ApiPropertyOptional({ description: "申请人姓名关键字", example: "张三" })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: "页码", example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = DEFAULT_PAGE;

  @ApiPropertyOptional({ description: "每页条数", example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = DEFAULT_PAGE_SIZE;
}

@ApiTags("人员晋升")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("talent/promotions")
export class PromotionController {
  constructor(@Inject(PROMOTION_SERVICE) private readonly service: PromotionService) {}

  @Post()
  @ApiOperation({ summary: "发起晋升申请（移动端经验达标后调用）" })
  @ApiCreatedResponse({ description: "创建成功", type: PromotionVo })
  async create(@Body() dto: CreatePromotionDto, @CurrentUser() user: AuthPrincipal) {
    return ok(this.toResponse(await this.service.create(user.userId, dto)));
  }

  @Get()
  @RequirePermission("talent:promotion:read")
  @ApiOperation({ summary: "晋升申请分页列表" })
  @ApiOkResponse({ description: "晋升申请分页列表", type: PromotionPageVo })
  async list(@Query() query: ListPromotionsQueryDto) {
    const { items, total } = await this.service.list(query);
    return page(items.map(this.toResponse), query.page, query.pageSize, total);
  }

  @Get(":id")
  @RequirePermission("talent:promotion:read")
  @ApiOperation({ summary: "晋升申请详情" })
  @ApiParam({ name: "id", description: "申请 id", example: 12 })
  @ApiOkResponse({ description: "晋升申请详情", type: PromotionVo })
  async findById(@Param("id", ParseIntPipe) id: number) {
    return ok(this.toResponse(await this.service.findById(id)));
  }

  @Put(":id/approve")
  @RequirePermission("talent:promotion:approve")
  @ApiOperation({ summary: "HR 同意申请，状态流转为答辩中" })
  @ApiParam({ name: "id", description: "申请 id", example: 12 })
  @ApiOkResponse({ description: "操作成功" })
  async approve(@Param("id", ParseIntPipe) id: number, @CurrentUser() user: AuthPrincipal) {
    await this.service.approve(id, user.userId);
    return ok(undefined);
  }

  @Put(":id/defense")
  @RequirePermission("talent:promotion:approve")
  @ApiOperation({ summary: "HR 填写答辩结果，状态流转为晋升成功/失败" })
  @ApiParam({ name: "id", description: "申请 id", example: 12 })
  @ApiOkResponse({ description: "操作成功" })
  async defense(@Param("id", ParseIntPipe) id: number, @Body() dto: DefenseDto, @CurrentUser() user: AuthPrincipal) {
    await this.service.defense(id, user.userId, dto);
    return ok(undefined);
  }

  private toResponse(item: PromotionItem) {
    return {
      ...item,
      status: item.status as string,
      defendedAt: item.defendedAt?.toISOString() ?? null,
      approvedAt: item.approvedAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
    };
  }
}
