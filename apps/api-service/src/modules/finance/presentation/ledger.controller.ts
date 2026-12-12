import { Body, Controller, Get, Inject, Post, Query, UseGuards } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Matches } from "class-validator";
import { LEDGER_SERVICE } from "../domain/accounting.ports";
import { PAYROLL_SERVICE, PERIOD_CLOSE_SERVICE } from "../domain/payroll.ports";
import { PayrollService, PeriodCloseService } from "../application/payroll.service";
import { LedgerService } from "../application/ledger.service";
import { ok } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission, CurrentUser, type AuthPrincipal } from "../../auth/index";
import { AccountBalanceVo, DetailLedgerVo, OpeningBalanceVo, ReportsVo } from "./finance.vo";

const PERIOD_PATTERN = /^\d{4}-\d{2}$/;
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

class PeriodQueryDto {
  @ApiProperty({ description: "期间（YYYY-MM）", example: "2026-12" })
  @IsString()
  @Matches(PERIOD_PATTERN, { message: "期间格式应为 YYYY-MM" })
  period!: string;
}

class LedgerQueryDto {
  @ApiProperty({ description: "科目 id", example: 2 })
  @Type(() => Number)
  @IsInt()
  accountId!: number;

  @ApiProperty({ description: "开始日期（YYYY-MM-DD）", example: "2026-12-01" })
  @IsString()
  from!: string;

  @ApiProperty({ description: "结束日期（YYYY-MM-DD）", example: "2026-12-31" })
  @IsString()
  to!: string;
}

class UpsertOpeningDto {
  @ApiProperty({ description: "期间（建账期 YYYY-MM）", example: "2026-01" })
  @IsString()
  @Matches(PERIOD_PATTERN)
  period!: string;

  @ApiProperty({ description: "科目 id", example: 2 })
  @Type(() => Number)
  @IsInt()
  accountId!: number;

  @ApiProperty({ description: "期初借方", example: "0.00" })
  @IsString()
  @Matches(AMOUNT_PATTERN)
  debitAmount!: string;

  @ApiProperty({ description: "期初贷方", example: "1000.00" })
  @IsString()
  @Matches(AMOUNT_PATTERN)
  creditAmount!: string;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  remark?: string | null;
}

@ApiTags("财务中心")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("finance")
export class FinanceLedgerController {
  constructor(
    @Inject(LEDGER_SERVICE) private readonly service: LedgerService,
    @Inject(PAYROLL_SERVICE) private readonly payroll: PayrollService,
    @Inject(PERIOD_CLOSE_SERVICE) private readonly periodClose: PeriodCloseService
  ) {}

  @Get("ledger/balances")
  @RequirePermission("finance:ledger:read")
  @ApiOperation({ summary: "科目余额表（期初/本期/期末）" })
  @ApiOkResponse({ description: "科目余额表", type: [AccountBalanceVo] })
  async balances(@Query() query: PeriodQueryDto) {
    return ok(await this.service.balances(query.period));
  }

  @Get("ledger/detail")
  @RequirePermission("finance:ledger:read")
  @ApiOperation({ summary: "明细账（按科目与日期区间，含逐行余额）" })
  @ApiOkResponse({ description: "明细账", type: DetailLedgerVo })
  async detail(@Query() query: LedgerQueryDto) {
    return ok(await this.service.detailLedger(query.accountId, query.from, query.to));
  }

  @Get("reports")
  @RequirePermission("finance:report:read")
  @ApiOperation({ summary: "三大报表（资产负债表/利润表/现金流量表）与勾稽校验" })
  @ApiOkResponse({ description: "报表", type: ReportsVo })
  async reports(@Query() query: PeriodQueryDto) {
    return ok(await this.service.reports(query.period));
  }

  @Get("payroll-pushes")
  @RequirePermission("finance:expense:read")
  @ApiOperation({ summary: "工资入账汇总（按期间）" })
  @ApiOkResponse({ description: "汇总记录" })
  async payrollPushes(@Query() query: PeriodQueryDto) {
    return ok(await this.payroll.findPush(query.period));
  }

  @Post("payroll-pushes")
  @RequirePermission("finance:expense:write")
  @ApiOperation({ summary: "接收月度工资汇总（幂等）：生成计提/发放/缴纳三张凭证草稿" })
  @ApiOkResponse({ description: "接收结果" })
  async receivePayroll(
    @Body()
    dto: {
      period: string;
      rows: { departmentName: string; gross: string; socialInsurance: string; tax: string }[];
    },
    @CurrentUser() user: AuthPrincipal
  ) {
    return ok(await this.payroll.receive({ ...dto, operatorId: user.userId }));
  }

  @Get("period-close")
  @RequirePermission("finance:report:read")
  @ApiOperation({ summary: "查询期间结账状态" })
  @ApiOkResponse({ description: "结账状态" })
  async periodStatus(@Query() query: PeriodQueryDto) {
    return ok(await this.periodClose.status(query.period));
  }

  @Post("period-close")
  @RequirePermission("finance:report:read")
  @ApiOperation({ summary: "期末结账（勾稽差超过资产 2% 阻断；结账后期间凭证锁定）" })
  @ApiOkResponse({ description: "结账结果" })
  async closePeriod(@Body() dto: PeriodQueryDto, @CurrentUser() user: AuthPrincipal) {
    return ok(await this.periodClose.close(dto.period, user.userId));
  }

  @Get("opening-balances")
  @RequirePermission("finance:opening:read")
  @ApiOperation({ summary: "期初余额列表" })
  @ApiOkResponse({ description: "期初余额列表", type: [OpeningBalanceVo] })
  async listOpening(@Query() query: PeriodQueryDto) {
    return ok(await this.service.listOpeningBalances(query.period));
  }

  @Post("opening-balances")
  @RequirePermission("finance:opening:write")
  @ApiOperation({ summary: "录入/更新期初余额（按科目 upsert）" })
  @ApiOkResponse({ description: "期初余额", type: OpeningBalanceVo })
  async upsertOpening(@Body() dto: UpsertOpeningDto) {
    return ok(await this.service.upsertOpeningBalance(dto));
  }
}
