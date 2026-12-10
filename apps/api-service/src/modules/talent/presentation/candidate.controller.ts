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
import { IsDateString, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import {
  CANDIDATE_SOURCE_KEYS,
  CANDIDATE_STATUS_KEYS,
  INTERVIEW_RESULT_KEYS,
  OFFER_STATUS_KEYS,
  type CandidateSource,
  type CandidateStatus,
  type InterviewResult,
  type OfferStatus,
} from "@owl/shared";
import { CANDIDATE_SERVICE } from "../domain/recruit.ports";
import { CandidateService } from "../application/candidate.service";
import { ok, page } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission } from "../../auth/index";
import { CandidateDetailVo, CandidatePageVo } from "./recruit.vo";

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const NAME_MAX_LENGTH = 50;
const MOBILE_MAX_LENGTH = 32;
const TEXT_MAX_LENGTH = 2000;
const SCORE_MAX = 100;
const SALARY_MAX = 1_000_000;

class ListCandidatesQueryDto {
  @ApiPropertyOptional({ description: "姓名 / 手机号 / 公司关键字", example: "张三" })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: "状态", enum: CANDIDATE_STATUS_KEYS, example: "screening" })
  @IsOptional()
  @IsIn(CANDIDATE_STATUS_KEYS)
  status?: CandidateStatus;

  @ApiPropertyOptional({ description: "招聘需求 id", example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  requirementId?: number;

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

class CreateCandidateDto {
  @ApiPropertyOptional({ description: "关联招聘需求 id", example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  requirementId?: number | null;

  @ApiProperty({ description: "姓名", example: "张三" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ description: "手机号（唯一）", example: "13800000000" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(MOBILE_MAX_LENGTH)
  mobile!: string;

  @ApiPropertyOptional({ description: "邮箱" })
  @IsOptional()
  @IsString()
  @MaxLength(MOBILE_MAX_LENGTH)
  email?: string | null;

  @ApiPropertyOptional({ description: "渠道", enum: CANDIDATE_SOURCE_KEYS, example: "boss" })
  @IsOptional()
  @IsIn(CANDIDATE_SOURCE_KEYS)
  source?: CandidateSource | null;

  @ApiPropertyOptional({ description: "当前公司" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  currentCompany?: string | null;

  @ApiPropertyOptional({ description: "当前职位" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  currentTitle?: string | null;

  @ApiPropertyOptional({ description: "期望月薪（元）", example: 20000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(SALARY_MAX)
  expectedSalary?: number | null;

  @ApiPropertyOptional({ description: "招聘负责人 id" })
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

class UpdateCandidateDto {
  @ApiPropertyOptional({ description: "关联招聘需求 id" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  requirementId?: number | null;

  @ApiPropertyOptional({ description: "姓名" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({ description: "手机号（唯一）" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(MOBILE_MAX_LENGTH)
  mobile?: string;

  @ApiPropertyOptional({ description: "邮箱" })
  @IsOptional()
  @IsString()
  @MaxLength(MOBILE_MAX_LENGTH)
  email?: string | null;

  @ApiPropertyOptional({ description: "渠道", enum: CANDIDATE_SOURCE_KEYS })
  @IsOptional()
  @IsIn(CANDIDATE_SOURCE_KEYS)
  source?: CandidateSource | null;

  @ApiPropertyOptional({ description: "状态（按状态机流转）", enum: CANDIDATE_STATUS_KEYS })
  @IsOptional()
  @IsIn(CANDIDATE_STATUS_KEYS)
  status?: CandidateStatus;

  @ApiPropertyOptional({ description: "当前公司" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  currentCompany?: string | null;

  @ApiPropertyOptional({ description: "当前职位" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  currentTitle?: string | null;

  @ApiPropertyOptional({ description: "期望月薪（元）" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(SALARY_MAX)
  expectedSalary?: number | null;

  @ApiPropertyOptional({ description: "招聘负责人 id" })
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

class CreateRoundDto {
  @ApiPropertyOptional({ description: "面试官姓名（快照）", example: "王五" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  interviewerName?: string | null;

  @ApiPropertyOptional({ description: "面试时间", example: "2026-12-12T14:00:00.000Z" })
  @IsOptional()
  @IsDateString()
  scheduledAt?: string | null;

  @ApiPropertyOptional({ description: "评分（0-100）", example: 85 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(SCORE_MAX)
  score?: number | null;

  @ApiPropertyOptional({ description: "评语" })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX_LENGTH)
  comment?: string | null;
}

class UpdateRoundDto {
  @ApiPropertyOptional({ description: "结果", enum: INTERVIEW_RESULT_KEYS, example: "pass" })
  @IsOptional()
  @IsIn(INTERVIEW_RESULT_KEYS)
  result?: InterviewResult;

  @ApiPropertyOptional({ description: "评分（0-100）" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(SCORE_MAX)
  score?: number | null;

  @ApiPropertyOptional({ description: "评语" })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX_LENGTH)
  comment?: string | null;

  @ApiPropertyOptional({ description: "面试时间" })
  @IsOptional()
  @IsDateString()
  scheduledAt?: string | null;
}

class CreateOfferDto {
  @ApiProperty({ description: "Offer 岗位", example: "前端工程师" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  title!: string;

  @ApiPropertyOptional({ description: "月薪（元）", example: 25000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(SALARY_MAX)
  salary?: number | null;

  @ApiPropertyOptional({ description: "预计入职日", example: "2026-12-20" })
  @IsOptional()
  @IsDateString()
  expectedOnboardAt?: string | null;

  @ApiPropertyOptional({ description: "飞书审批单号", example: "AP202612100002" })
  @IsOptional()
  @IsString()
  @MaxLength(MOBILE_MAX_LENGTH)
  approvalNo?: string | null;

  @ApiPropertyOptional({ description: "Offer 状态", enum: OFFER_STATUS_KEYS, example: "sent" })
  @IsOptional()
  @IsIn(OFFER_STATUS_KEYS)
  status?: OfferStatus;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX_LENGTH)
  remark?: string | null;
}

class OnboardDto {
  @ApiProperty({ description: "绑定的系统用户 id（飞书同步后的人员）", example: 405 })
  @Type(() => Number)
  @IsInt()
  userId!: number;

  @ApiProperty({ description: "入职生效日", example: "2026-12-20" })
  @IsDateString()
  effectiveAt!: string;

  @ApiPropertyOptional({ description: "飞书审批单号", example: "AP202612100002" })
  @IsOptional()
  @IsString()
  @MaxLength(MOBILE_MAX_LENGTH)
  approvalNo?: string | null;
}

@ApiTags("人才中心")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("talent/candidates")
export class CandidateController {
  constructor(@Inject(CANDIDATE_SERVICE) private readonly service: CandidateService) {}

  @Get()
  @RequirePermission("talent:candidate:read")
  @ApiOperation({ summary: "候选人分页列表（含人才库）" })
  @ApiOkResponse({ description: "候选人分页列表", type: CandidatePageVo })
  async list(@Query() query: ListCandidatesQueryDto) {
    const { items, total } = await this.service.list(query);
    return page(items, query.page, query.pageSize, total);
  }

  @Get(":id")
  @RequirePermission("talent:candidate:read")
  @ApiOperation({ summary: "候选人详情（含面试轮次与 Offer）" })
  @ApiParam({ name: "id", description: "候选人 id", example: 1 })
  @ApiOkResponse({ description: "候选人详情", type: CandidateDetailVo })
  async detail(@Param("id", ParseIntPipe) id: number) {
    return ok(await this.service.getDetail(id));
  }

  @Post()
  @RequirePermission("talent:candidate:create")
  @ApiOperation({ summary: "新建候选人（手机号唯一，重复返回 409）" })
  @ApiCreatedResponse({ description: "新建成功", type: CandidateDetailVo })
  async create(@Body() dto: CreateCandidateDto) {
    return ok(await this.service.create(dto));
  }

  @Put(":id")
  @RequirePermission("talent:candidate:update")
  @ApiOperation({ summary: "编辑候选人（状态按状态机校验）" })
  @ApiParam({ name: "id", description: "候选人 id", example: 1 })
  @ApiOkResponse({ description: "更新后的候选人详情", type: CandidateDetailVo })
  async update(@Param("id", ParseIntPipe) id: number, @Body() dto: UpdateCandidateDto) {
    return ok(await this.service.update(id, dto));
  }

  @Post(":id/rounds")
  @RequirePermission("talent:candidate:update")
  @ApiOperation({ summary: "新增面试轮次（自动递增轮次号）" })
  @ApiParam({ name: "id", description: "候选人 id", example: 1 })
  @ApiCreatedResponse({ description: "新增成功" })
  async addRound(@Param("id", ParseIntPipe) id: number, @Body() dto: CreateRoundDto) {
    return ok(await this.service.addRound({ candidateId: id, ...dto }));
  }

  @Put(":id/rounds/:roundId")
  @RequirePermission("talent:candidate:update")
  @ApiOperation({ summary: "更新面试轮次结果与评分" })
  @ApiParam({ name: "id", description: "候选人 id", example: 1 })
  @ApiParam({ name: "roundId", description: "轮次 id", example: 1 })
  @ApiOkResponse({ description: "更新结果" })
  async updateRound(
    @Param("id", ParseIntPipe) id: number,
    @Param("roundId", ParseIntPipe) roundId: number,
    @Body() dto: UpdateRoundDto
  ) {
    await this.service.updateRound(id, roundId, dto);
    return ok({ updated: true });
  }

  @Post(":id/offers")
  @RequirePermission("talent:candidate:update")
  @ApiOperation({ summary: "为候选人发 Offer（关联飞书审批单号）" })
  @ApiParam({ name: "id", description: "候选人 id", example: 1 })
  @ApiCreatedResponse({ description: "新增成功" })
  async createOffer(@Param("id", ParseIntPipe) id: number, @Body() dto: CreateOfferDto) {
    return ok(await this.service.createOffer({ candidateId: id, ...dto }));
  }

  @Post(":id/onboard")
  @RequirePermission("talent:candidate:update")
  @ApiOperation({ summary: "办理入职：绑定系统用户 + 候选人置已入职 + 自动写入职异动" })
  @ApiParam({ name: "id", description: "候选人 id", example: 1 })
  @ApiOkResponse({ description: "入职结果" })
  async onboard(@Param("id", ParseIntPipe) id: number, @Body() dto: OnboardDto) {
    await this.service.onboard({ candidateId: id, ...dto });
    return ok({ onboarded: true });
  }
}
