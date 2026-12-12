import { describe, expect, it } from "vitest";
import {
  buildBalanceSheet,
  buildIncomeStatement,
  classifyCashFlow,
  closingAmounts,
  periodBounds,
  periodOf,
  toCents,
  fromCents,
  validateVoucherItems,
} from "./finance.logic";
import type { AccountBalanceRow } from "./accounting.ports";

const ZERO = "0.00";
const AMT_ONE = "1.00";
const AMT_NINE = "9.00";
const AMT_TEN = "10.00";
const AMT_FIFTY = "50.00";
const AMT_200 = "200.00";
const AMT_FORTY = "40.00";
const CODE_INVENTORY = "1405";
const NAME_INVENTORY = "库存商品";
const AMT_400 = "400.00";
const AMT_600 = "600.00";
const AMT_1000_ALIAS = "1000.00";
const AMT_1200 = "1200.00";
const AMT_1000 = "1000.00";
const NEG_TEXT = "-0.05";
const AMT_YUAN = "12.34";
const AMT_CENTS = 1234;
const NEG_CENTS = -5;
const INDEX_FIRST = 1;
const INDEX_SECOND = 2;
const INDEX_REVENUE = 4;
const INDEX_COST_ROW = 5;
const SUMMARY_A = "a";
const SUMMARY_B = "b";
const DATE_SAMPLE = "2026-12-10";
const PERIOD_DECEMBER = "2026-12";
const PERIOD_FEBRUARY = "2026-02";
const FROM_DECEMBER = "2026-12-01";
const TO_DECEMBER = "2026-12-31";
const FROM_FEBRUARY = "2026-02-01";
const TO_FEBRUARY = "2026-02-28";
const CODE_CASH = "1002";
const CODE_FIXED_ASSET = "1601";
const CODE_SHORT_LOAN = "2001";
const CODE_PAYABLE = "2201";
const CODE_CAPITAL = "3001";
const CODE_REVENUE = "5001";
const CODE_COST = "5401";
const NAME_CASH = "银行存款";
const NAME_PAYABLE = "应付账款";
const NAME_CAPITAL = "实收资本";
const NAME_REVENUE = "主营业务收入";
const NAME_COST = "主营业务成本";
const DIRECTION_DEBIT = "debit";
const DIRECTION_CREDIT = "credit";
const CATEGORY_ASSET = "asset";
const CATEGORY_LIABILITY = "liability";
const CATEGORY_EQUITY = "equity";
const CATEGORY_PROFIT = "profit";
const KIND_OPERATING = "operating";
const KIND_INVESTING = "investing";
const KIND_FINANCING = "financing";

const ROWS: AccountBalanceRow[] = [
  {
    accountId: INDEX_FIRST,
    code: CODE_CASH,
    name: NAME_CASH,
    direction: DIRECTION_DEBIT,
    category: CATEGORY_ASSET,
    openingDebit: AMT_400,
    openingCredit: ZERO,
    periodDebit: AMT_1000,
    periodCredit: AMT_400,
    closingDebit: AMT_1000,
    closingCredit: ZERO,
  },
  {
    accountId: INDEX_REVENUE,
    code: CODE_INVENTORY,
    name: NAME_INVENTORY,
    direction: DIRECTION_DEBIT,
    category: CATEGORY_ASSET,
    openingDebit: ZERO,
    openingCredit: ZERO,
    periodDebit: AMT_200,
    periodCredit: ZERO,
    closingDebit: AMT_200,
    closingCredit: ZERO,
  },
  {
    accountId: INDEX_SECOND,
    code: CODE_PAYABLE,
    name: NAME_PAYABLE,
    direction: DIRECTION_CREDIT,
    category: CATEGORY_LIABILITY,
    openingDebit: ZERO,
    openingCredit: ZERO,
    periodDebit: ZERO,
    periodCredit: AMT_200,
    closingDebit: ZERO,
    closingCredit: AMT_200,
  },
  {
    accountId: INDEX_FIRST + INDEX_SECOND,
    code: CODE_CAPITAL,
    name: NAME_CAPITAL,
    direction: DIRECTION_CREDIT,
    category: CATEGORY_EQUITY,
    openingDebit: ZERO,
    openingCredit: AMT_400,
    periodDebit: ZERO,
    periodCredit: ZERO,
    closingDebit: ZERO,
    closingCredit: AMT_400,
  },
  {
    accountId: INDEX_REVENUE,
    code: CODE_REVENUE,
    name: NAME_REVENUE,
    direction: DIRECTION_CREDIT,
    category: CATEGORY_PROFIT,
    openingDebit: ZERO,
    openingCredit: ZERO,
    periodDebit: ZERO,
    periodCredit: AMT_1000,
    closingDebit: ZERO,
    closingCredit: AMT_1000,
  },
  {
    accountId: INDEX_COST_ROW,
    code: CODE_COST,
    name: NAME_COST,
    direction: DIRECTION_DEBIT,
    category: CATEGORY_PROFIT,
    openingDebit: ZERO,
    openingCredit: ZERO,
    periodDebit: AMT_400,
    periodCredit: ZERO,
    closingDebit: AMT_400,
    closingCredit: ZERO,
  },
];

