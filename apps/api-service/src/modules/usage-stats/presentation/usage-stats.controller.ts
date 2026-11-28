import { Body, Controller, Get, Inject, Post, Query, Req, UseGuards } from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, Min } from "class-validator";
import { USAGE_STATS_SERVICE } from "../domain/usage-stats.ports";
import { MAX_PAGEVIEW_DURATION_MS, USAGE_DATE_PATTERN } from "../domain/usage-stats.constants";
import { UsageStatsService } from "../application/usage-stats.service";
import { ok } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, type AuthenticatedRequest } from "../../auth/index";
import { UsageEventRecordedVo, UsageOverviewVo } from "./usage-stats.vo";

const USAGE_EVENT_TYPE_VALUES = ["pageview", "action"] as const;

class RecordUsageEventDto {
  @ApiProperty({ description: "业务模块标识（owl-web / cron-web / admin-web）", example: "admin-web" })
  @IsString()
  @IsNotEmpty()
  app!: string;

  @ApiProperty({ description: "模块名", example: "系统管理" })
  @IsString()
  @IsNotEmpty()
  module!: string;

  @ApiProperty({ description: "页面名", example: "用户管理" })
  @IsString()
  @IsNotEmpty()
  page!: string;

  @ApiProperty({ description: "事件类型", enum: USAGE_EVENT_TYPE_VALUES, example: "pageview" })
  @IsIn(USAGE_EVENT_TYPE_VALUES)
  eventType!: string;

  @ApiPropertyOptional({ description: "操作名（action 事件必填）", example: "新增用户" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  action?: string;

  @ApiPropertyOptional({ description: "页面停留时长（毫秒，pageview 事件）", example: 45000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(MAX_PAGEVIEW_DURATION_MS)
  durationMs?: number;
}

class UsageOverviewQueryDto {
  @ApiPropertyOptional({ description: "业务模块筛选", example: "admin-web" })
  @IsOptional()
  @IsString()
  app?: string;

  @ApiPropertyOptional({ description: "模块筛选", example: "系统管理" })
  @IsOptional()
  @IsString()
  module?: string;

  @ApiPropertyOptional({ description: "页面筛选", example: "用户管理" })
  @IsOptional()
  @IsString()
  page?: string;

  @ApiPropertyOptional({ description: "起始日期（含，YYYY-MM-DD）", example: "2026-11-01" })
  @IsOptional()
  @Matches(USAGE_DATE_PATTERN, { message: "from 必须为 YYYY-MM-DD 格式" })
  from?: string;

  @ApiPropertyOptional({ description: "结束日期（含，YYYY-MM-DD）", example: "2026-11-20" })
  @IsOptional()
  @Matches(USAGE_DATE_PATTERN, { message: "to 必须为 YYYY-MM-DD 格式" })
  to?: string;
}

@ApiTags("使用统计")
@Controller()
@UseGuards(JwtAuthGuard, PermissionGuard)
export class UsageStatsController {
  constructor(@Inject(USAGE_STATS_SERVICE) private readonly service: UsageStatsService) {}

  @Post("usage-events")
  @ApiOperation({ summary: "上报单条使用统计事件" })
  @ApiCreatedResponse({ description: "上报结果", type: UsageEventRecordedVo })
  async record(@Body() dto: RecordUsageEventDto, @Req() req: AuthenticatedRequest) {
    await this.service.record({
      userId: req.auth.userId,
      app: dto.app,
      module: dto.module,
      page: dto.page,
      eventType: dto.eventType,
      action: dto.action,
      durationMs: dto.durationMs,
    });
    return ok({ accepted: true });
  }

  @Get("usage-stats/overview")
  @ApiOperation({ summary: "使用统计概览（指标 + 热力图 + 趋势 + TopN + 维度级联）" })
  @ApiOkResponse({ description: "概览聚合结果", type: UsageOverviewVo })
  async overview(@Query() query: UsageOverviewQueryDto) {
    const result = await this.service.overview({
      app: query.app,
      module: query.module,
      page: query.page,
      from: query.from,
      to: query.to,
    });
    return ok(result);
  }
}
