import { Body, Controller, Get, Inject, Param, ParseIntPipe, Post, Query, UseGuards } from "@nestjs/common";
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
import { EXPENSE_SERVICE } from "../domain/expense.ports";
import { ExpenseService } from "../application/expense.service";
import { ok, page } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission, CurrentUser, type AuthPrincipal } from "../../auth/index";

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
const NAME_MAX_LENGTH = 100;
const SUMMARY_MAX_LENGTH = 200;

class CreateClaimDto {
  @ApiProperty({ description: "员工 user id", example: 404 })
  @Type(() => Number)
  @IsInt()
  userId!: number;

  @ApiProperty({ description: "费用科目 id（明细科目）", example: 45 })
  @Type(() => Number)
  @IsInt()
  accountId!: number;

  @ApiProperty({ description: "金额", example: "800.00" })
  @IsString()
  @Matches(AMOUNT_PATTERN)
  amount!: string;

  @ApiProperty({ description: "摘要", example: "差旅报销" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(SUMMARY_MAX_LENGTH)
  summary!: string;

  @ApiPropertyOptional({ description: "飞书审批单号（付款必填）" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  approvalNo?: string | null;

  @ApiPropertyOptional({ description: "发票号列表", type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  invoiceNos?: string[];

  @ApiPropertyOptional({ description: "影像附件 file id 列表", type: [Number] })
  @IsOptional()
  @IsArray()
  fileIds?: number[];

  @ApiPropertyOptional({ description: "核销借款 id" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  loanId?: number | null;

  @ApiProperty({ description: "发生日期", example: "2026-12-12" })
  @IsDateString()
  occurredAt!: string;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(SUMMARY_MAX_LENGTH)
  remark?: string | null;
}

class ImportClaimRowDto {
  @ApiProperty({ description: "飞书审批实例 id（幂等键）", example: "approval-123" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  importSourceId!: string;

  @ApiProperty({ description: "员工 user id", example: 404 })
  @Type(() => Number)
  @IsInt()
  userId!: number;

  @ApiProperty({ description: "费用科目 id", example: 45 })
  @Type(() => Number)
  @IsInt()
  accountId!: number;

  @ApiProperty({ description: "金额", example: "800.00" })
  @IsString()
  @Matches(AMOUNT_PATTERN)
  amount!: string;

  @ApiProperty({ description: "摘要" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(SUMMARY_MAX_LENGTH)
  summary!: string;

  @ApiProperty({ description: "发生日期" })
  @IsDateString()
  occurredAt!: string;

  @ApiPropertyOptional({ description: "飞书审批单号" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  approvalNo?: string | null;

  @ApiPropertyOptional({ description: "发票号列表", type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  invoiceNos?: string[];
}

class ImportClaimsDto {
  @ApiProperty({ description: "报销行（按飞书审批实例幂等）", type: [ImportClaimRowDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ImportClaimRowDto)
  rows!: ImportClaimRowDto[];
}

class PayClaimDto {
  @ApiProperty({ description: "付款资金账户 id", example: 1 })
  @Type(() => Number)
  @IsInt()
  bankAccountId!: number;

  @ApiProperty({ description: "付款日期", example: "2026-12-12" })
  @IsDateString()
  paidAt!: string;
}

class CreateLoanDto {
  @ApiProperty({ description: "员工 user id", example: 404 })
  @Type(() => Number)
  @IsInt()
  userId!: number;

  @ApiProperty({ description: "借款金额", example: "2000.00" })
  @IsString()
  @Matches(AMOUNT_PATTERN)
  amount!: string;

  @ApiProperty({ description: "借款日期", example: "2026-12-01" })
  @IsDateString()
  loanDate!: string;

  @ApiPropertyOptional({ description: "飞书审批单号" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  approvalNo?: string | null;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(SUMMARY_MAX_LENGTH)
  remark?: string | null;
}

class ListClaimsQueryDto {
  @ApiPropertyOptional({ description: "状态", enum: ["draft", "approved", "paid", "rejected"] })
  @IsOptional()
  @IsIn(["draft", "approved", "paid", "rejected"])
  status?: string;

  @ApiPropertyOptional({ description: "单号/摘要关键字" })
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

@ApiTags("财务中心")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("finance")
export class ExpenseController {
  constructor(@Inject(EXPENSE_SERVICE) private readonly service: ExpenseService) {}

  @Get("expense-claims")
  @RequirePermission("finance:expense:read")
  @ApiOperation({ summary: "报销单列表" })
  @ApiOkResponse({ description: "报销单分页" })
  async listClaims(@Query() query: ListClaimsQueryDto) {
    const { items, total } = await this.service.listClaims(query);
    return page(items, query.page, query.pageSize, total);
  }

  @Get("expense-claims/:id")
  @RequirePermission("finance:expense:read")
  @ApiOperation({ summary: "报销单详情" })
  @ApiParam({ name: "id", description: "报销单 id", example: 1 })
  @ApiOkResponse({ description: "报销单详情" })
  async claimDetail(@Param("id", ParseIntPipe) id: number) {
    return ok(await this.service.getClaim(id));
  }

  @Post("expense-claims")
  @RequirePermission("finance:expense:write")
  @ApiOperation({ summary: "手工登记报销单（草稿；发票号与影像 file id 归档）" })
  @ApiCreatedResponse({ description: "登记成功" })
  async createClaim(@Body() dto: CreateClaimDto, @CurrentUser() user: AuthPrincipal) {
    return ok(await this.service.createClaim({ ...dto, operatorId: user.userId }));
  }

  @Post("expense-claims/import")
  @RequirePermission("finance:expense:write")
  @ApiOperation({ summary: "飞书审批实例导入（预留：按 importSourceId 幂等，已导入的跳过）" })
  @ApiCreatedResponse({ description: "导入结果" })
  async importClaims(@Body() dto: ImportClaimsDto, @CurrentUser() user: AuthPrincipal) {
    let imported = 0;
    let skipped = 0;
    for (const row of dto.rows) {
      const result = await this.service.createClaim({
        ...row,
        invoiceNos: row.invoiceNos ?? [],
        fileIds: [],
        operatorId: user.userId,
        importSourceId: row.importSourceId,
      });
      if (result === "duplicate_source") skipped += 1;
      else imported += 1;
    }
    return ok({ imported, skipped });
  }

  @Post("expense-claims/:id/approve")
  @RequirePermission("finance:expense:write")
  @ApiOperation({ summary: "通过报销单" })
  @ApiParam({ name: "id", description: "报销单 id", example: 1 })
  @ApiOkResponse({ description: "审批结果" })
  async approve(@Param("id", ParseIntPipe) id: number) {
    await this.service.approve(id);
    return ok({ approved: true });
  }

  @Post("expense-claims/:id/reject")
  @RequirePermission("finance:expense:write")
  @ApiOperation({ summary: "拒绝报销单" })
  @ApiParam({ name: "id", description: "报销单 id", example: 1 })
  @ApiOkResponse({ description: "拒绝结果" })
  async reject(@Param("id", ParseIntPipe) id: number) {
    await this.service.reject(id);
    return ok({ rejected: true });
  }

  @Post("expense-claims/:id/pay")
  @RequirePermission("finance:expense:write")
  @ApiOperation({ summary: "报销付款：生成已付款单 + 凭证草稿；挂借款则自动核销" })
  @ApiParam({ name: "id", description: "报销单 id", example: 1 })
  @ApiOkResponse({ description: "付款结果" })
  async pay(@Param("id", ParseIntPipe) id: number, @Body() dto: PayClaimDto, @CurrentUser() user: AuthPrincipal) {
    return ok(await this.service.pay({ claimId: id, ...dto, operatorId: user.userId }));
  }

  @Get("loans")
  @RequirePermission("finance:expense:read")
  @ApiOperation({ summary: "借款列表" })
  @ApiOkResponse({ description: "借款列表" })
  async loans() {
    return ok(await this.service.listLoans());
  }

  @Post("loans")
  @RequirePermission("finance:expense:write")
  @ApiOperation({ summary: "登记借款" })
  @ApiCreatedResponse({ description: "登记成功" })
  async createLoan(@Body() dto: CreateLoanDto, @CurrentUser() user: AuthPrincipal) {
    return ok(await this.service.createLoan({ ...dto, operatorId: user.userId }));
  }
}
