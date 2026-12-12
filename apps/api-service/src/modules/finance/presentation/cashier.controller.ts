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
  BANK_ACCOUNT_TYPE_KEYS,
  BILL_STATUS_KEYS,
  PAYMENT_DIRECTION_KEYS,
  type BankAccountType,
  type BillStatus,
  type PaymentDirection,
} from "@owl/shared";
import { CASHIER_SERVICE } from "../domain/cashier.ports";
import { CashierService } from "../application/cashier.service";
import { ok, page } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission, CurrentUser, type AuthPrincipal } from "../../auth/index";

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
const NAME_MAX_LENGTH = 100;
const SUMMARY_MAX_LENGTH = 200;

class BankAccountDto {
  @ApiProperty({ description: "账户名称", example: "工行基本户" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ description: "类型", enum: BANK_ACCOUNT_TYPE_KEYS, example: "bank" })
  @IsIn(BANK_ACCOUNT_TYPE_KEYS)
  type!: BankAccountType;

  @ApiPropertyOptional({ description: "账号" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  accountNo?: string | null;

  @ApiPropertyOptional({ description: "开户行" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  bankName?: string | null;

  @ApiPropertyOptional({ description: "现金红线（余额下限）", example: "1000.00" })
  @IsOptional()
  @IsString()
  @Matches(AMOUNT_PATTERN)
  minBalance?: string;

  @ApiPropertyOptional({ description: "是否启用", example: true })
  @IsOptional()
  enabled?: boolean;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(SUMMARY_MAX_LENGTH)
  remark?: string | null;
}

class CreateOrderDto {
  @ApiProperty({ description: "方向", enum: PAYMENT_DIRECTION_KEYS, example: "out" })
  @IsIn(PAYMENT_DIRECTION_KEYS)
  direction!: PaymentDirection;

  @ApiProperty({ description: "资金账户 id", example: 1 })
  @Type(() => Number)
  @IsInt()
  bankAccountId!: number;

  @ApiProperty({ description: "金额", example: "2000.00" })
  @IsString()
  @Matches(AMOUNT_PATTERN)
  amount!: string;

  @ApiPropertyOptional({ description: "对方单位/人" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  counterparty?: string | null;

  @ApiProperty({ description: "摘要", example: "支付供应商货款" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(SUMMARY_MAX_LENGTH)
  summary!: string;

  @ApiPropertyOptional({ description: "飞书审批单号（标记付款必填）" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  approvalNo?: string | null;

  @ApiProperty({ description: "发生日期（YYYY-MM-DD）", example: "2026-12-12" })
  @IsDateString()
  occurredAt!: string;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(SUMMARY_MAX_LENGTH)
  remark?: string | null;
}

class MarkPaidDto {
  @ApiProperty({ description: "付款日期（YYYY-MM-DD）", example: "2026-12-12" })
  @IsDateString()
  paidAt!: string;
}

class StatementRowDto {
  @ApiProperty({ description: "资金账户 id", example: 1 })
  @Type(() => Number)
  @IsInt()
  bankAccountId!: number;

  @ApiProperty({ description: "发生日期", example: "2026-12-12" })
  @IsDateString()
  occurredAt!: string;

  @ApiProperty({ description: "方向", enum: PAYMENT_DIRECTION_KEYS, example: "in" })
  @IsIn(PAYMENT_DIRECTION_KEYS)
  direction!: PaymentDirection;

  @ApiProperty({ description: "金额", example: "2000.00" })
  @IsString()
  @Matches(AMOUNT_PATTERN)
  amount!: string;

  @ApiPropertyOptional({ description: "对方单位/人" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  counterparty?: string | null;

  @ApiPropertyOptional({ description: "摘要" })
  @IsOptional()
  @IsString()
  @MaxLength(SUMMARY_MAX_LENGTH)
  summary?: string | null;
}

class ImportStatementsDto {
  @ApiProperty({ description: "流水行", type: [StatementRowDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StatementRowDto)
  rows!: StatementRowDto[];
}

class CreateBillDto {
  @ApiProperty({ description: "票据号", example: "PJ2026001" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  billNo!: string;

  @ApiProperty({ description: "类型", example: "银行承兑汇票" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  type!: string;

  @ApiProperty({ description: "金额", example: "50000.00" })
  @IsString()
  @Matches(AMOUNT_PATTERN)
  amount!: string;

  @ApiPropertyOptional({ description: "对方单位" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  counterparty?: string | null;

  @ApiPropertyOptional({ description: "到期日" })
  @IsOptional()
  @IsDateString()
  dueAt?: string | null;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(SUMMARY_MAX_LENGTH)
  remark?: string | null;
}

class UpdateBillStatusDto {
  @ApiProperty({ description: "状态", enum: BILL_STATUS_KEYS, example: "cleared" })
  @IsIn(BILL_STATUS_KEYS)
  status!: BillStatus;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(SUMMARY_MAX_LENGTH)
  remark?: string | null;
}

class ListOrdersQueryDto {
  @ApiPropertyOptional({ description: "状态", enum: ["pending", "paid"] })
  @IsOptional()
  @IsIn(["pending", "paid"])
  status?: string;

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

class ListStatementsQueryDto {
  @ApiPropertyOptional({ description: "资金账户 id" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  bankAccountId?: number;

  @ApiPropertyOptional({ description: "开始日期" })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: "结束日期" })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ description: "是否已匹配对账", example: false })
  @IsOptional()
  matched?: boolean;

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

class JournalQueryDto {
  @ApiProperty({ description: "资金账户 id", example: 1 })
  @Type(() => Number)
  @IsInt()
  bankAccountId!: number;

  @ApiProperty({ description: "开始日期", example: "2026-12-01" })
  @IsDateString()
  from!: string;

  @ApiProperty({ description: "结束日期", example: "2026-12-31" })
  @IsDateString()
  to!: string;
}

class DailyReportQueryDto {
  @ApiProperty({ description: "日期", example: "2026-12-12" })
  @IsDateString()
  date!: string;
}

@ApiTags("财务中心")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("finance")
export class CashierController {
  constructor(@Inject(CASHIER_SERVICE) private readonly service: CashierService) {}

  @Get("bank-accounts")
  @RequirePermission("finance:cashier:read")
  @ApiOperation({ summary: "资金账户列表" })
  @ApiOkResponse({ description: "账户列表" })
  async accounts() {
    return ok(await this.service.listAccounts());
  }

  @Post("bank-accounts")
  @RequirePermission("finance:cashier:write")
  @ApiOperation({ summary: "新增资金账户" })
  @ApiCreatedResponse({ description: "新增成功" })
  async createAccount(@Body() dto: BankAccountDto) {
    return ok(
      await this.service.createAccount({
        name: dto.name,
        type: dto.type,
        accountNo: dto.accountNo ?? null,
        bankName: dto.bankName ?? null,
        minBalance: dto.minBalance ?? "0.00",
        enabled: dto.enabled ?? true,
        remark: dto.remark ?? null,
      })
    );
  }

  @Put("bank-accounts/:id")
  @RequirePermission("finance:cashier:write")
  @ApiOperation({ summary: "编辑资金账户（含现金红线）" })
  @ApiParam({ name: "id", description: "账户 id", example: 1 })
  @ApiOkResponse({ description: "更新结果" })
  async updateAccount(@Param("id", ParseIntPipe) id: number, @Body() dto: BankAccountDto) {
    await this.service.updateAccount(id, {
      name: dto.name,
      type: dto.type,
      accountNo: dto.accountNo ?? null,
      bankName: dto.bankName ?? null,
      minBalance: dto.minBalance ?? "0.00",
      enabled: dto.enabled ?? true,
      remark: dto.remark ?? null,
    });
    return ok({ updated: true });
  }

  @Get("payment-orders")
  @RequirePermission("finance:cashier:read")
  @ApiOperation({ summary: "收付款单列表" })
  @ApiOkResponse({ description: "收付款单分页" })
  async orders(@Query() query: ListOrdersQueryDto) {
    const { items, total } = await this.service.listOrders(query);
    return page(items, query.page, query.pageSize, total);
  }

  @Post("payment-orders")
  @RequirePermission("finance:cashier:write")
  @ApiOperation({ summary: "新建收付款单" })
  @ApiCreatedResponse({ description: "新建成功" })
  async createOrder(@Body() dto: CreateOrderDto, @CurrentUser() user: AuthPrincipal) {
    return ok(await this.service.createOrder({ ...dto, operatorId: user.userId }));
  }

  @Post("payment-orders/:id/paid")
  @RequirePermission("finance:cashier:write")
  @ApiOperation({ summary: "标记已付款（必须有飞书审批单号；触碰现金红线阻断）" })
  @ApiParam({ name: "id", description: "单据 id", example: 1 })
  @ApiOkResponse({ description: "付款结果" })
  async markPaid(@Param("id", ParseIntPipe) id: number, @Body() dto: MarkPaidDto, @CurrentUser() user: AuthPrincipal) {
    await this.service.markPaid(id, dto.paidAt, user.userId);
    return ok({ paid: true });
  }

  @Get("bank-statements")
  @RequirePermission("finance:cashier:read")
  @ApiOperation({ summary: "银行流水列表（可按账户/日期/匹配状态筛选）" })
  @ApiOkResponse({ description: "流水分页" })
  async statements(@Query() query: ListStatementsQueryDto) {
    const { items, total } = await this.service.listStatements(query);
    return page(items, query.page, query.pageSize, total);
  }

  @Post("bank-statements/import")
  @RequirePermission("finance:cashier:write")
  @ApiOperation({ summary: "导入银行流水并自动匹配对账（金额/日期窗口）" })
  @ApiCreatedResponse({ description: "导入结果" })
  async importStatements(@Body() dto: ImportStatementsDto) {
    return ok(await this.service.importStatements(dto.rows));
  }

  @Post("bank-statements/auto-match")
  @RequirePermission("finance:cashier:write")
  @ApiOperation({ summary: "手动触发自动匹配对账" })
  @ApiOkResponse({ description: "匹配结果" })
  async autoMatch() {
    return ok({ matched: await this.service.autoMatch() });
  }

  @Get("cashier/daily-report")
  @RequirePermission("finance:cashier:read")
  @ApiOperation({ summary: "资金日报（账户余额 / 当日收支 / 红线状态）" })
  @ApiOkResponse({ description: "资金日报" })
  async dailyReport(@Query() query: DailyReportQueryDto) {
    return ok(await this.service.dailyReport(query.date));
  }

  @Get("cashier/journal")
  @RequirePermission("finance:cashier:read")
  @ApiOperation({ summary: "日记账（账户流水逐行滚存余额）" })
  @ApiOkResponse({ description: "日记账" })
  async journal(@Query() query: JournalQueryDto) {
    return ok(await this.service.journal(query.bankAccountId, query.from, query.to));
  }

  @Get("bills")
  @RequirePermission("finance:cashier:read")
  @ApiOperation({ summary: "票据列表" })
  @ApiOkResponse({ description: "票据列表" })
  async bills() {
    return ok(await this.service.listBills());
  }

  @Post("bills")
  @RequirePermission("finance:cashier:write")
  @ApiOperation({ summary: "登记票据" })
  @ApiCreatedResponse({ description: "登记成功" })
  async createBill(@Body() dto: CreateBillDto) {
    return ok(
      await this.service.createBill({
        ...dto,
        dueAt: dto.dueAt ?? null,
        counterparty: dto.counterparty ?? null,
        remark: dto.remark ?? null,
      })
    );
  }

  @Put("bills/:id/status")
  @RequirePermission("finance:cashier:write")
  @ApiOperation({ summary: "更新票据状态（背书/托收/过期）" })
  @ApiParam({ name: "id", description: "票据 id", example: 1 })
  @ApiOkResponse({ description: "更新结果" })
  async updateBill(@Param("id", ParseIntPipe) id: number, @Body() dto: UpdateBillStatusDto) {
    await this.service.updateBillStatus(id, dto.status, dto.remark ?? null);
    return ok({ updated: true });
  }
}
