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
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { REQUIREMENT_STATUS_KEYS, type RequirementStatus } from "@owl/shared";
import { REQUIREMENT_SERVICE } from "../domain/recruit.ports";
import { RequirementService } from "../application/requirement.service";
import { ok, page } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission } from "../../auth/index";
import { RequirementPageVo, RequirementVo } from "./recruit.vo";

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const TITLE_MAX_LENGTH = 100;
const TEXT_MAX_LENGTH = 2000;
const HEADCOUNT_MAX = 100;

class ListRequirementsQueryDto {
  @ApiPropertyOptional({ description: "岗位名称关键字", example: "前端" })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: "状态", enum: REQUIREMENT_STATUS_KEYS, example: "open" })
  @IsOptional()
  @IsIn(REQUIREMENT_STATUS_KEYS)
  status?: RequirementStatus;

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

class CreateRequirementDto {
  @ApiProperty({ description: "岗位名称", example: "前端工程师" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(TITLE_MAX_LENGTH)
  title!: string;

  @ApiPropertyOptional({ description: "部门名称（快照）", example: "流程与IT中心" })
  @IsOptional()
  @IsString()
  @MaxLength(TITLE_MAX_LENGTH)
  departmentName?: string | null;

  @ApiProperty({ description: "招聘人数", example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(HEADCOUNT_MAX)
  headcount!: number;

  @ApiPropertyOptional({ description: "岗位要求" })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX_LENGTH)
  requirement?: string | null;

  @ApiPropertyOptional({ description: "负责人用户 id", example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  ownerId?: number | null;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX_LENGTH)
  remark?: string | null;
}

class UpdateRequirementDto {
  @ApiPropertyOptional({ description: "岗位名称" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(TITLE_MAX_LENGTH)
  title?: string;

  @ApiPropertyOptional({ description: "部门名称（快照）" })
  @IsOptional()
  @IsString()
  @MaxLength(TITLE_MAX_LENGTH)
  departmentName?: string | null;

  @ApiPropertyOptional({ description: "招聘人数" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(HEADCOUNT_MAX)
  headcount?: number;

  @ApiPropertyOptional({ description: "岗位要求" })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX_LENGTH)
  requirement?: string | null;

  @ApiPropertyOptional({ description: "负责人用户 id" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  ownerId?: number | null;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX_LENGTH)
  remark?: string | null;

  @ApiPropertyOptional({ description: "状态", enum: REQUIREMENT_STATUS_KEYS, example: "closed" })
  @IsOptional()
  @IsIn(REQUIREMENT_STATUS_KEYS)
  status?: RequirementStatus;
}

@ApiTags("人才中心")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("talent/recruit-requirements")
export class RecruitRequirementController {
  constructor(@Inject(REQUIREMENT_SERVICE) private readonly service: RequirementService) {}

  @Get()
  @RequirePermission("talent:recruit:read")
  @ApiOperation({ summary: "招聘需求分页列表" })
  @ApiOkResponse({ description: "招聘需求分页列表", type: RequirementPageVo })
  async list(@Query() query: ListRequirementsQueryDto) {
    const { items, total } = await this.service.list(query);
    return page(items, query.page, query.pageSize, total);
  }

  @Get(":id")
  @RequirePermission("talent:recruit:read")
  @ApiOperation({ summary: "招聘需求详情" })
  @ApiParam({ name: "id", description: "需求 id", example: 1 })
  @ApiOkResponse({ description: "招聘需求详情", type: RequirementVo })
  async detail(@Param("id", ParseIntPipe) id: number) {
    return ok(await this.service.get(id));
  }

  @Post()
  @RequirePermission("talent:recruit:create")
  @ApiOperation({ summary: "新建招聘需求" })
  @ApiCreatedResponse({ description: "新建成功", type: RequirementVo })
  async create(@Body() dto: CreateRequirementDto) {
    return ok(await this.service.create(dto));
  }

  @Put(":id")
  @RequirePermission("talent:recruit:update")
  @ApiOperation({ summary: "编辑招聘需求（含状态切换）" })
  @ApiParam({ name: "id", description: "需求 id", example: 1 })
  @ApiOkResponse({ description: "更新结果", type: RequirementVo })
  async update(@Param("id", ParseIntPipe) id: number, @Body() dto: UpdateRequirementDto) {
    await this.service.update(id, dto);
    return ok(await this.service.get(id));
  }
}