describe("finance.logic", () => {
  it("金额分转换单调精确", () => {
    expect(toCents(AMT_YUAN)).toBe(AMT_CENTS);
    expect(fromCents(AMT_CENTS)).toBe(AMT_YUAN);
    expect(fromCents(NEG_CENTS)).toBe(NEG_TEXT);
  });

  it("期间工具：periodOf 与 periodBounds", () => {
    expect(periodOf(DATE_SAMPLE)).toBe(PERIOD_DECEMBER);
    expect(periodBounds(PERIOD_DECEMBER)).toEqual({ from: FROM_DECEMBER, to: TO_DECEMBER });
    expect(periodBounds(PERIOD_FEBRUARY)).toEqual({ from: FROM_FEBRUARY, to: TO_FEBRUARY });
  });

  it("分录校验：同分录双边、少于两条、借贷不平", () => {
    expect(
      validateVoucherItems([
        { accountId: INDEX_FIRST, summary: SUMMARY_A, debitAmount: AMT_TEN, creditAmount: AMT_TEN },
        { accountId: INDEX_SECOND, summary: SUMMARY_B, debitAmount: ZERO, creditAmount: AMT_ONE },
      ])
    ).toContain("同时");
    expect(
      validateVoucherItems([{ accountId: INDEX_FIRST, summary: SUMMARY_A, debitAmount: AMT_TEN, creditAmount: ZERO }])
    ).toContain("两条");
    expect(
      validateVoucherItems([
        { accountId: INDEX_FIRST, summary: SUMMARY_A, debitAmount: AMT_TEN, creditAmount: ZERO },
        { accountId: INDEX_SECOND, summary: SUMMARY_B, debitAmount: ZERO, creditAmount: AMT_NINE },
      ])
    ).toContain("不平衡");
  });

  it("期末余额：借方科目负数余额落到贷方列", () => {
    expect(
      closingAmounts({
        direction: DIRECTION_DEBIT,
        openingDebit: ZERO,
        openingCredit: AMT_FIFTY,
        periodDebit: AMT_TEN,
        periodCredit: ZERO,
      })
    ).toEqual({ closingDebit: ZERO, closingCredit: AMT_FORTY });
  });

  it("现金流量分类：筹资优先于投资优先于经营", () => {
    expect(classifyCashFlow([CODE_REVENUE])).toBe(KIND_OPERATING);
    expect(classifyCashFlow([CODE_FIXED_ASSET])).toBe(KIND_INVESTING);
    expect(classifyCashFlow([CODE_SHORT_LOAN, CODE_FIXED_ASSET])).toBe(KIND_FINANCING);
  });

  it("资产负债表勾稽：资产 = 负债 + 权益", () => {
    const sheet = buildBalanceSheet(ROWS);
    expect(sheet.totalAssets).toBe(AMT_1200);
    expect(sheet.totalLiabilities).toBe(AMT_200);
    expect(sheet.totalEquity).toBe(AMT_1000_ALIAS);
    expect(sheet.checkDiff).toBe(ZERO);
  });

  it("利润表：净利润 = 收入 - 成本费用", () => {
    const income = buildIncomeStatement(ROWS);
    expect(income.totalRevenue).toBe(AMT_1000);
    expect(income.totalCostExpense).toBe(AMT_400);
    expect(income.netProfit).toBe(AMT_600);
  });
});
