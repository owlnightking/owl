import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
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
import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import {
  ACCOUNT_DIRECTION_KEYS,
  VOUCHER_SOURCE_TYPE_KEYS,
  VOUCHER_STATUS_KEYS,
  type AccountDirection,
  type VoucherSourceType,
  type VoucherStatus,
} from "@owl/shared";
import { VOUCHER_SERVICE } from "../domain/accounting.ports";
import { VoucherService } from "../application/voucher.service";
import { ok, page } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission, CurrentUser, type AuthPrincipal } from "../../auth/index";
import { VoucherPageVo, VoucherTemplateVo, VoucherVo } from "./finance.vo";

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
const SUMMARY_MAX_LENGTH = 200;
const NAME_MAX_LENGTH = 50;

class VoucherItemDto {
  @ApiProperty({ description: "科目 id（须为启用的明细科目）", example: 2 })
  @Type(() => Number)
  @IsInt()
  accountId!: number;

  @ApiProperty({ description: "摘要", example: "收到货款" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(SUMMARY_MAX_LENGTH)
  summary!: string;

  @ApiProperty({ description: "借方金额（两位小数，单边记账）", example: "1000.00" })
  @IsString()
  @Matches(AMOUNT_PATTERN, { message: "金额必须是最多两位小数的非负数" })
  debitAmount!: string;

  @ApiProperty({ description: "贷方金额（两位小数，单边记账）", example: "0.00" })
  @IsString()
  @Matches(AMOUNT_PATTERN, { message: "金额必须是最多两位小数的非负数" })
  creditAmount!: string;

  @ApiPropertyOptional({ description: "辅助核算-部门" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  auxDepartmentName?: string | null;

  @ApiPropertyOptional({ description: "辅助核算-供应商" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  auxSupplierName?: string | null;

  @ApiPropertyOptional({ description: "辅助核算-客户" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  auxCustomerName?: string | null;

  @ApiPropertyOptional({ description: "辅助核算-员工 id" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  auxEmployeeId?: number | null;

  @ApiPropertyOptional({ description: "辅助核算-员工姓名" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  auxEmployeeName?: string | null;
}

class SaveVoucherDto {
  @ApiProperty({ description: "凭证日期（YYYY-MM-DD）", example: "2026-12-10" })
  @IsDateString()
  voucherDate!: string;

  @ApiProperty({ description: "分录（至少两条，借贷合计相等）", type: [VoucherItemDto] })
  @IsArray()
  @ArrayMinSize(2)
  @ValidateNested({ each: true })
  @Type(() => VoucherItemDto)
  items!: VoucherItemDto[];

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(SUMMARY_MAX_LENGTH)
  remark?: string | null;
}

class ListVouchersQueryDto {
  @ApiPropertyOptional({ description: "期间（YYYY-MM）", example: "2026-12" })
  @IsOptional()
  @IsString()
  period?: string;

  @ApiPropertyOptional({ description: "状态", enum: VOUCHER_STATUS_KEYS })
  @IsOptional()
  @IsIn(VOUCHER_STATUS_KEYS)
  status?: VoucherStatus;

  @ApiPropertyOptional({ description: "来源", enum: VOUCHER_SOURCE_TYPE_KEYS })
  @IsOptional()
  @IsIn(VOUCHER_SOURCE_TYPE_KEYS)
  sourceType?: VoucherSourceType;

  @ApiPropertyOptional({ description: "凭证号/摘要关键字", example: "V202612" })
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

class TemplateItemDto {
  @ApiProperty({ description: "科目 id", example: 2 })
  @Type(() => Number)
  @IsInt()
  accountId!: number;

  @ApiProperty({ description: "摘要", example: "收货款" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(SUMMARY_MAX_LENGTH)
  summary!: string;

  @ApiProperty({ description: "方向", enum: ACCOUNT_DIRECTION_KEYS, example: "debit" })
  @IsIn(ACCOUNT_DIRECTION_KEYS)
  direction!: AccountDirection;
}

class CreateTemplateDto {
  @ApiProperty({ description: "模板名称", example: "收款-货款" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  name!: string;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(SUMMARY_MAX_LENGTH)
  remark?: string | null;

  @ApiProperty({ description: "模板分录", type: [TemplateItemDto] })
  @IsArray()
  @ArrayMinSize(2)
  @ValidateNested({ each: true })
  @Type(() => TemplateItemDto)
  items!: TemplateItemDto[];
}

@ApiTags("财务中心")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("finance")
export class FinanceVoucherController {
  constructor(@Inject(VOUCHER_SERVICE) private readonly service: VoucherService) {}

  @Get("vouchers")
  @RequirePermission("finance:voucher:read")
  @ApiOperation({ summary: "凭证分页列表" })
  @ApiOkResponse({ description: "凭证分页列表", type: VoucherPageVo })
  async list(@Query() query: ListVouchersQueryDto) {
    const { items, total } = await this.service.list(query);
    return page(items, query.page, query.pageSize, total);
  }

  @Get("vouchers/:id")
  @RequirePermission("finance:voucher:read")
  @ApiOperation({ summary: "凭证详情" })
  @ApiParam({ name: "id", description: "凭证 id", example: 1 })
  @ApiOkResponse({ description: "凭证详情", type: VoucherVo })
  async detail(@Param("id", ParseIntPipe) id: number) {
    return ok(await this.service.get(id));
  }

  @Post("vouchers")
  @RequirePermission("finance:voucher:write")
  @ApiOperation({ summary: "新建凭证（草稿；借贷自动校验）" })
  @ApiCreatedResponse({ description: "新建成功", type: VoucherVo })
  async create(@Body() dto: SaveVoucherDto, @CurrentUser() user: AuthPrincipal) {
    return ok(await this.service.create({ ...dto, sourceType: "manual", preparedBy: user.userId }));
  }

  @Put("vouchers/:id")
  @RequirePermission("finance:voucher:write")
  @ApiOperation({ summary: "编辑凭证（仅草稿）" })
  @ApiParam({ name: "id", description: "凭证 id", example: 1 })
  @ApiOkResponse({ description: "更新后的凭证", type: VoucherVo })
  async update(@Param("id", ParseIntPipe) id: number, @Body() dto: SaveVoucherDto) {
    return ok(await this.service.update(id, { ...dto, sourceType: "manual", preparedBy: null }));
  }

  @Post("vouchers/:id/audit")
  @RequirePermission("finance:voucher:audit")
  @ApiOperation({ summary: "审核凭证（制单 ≠ 审核）" })
  @ApiParam({ name: "id", description: "凭证 id", example: 1 })
  @ApiOkResponse({ description: "审核结果" })
  async audit(@Param("id", ParseIntPipe) id: number, @CurrentUser() user: AuthPrincipal) {
    await this.service.audit(id, user.userId);
    return ok({ audited: true });
  }

  @Post("vouchers/:id/post")
  @RequirePermission("finance:voucher:audit")
  @ApiOperation({ summary: "记账凭证（仅已审核）" })
  @ApiParam({ name: "id", description: "凭证 id", example: 1 })
  @ApiOkResponse({ description: "记账结果" })
  async post(@Param("id", ParseIntPipe) id: number, @CurrentUser() user: AuthPrincipal) {
    await this.service.post(id, user.userId);
    return ok({ posted: true });
  }

  @Post("vouchers/:id/reverse")
  @RequirePermission("finance:voucher:audit")
  @ApiOperation({ summary: "红冲凭证（仅已记账；生成金额取负的红字凭证）" })
  @ApiParam({ name: "id", description: "凭证 id", example: 1 })
  @ApiOkResponse({ description: "红冲结果", type: VoucherVo })
  async reverse(@Param("id", ParseIntPipe) id: number, @CurrentUser() user: AuthPrincipal) {
    return ok(await this.service.reverse(id, user.userId));
  }

  @Get("voucher-templates")
  @RequirePermission("finance:template:read")
  @ApiOperation({ summary: "凭证模板列表" })
  @ApiOkResponse({ description: "模板列表", type: [VoucherTemplateVo] })
  async listTemplates() {
    return ok(await this.service.listTemplates());
  }

  @Post("voucher-templates")
  @RequirePermission("finance:template:write")
  @ApiOperation({ summary: "新建凭证模板" })
  @ApiCreatedResponse({ description: "新建成功", type: VoucherTemplateVo })
  async createTemplate(@Body() dto: CreateTemplateDto) {
    return ok(await this.service.createTemplate(dto));
  }

  @Delete("voucher-templates/:id")
  @RequirePermission("finance:template:write")
  @ApiOperation({ summary: "删除凭证模板（软删）" })
  @ApiParam({ name: "id", description: "模板 id", example: 1 })
  @ApiOkResponse({ description: "删除结果" })
  async deleteTemplate(@Param("id", ParseIntPipe) id: number) {
    await this.service.deleteTemplate(id);
    return ok({ deleted: true });
  }
}
