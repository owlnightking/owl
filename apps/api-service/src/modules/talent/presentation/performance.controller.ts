import { Body, Controller, Get, Inject, Post, Query, UseGuards } from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsDateString, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import {
  PERFORMANCE_GRADE_KEYS,
  PERFORMANCE_QUARTERS,
  REWARD_PUNISHMENT_TYPE_KEYS,
  type PerformanceGrade,
  type RewardPunishmentType,
} from "@owl/shared";
import { PERFORMANCE_SERVICE, REWARD_PUNISHMENT_SERVICE } from "../domain/performance.ports";
import { PerformanceService } from "../application/performance.service";
import { RewardPunishmentService } from "../application/reward-punishment.service";
import { ok, page } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission, CurrentUser, type AuthPrincipal } from "../../auth/index";
import {
  GenerateRatingsResultVo,
  PerformanceRatingPageVo,
  PerformanceRatingVo,
  RewardPunishmentPageVo,
  RewardPunishmentVo,
} from "./performance.vo";

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;
const COMMENT_MAX_LENGTH = 500;
const REASON_MAX_LENGTH = 200;
const APPROVAL_NO_MAX_LENGTH = 64;
const AMOUNT_MAX = 1_000_000;

class ListRatingsQueryDto {
  @ApiProperty({ description: "年", example: 2026 })
  @Type(() => Number)
  @IsInt()
  @Min(YEAR_MIN)
  @Max(YEAR_MAX)
  year!: number;

  @ApiProperty({ description: "季度", enum: PERFORMANCE_QUARTERS, example: 4 })
  @Type(() => Number)
  @IsInt()
  @IsIn(PERFORMANCE_QUARTERS)
  quarter!: number;

  @ApiPropertyOptional({ description: "姓名 / 工号关键字", example: "Michael" })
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

class CreateRatingDto {
  @ApiProperty({ description: "员工 user id", example: 404 })
  @Type(() => Number)
  @IsInt()
  userId!: number;

  @ApiProperty({ description: "年", example: 2026 })
  @Type(() => Number)
  @IsInt()
  year!: number;

  @ApiProperty({ description: "季度", enum: PERFORMANCE_QUARTERS, example: 4 })
  @Type(() => Number)
  @IsInt()
  quarter!: number;

  @ApiProperty({ description: "绩效档", enum: PERFORMANCE_GRADE_KEYS, example: "B+" })
  @IsIn(PERFORMANCE_GRADE_KEYS)
  grade!: PerformanceGrade;

  @ApiPropertyOptional({ description: "评语" })
  @IsOptional()
  @IsString()
  @MaxLength(COMMENT_MAX_LENGTH)
  comment?: string | null;
}

class GenerateRatingsDto {
  @ApiProperty({ description: "年", example: 2026 })
  @Type(() => Number)
  @IsInt()
  @Min(YEAR_MIN)
  @Max(YEAR_MAX)
  year!: number;

  @ApiProperty({ description: "季度", enum: PERFORMANCE_QUARTERS, example: 4 })
  @Type(() => Number)
  @IsInt()
  quarter!: number;
}

class ListRewardsQueryDto {
  @ApiPropertyOptional({ description: "类型", enum: REWARD_PUNISHMENT_TYPE_KEYS, example: "reward" })
  @IsOptional()
  @IsIn(REWARD_PUNISHMENT_TYPE_KEYS)
  type?: RewardPunishmentType;

  @ApiPropertyOptional({ description: "年（按发生日期过滤）", example: 2026 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  year?: number;

  @ApiPropertyOptional({ description: "员工姓名 / 事由关键字", example: "优秀" })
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

class CreateRewardDto {
  @ApiProperty({ description: "员工 user id", example: 404 })
  @Type(() => Number)
  @IsInt()
  userId!: number;

  @ApiProperty({ description: "类型", enum: REWARD_PUNISHMENT_TYPE_KEYS, example: "reward" })
  @IsIn(REWARD_PUNISHMENT_TYPE_KEYS)
  type!: RewardPunishmentType;

  @ApiProperty({ description: "金额（元）", example: 500 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(AMOUNT_MAX)
  amount!: number;

  @ApiProperty({ description: "事由", example: "季度优秀员工" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(REASON_MAX_LENGTH)
  reason!: string;

  @ApiPropertyOptional({ description: "飞书审批单号" })
  @IsOptional()
  @IsString()
  @MaxLength(APPROVAL_NO_MAX_LENGTH)
  approvalNo?: string | null;

  @ApiProperty({ description: "发生日期（YYYY-MM-DD）", example: "2026-12-01" })
  @IsDateString()
  occurredAt!: string;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(COMMENT_MAX_LENGTH)
  remark?: string | null;
}

@ApiTags("人才中心")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("talent")
export class PerformanceController {
  constructor(
    @Inject(PERFORMANCE_SERVICE) private readonly performance: PerformanceService,
    @Inject(REWARD_PUNISHMENT_SERVICE) private readonly rewards: RewardPunishmentService
  ) {}

  @Get("performance-ratings")
  @RequirePermission("talent:performance:read")
  @ApiOperation({ summary: "季度绩效列表（同人同季度取最新生效档）" })
  @ApiOkResponse({ description: "绩效列表", type: PerformanceRatingPageVo })
  async listRatings(@Query() query: ListRatingsQueryDto) {
    const { items, total } = await this.performance.list(query);
    return page(items, query.page, query.pageSize, total);
  }

  @Post("performance-ratings")
  @RequirePermission("talent:performance:write")
  @ApiOperation({ summary: "录入 / 改档（新增一条记录，历史不回收）" })
  @ApiCreatedResponse({ description: "录入成功", type: PerformanceRatingVo })
  async createRating(@Body() dto: CreateRatingDto, @CurrentUser() user: AuthPrincipal) {
    return ok(await this.performance.create({ ...dto, operatorId: user.userId }));
  }

  @Post("performance-ratings/generate")
  @RequirePermission("talent:performance:write")
  @ApiOperation({ summary: "给该季度未录入的在职人员补默认档（B），可重复执行" })
  @ApiCreatedResponse({ description: "补录结果", type: GenerateRatingsResultVo })
  async generateRatings(@Body() dto: GenerateRatingsDto) {
    return ok(await this.performance.generateDefaults(dto.year, dto.quarter));
  }

  @Get("rewards-punishments")
  @RequirePermission("talent:performance:read")
  @ApiOperation({ summary: "奖惩记录分页列表" })
  @ApiOkResponse({ description: "奖惩记录列表", type: RewardPunishmentPageVo })
  async listRewards(@Query() query: ListRewardsQueryDto) {
    const { items, total } = await this.rewards.list(query);
    return page(items, query.page, query.pageSize, total);
  }

  @Post("rewards-punishments")
  @RequirePermission("talent:performance:write")
  @ApiOperation({ summary: "登记奖惩（金额 / 事由 / 审批单号）" })
  @ApiCreatedResponse({ description: "登记成功", type: RewardPunishmentVo })
  async createReward(@Body() dto: CreateRewardDto, @CurrentUser() user: AuthPrincipal) {
    return ok(await this.rewards.create({ ...dto, operatorId: user.userId }));
  }
}
