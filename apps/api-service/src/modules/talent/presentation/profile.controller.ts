import { Body, Controller, Get, Inject, Param, ParseIntPipe, Put, Query, UseGuards } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiParam, ApiProperty, ApiPropertyOptional, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsArray,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from "class-validator";
import { PROFILE_SERVICE, type EmployeeProfileDetail } from "../domain/profile.ports";
import { ProfileService } from "../application/profile.service";
import { ok } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission } from "../../auth/index";
import { EmployeeProfileVo, ProfileExportVo, ProfileUpdateResultVo } from "./profile.vo";

const TEXT_MAX = 100;
const ADDRESS_MAX = 200;
const ID_MAX = 64;
const NOTE_MAX = 500;
const CONTRACT_TYPES = ["固定期限", "无固定期限", "实习"] as const;

class WorkExperienceDto {
  @ApiProperty({ description: "公司", example: "某某科技" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(TEXT_MAX)
  company!: string;

  @ApiProperty({ description: "职位", example: "前端工程师" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(TEXT_MAX)
  title!: string;

  @ApiProperty({ description: "开始日期", example: "2020-06-01" })
  @IsDateString()
  startAt!: string;

  @ApiProperty({ description: "结束日期", nullable: true, required: false, example: "2023-05-31" })
  @IsOptional()
  @IsDateString()
  endAt?: string | null;

  @ApiProperty({ description: "工作描述", nullable: true, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(NOTE_MAX)
  description?: string | null;
}

class CertificateDto {
  @ApiProperty({ description: "证书名称", example: "PMP" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(TEXT_MAX)
  name!: string;

  @ApiProperty({ description: "发证机构", nullable: true, required: false, example: "PMI" })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX)
  issuer?: string | null;

  @ApiProperty({ description: "发证日期", nullable: true, required: false, example: "2024-03-01" })
  @IsOptional()
  @IsDateString()
  issuedAt?: string | null;
}

class UpdateProfileDto {
  @ApiProperty({ description: "身份证号", nullable: true, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(ID_MAX)
  idCard?: string | null;

  @ApiProperty({ description: "学历", nullable: true, required: false, example: "本科" })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  education?: string | null;

  @ApiProperty({ description: "毕业院校", nullable: true, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX)
  school?: string | null;

  @ApiProperty({ description: "专业", nullable: true, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX)
  major?: string | null;

  @ApiProperty({ description: "紧急联系人", nullable: true, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX)
  emergencyContactName?: string | null;

  @ApiProperty({ description: "紧急联系电话", nullable: true, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  emergencyContactPhone?: string | null;

  @ApiProperty({ description: "紧急联系人关系", nullable: true, required: false, example: "配偶" })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  emergencyContactRelation?: string | null;

  @ApiProperty({ description: "开户行", nullable: true, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(ADDRESS_MAX)
  bankName?: string | null;

  @ApiProperty({ description: "银行卡号", nullable: true, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(ID_MAX)
  bankAccount?: string | null;

  @ApiProperty({ description: "社保账号", nullable: true, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(ID_MAX)
  socialInsuranceNo?: string | null;

  @ApiProperty({ description: "公积金账号", nullable: true, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(ID_MAX)
  housingFundNo?: string | null;

  @ApiProperty({ description: "合同类型", nullable: true, required: false, enum: CONTRACT_TYPES })
  @IsOptional()
  @IsIn(CONTRACT_TYPES)
  contractType?: string | null;

  @ApiProperty({ description: "合同编号", nullable: true, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(ID_MAX)
  contractNo?: string | null;

  @ApiProperty({ description: "合同开始日", nullable: true, required: false, example: "2025-01-01" })
  @IsOptional()
  @IsDateString()
  contractStartAt?: string | null;

  @ApiProperty({ description: "合同到期日", nullable: true, required: false, example: "2027-01-01" })
  @IsOptional()
  @IsDateString()
  contractEndAt?: string | null;

  @ApiProperty({ description: "工作经历", nullable: true, required: false, type: [WorkExperienceDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkExperienceDto)
  workExperiences?: WorkExperienceDto[] | null;

  @ApiProperty({ description: "证书", nullable: true, required: false, type: [CertificateDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CertificateDto)
  certificates?: CertificateDto[] | null;
}

class ExportQueryDto {
  @ApiPropertyOptional({ description: "姓名或工号关键字", example: "张三" })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: "职级筛选", example: "G2" })
  @IsOptional()
  @IsString()
  grade?: string;
}

@ApiTags("人才中心")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("talent/employees")
export class ProfileController {
  constructor(@Inject(PROFILE_SERVICE) private readonly service: ProfileService) {}

  // 路由顺序：字面路径 export 必须先于 :id 注册，否则会被参数路由抢先匹配
  @Get("export")
  @RequirePermission("talent:employee:export")
  @ApiOperation({ summary: "导出员工档案 CSV（按当前筛选条件全量导出）" })
  @ApiOkResponse({ description: "CSV 文件名与内容", type: ProfileExportVo })
  async export(@Query() query: ExportQueryDto) {
    return ok(await this.service.exportCsv(query));
  }

  @Get(":id")
  @RequirePermission("talent:employee:read")
  @ApiOperation({ summary: "员工档案详情（飞书基础信息 + 本地扩展字段）" })
  @ApiParam({ name: "id", description: "用户 id", example: 7 })
  @ApiOkResponse({ description: "档案详情", type: EmployeeProfileVo })
  async detail(@Param("id", ParseIntPipe) id: number) {
    return ok(this.toDetailResponse(await this.service.getDetail(id)));
  }

  @Put(":id/profile")
  @RequirePermission("talent:employee:update")
  @ApiOperation({ summary: "更新员工档案本地扩展字段（飞书基础信息不可改）" })
  @ApiParam({ name: "id", description: "用户 id", example: 7 })
  @ApiOkResponse({ description: "更新结果", type: ProfileUpdateResultVo })
  async update(@Param("id", ParseIntPipe) id: number, @Body() dto: UpdateProfileDto) {
    await this.service.updateProfile(id, dto);
    return ok({ updated: true });
  }

  private toDetailResponse(detail: EmployeeProfileDetail) {
    return {
      ...detail,
      workExperiences: detail.workExperiences.map((item) => ({
        ...item,
        endAt: item.endAt ?? null,
        description: item.description ?? null,
      })),
      certificates: detail.certificates.map((item) => ({
        ...item,
        issuer: item.issuer ?? null,
        issuedAt: item.issuedAt ?? null,
      })),
    };
  }
}
