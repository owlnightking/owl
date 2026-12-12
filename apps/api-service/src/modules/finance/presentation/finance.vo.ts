import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { PageMetaVo } from "../../../common/response/page.vo";

export class AccountVo {
  @ApiProperty({ description: "科目 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "科目编码", example: "1002" })
  code!: string;

  @ApiProperty({ description: "科目名称", example: "银行存款" })
  name!: string;

  @ApiProperty({ description: "上级科目 id", nullable: true, example: 10 })
  parentId!: number | null;

  @ApiProperty({ description: "余额方向", enum: ["debit", "credit"], example: "debit" })
  direction!: string;

  @ApiProperty({ description: "类别", enum: ["asset", "liability", "equity", "cost", "profit"], example: "asset" })
  category!: string;

  @ApiProperty({ description: "是否明细科目（可入账）", example: true })
  isLeaf!: boolean;

  @ApiProperty({ description: "辅助核算类型", example: ["department"], type: [String] })
  auxTypes!: string[];

  @ApiProperty({ description: "是否启用", example: true })
  enabled!: boolean;

  @ApiProperty({ description: "备注", nullable: true })
  remark!: string | null;
}

export class AccountTreeNodeVo extends AccountVo {
  @ApiProperty({ description: "下级科目", type: [AccountVo] })
  children!: AccountVo[];
}

export class VoucherItemVo {
  @ApiProperty({ description: "分录 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "科目 id", example: 2 })
  accountId!: number;

  @ApiProperty({ description: "科目编码", example: "1002" })
  accountCode!: string;

  @ApiProperty({ description: "科目名称", example: "银行存款" })
  accountName!: string;

  @ApiProperty({ description: "摘要", example: "收到货款" })
  summary!: string;

  @ApiProperty({ description: "借方金额", example: "1000.00" })
  debitAmount!: string;

  @ApiProperty({ description: "贷方金额", example: "0.00" })
  creditAmount!: string;

  @ApiProperty({ description: "辅助核算-部门", nullable: true })
  auxDepartmentName!: string | null;

  @ApiProperty({ description: "辅助核算-供应商", nullable: true })
  auxSupplierName!: string | null;

  @ApiProperty({ description: "辅助核算-客户", nullable: true })
  auxCustomerName!: string | null;

  @ApiProperty({ description: "辅助核算-员工 id", nullable: true })
  auxEmployeeId!: number | null;

  @ApiProperty({ description: "辅助核算-员工姓名", nullable: true })
  auxEmployeeName!: string | null;
}

export class VoucherVo {
  @ApiProperty({ description: "凭证 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "凭证号", example: "V202612-001" })
  voucherNo!: string;

  @ApiProperty({ description: "凭证日期", example: "2026-12-10" })
  voucherDate!: string;

  @ApiProperty({ description: "期间", example: "2026-12" })
  period!: string;

  @ApiProperty({ description: "状态", enum: ["draft", "audited", "posted", "reversed"], example: "draft" })
  status!: string;

  @ApiProperty({
    description: "来源",
    enum: ["manual", "template", "expense", "payroll", "opening"],
    example: "manual",
  })
  sourceType!: string;

  @ApiProperty({ description: "来源单据 id", nullable: true })
  sourceId!: string | null;

  @ApiProperty({ description: "备注", nullable: true })
  remark!: string | null;

  @ApiProperty({ description: "制单人 id", nullable: true })
  preparedBy!: number | null;

  @ApiProperty({ description: "制单人姓名", nullable: true })
  preparedByName!: string | null;

  @ApiProperty({ description: "审核人姓名", nullable: true })
  auditedByName!: string | null;

  @ApiProperty({ description: "审核时间", nullable: true })
  auditedAt!: string | null;

  @ApiProperty({ description: "记账人姓名", nullable: true })
  postedByName!: string | null;

  @ApiProperty({ description: "记账时间", nullable: true })
  postedAt!: string | null;

  @ApiProperty({ description: "被红冲的原凭证 id（本凭证是红冲凭证时有值）", nullable: true })
  reverseOfId!: number | null;

  @ApiProperty({ description: "借方合计", example: "1000.00" })
  totalDebit!: string;

  @ApiProperty({ description: "贷方合计", example: "1000.00" })
  totalCredit!: string;

  @ApiProperty({ description: "分录", type: [VoucherItemVo] })
  items!: VoucherItemVo[];

  @ApiProperty({ description: "创建时间", example: "2026-12-10T10:00:00.000Z" })
  createdAt!: string;
}

export class VoucherPageVo extends PageMetaVo {
  @ApiProperty({ description: "凭证列表", type: [VoucherVo] })
  list!: VoucherVo[];
}

export class VoucherTemplateItemVo {
  @ApiProperty({ description: "科目 id", example: 2 })
  accountId!: number;

  @ApiProperty({ description: "科目编码", example: "1002" })
  accountCode!: string;

  @ApiProperty({ description: "科目名称", example: "银行存款" })
  accountName!: string;

  @ApiProperty({ description: "摘要", example: "收货款" })
  summary!: string;

  @ApiProperty({ description: "方向", enum: ["debit", "credit"], example: "debit" })
  direction!: string;
}

export class VoucherTemplateVo {
  @ApiProperty({ description: "模板 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "模板名称", example: "收款-货款" })
  name!: string;

  @ApiProperty({ description: "备注", nullable: true })
  remark!: string | null;

  @ApiProperty({ description: "模板分录", type: [VoucherTemplateItemVo] })
  items!: VoucherTemplateItemVo[];
}

export class AccountBalanceVo {
  @ApiProperty({ description: "科目 id", example: 2 })
  accountId!: number;

  @ApiProperty({ description: "科目编码", example: "1002" })
  code!: string;

  @ApiProperty({ description: "科目名称", example: "银行存款" })
  name!: string;

  @ApiProperty({ description: "余额方向", enum: ["debit", "credit"] })
  direction!: string;

  @ApiProperty({ description: "类别", enum: ["asset", "liability", "equity", "cost", "profit"] })
  category!: string;

  @ApiProperty({ description: "期初借方", example: "0.00" })
  openingDebit!: string;

  @ApiProperty({ description: "期初贷方", example: "0.00" })
  openingCredit!: string;

  @ApiProperty({ description: "本期借方发生", example: "1000.00" })
  periodDebit!: string;

  @ApiProperty({ description: "本期贷方发生", example: "0.00" })
  periodCredit!: string;

  @ApiProperty({ description: "期末借方", example: "1000.00" })
  closingDebit!: string;

  @ApiProperty({ description: "期末贷方", example: "0.00" })
  closingCredit!: string;
}

export class LedgerLineVo {
  @ApiProperty({ description: "凭证号", example: "V202612-001" })
  voucherNo!: string;

  @ApiProperty({ description: "凭证日期", example: "2026-12-10" })
  voucherDate!: string;

  @ApiProperty({ description: "摘要", example: "收到货款" })
  summary!: string;

  @ApiProperty({ description: "辅助核算", nullable: true })
  aux!: string | null;

  @ApiProperty({ description: "借方金额", example: "1000.00" })
  debitAmount!: string;

  @ApiProperty({ description: "贷方金额", example: "0.00" })
  creditAmount!: string;

  @ApiProperty({ description: "余额", example: "1000.00" })
  balance!: string;
}

export class DetailLedgerVo {
  @ApiProperty({ description: "科目 id", example: 2 })
  accountId!: number;

  @ApiProperty({ description: "科目编码", example: "1002" })
  accountCode!: string;

  @ApiProperty({ description: "科目名称", example: "银行存款" })
  accountName!: string;

  @ApiProperty({ description: "期初余额", example: "0.00" })
  openingBalance!: string;

  @ApiProperty({ description: "明细行", type: [LedgerLineVo] })
  lines!: LedgerLineVo[];

  @ApiProperty({ description: "期末余额", example: "1000.00" })
  closingBalance!: string;
}

export class ReportLineVo {
  @ApiProperty({ description: "科目编码", example: "1002" })
  code!: string;

  @ApiProperty({ description: "科目名称", example: "银行存款" })
  name!: string;

  @ApiProperty({ description: "金额", example: "1000.00" })
  amount!: string;
}

export class BalanceSheetVo {
  @ApiProperty({ description: "资产合计", example: "1000.00" })
  totalAssets!: string;

  @ApiProperty({ description: "负债合计", example: "0.00" })
  totalLiabilities!: string;

  @ApiProperty({ description: "权益合计", example: "1000.00" })
  totalEquity!: string;

  @ApiProperty({ description: "勾稽差（资产-负债-权益，应为 0.00）", example: "0.00" })
  checkDiff!: string;

  @ApiProperty({ description: "资产类科目", type: [ReportLineVo] })
  assetLines!: ReportLineVo[];

  @ApiProperty({ description: "负债类科目", type: [ReportLineVo] })
  liabilityLines!: ReportLineVo[];

  @ApiProperty({ description: "权益类科目", type: [ReportLineVo] })
  equityLines!: ReportLineVo[];
}

export class IncomeStatementVo {
  @ApiProperty({ description: "收入合计", example: "1000.00" })
  totalRevenue!: string;

  @ApiProperty({ description: "成本费用合计", example: "600.00" })
  totalCostExpense!: string;

  @ApiProperty({ description: "净利润", example: "400.00" })
  netProfit!: string;

  @ApiProperty({ description: "损益类科目明细", type: [ReportLineVo] })
  lines!: ReportLineVo[];
}

export class CashFlowVo {
  @ApiProperty({ description: "经营活动净额", example: "300.00" })
  operating!: string;

  @ApiProperty({ description: "投资活动净额", example: "-100.00" })
  investing!: string;

  @ApiProperty({ description: "筹资活动净额", example: "0.00" })
  financing!: string;

  @ApiProperty({ description: "现金净增加额", example: "200.00" })
  netIncrease!: string;
}

export class ReportsVo {
  @ApiProperty({ description: "资产负债表", type: BalanceSheetVo })
  balanceSheet!: BalanceSheetVo;

  @ApiProperty({ description: "利润表", type: IncomeStatementVo })
  incomeStatement!: IncomeStatementVo;

  @ApiProperty({ description: "现金流量表（按现金科目对方科目分类的简化口径）", type: CashFlowVo })
  cashFlow!: CashFlowVo;

  @ApiProperty({ description: "勾稽校验", example: { balanceSheetDiff: "0.00", profitDiff: "0.00" } })
  check!: { balanceSheetDiff: string; profitDiff: string };
}

export class OpeningBalanceVo {
  @ApiProperty({ description: "记录 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "科目 id", example: 2 })
  accountId!: number;

  @ApiProperty({ description: "科目编码", example: "1002" })
  accountCode!: string;

  @ApiProperty({ description: "科目名称", example: "银行存款" })
  accountName!: string;

  @ApiProperty({ description: "期初借方", example: "0.00" })
  debitAmount!: string;

  @ApiProperty({ description: "期初贷方", example: "0.00" })
  creditAmount!: string;

  @ApiPropertyOptional({ description: "备注" })
  remark?: string | null;
}
