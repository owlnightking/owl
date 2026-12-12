import type { AccountBalanceRow, AccountItem } from "./accounting.ports";

const CENTS_PER_UNIT = 100;
const MONTHS_PER_YEAR = 12;
const MONTH_MIN = 1;
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;

/** 金额以字符串表达（两位小数），内部按「分」计算避免浮点误差 */
export function toCents(value: string | number): number {
  return Math.round(Number(value) * CENTS_PER_UNIT);
}

export function fromCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const yuan = Math.floor(abs / CENTS_PER_UNIT);
  const frac = abs % CENTS_PER_UNIT;
  return `${sign}${yuan}.${String(frac).padStart(2, "0")}`;
}

export function periodOf(date: string): string {
  return date.slice(0, 7);
}

export function periodBounds(period: string): { from: string; to: string } {
  const [year, month] = period.split("-").map(Number);
  const from = `${period}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const to = `${period}-${String(lastDay).padStart(2, "0")}`;
  return { from, to };
}

export function assertPeriod(period: string): void {
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  if (!match) throw new Error("期间格式应为 YYYY-MM");
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < YEAR_MIN || year > YEAR_MAX || month < MONTH_MIN || month > MONTHS_PER_YEAR) {
    throw new Error("期间取值不合法");
  }
}

export interface ItemCheckInput {
  debitAmount: string;
  creditAmount: string;
  summary: string;
  accountId: number;
}

/** 凭证分录校验：至少两行、每行单边、金额为正、借贷合计相等 */
export function validateVoucherItems(items: ItemCheckInput[]): string | null {
  if (items.length < 2) return "凭证至少需要两条分录";
  let debit = 0;
  let credit = 0;
  for (const item of items) {
    const d = toCents(item.debitAmount);
    const c = toCents(item.creditAmount);
    if (d < 0 || c < 0) return "金额不能为负数";
    if (d > 0 && c > 0) return "同一分录不能同时有借方和贷方金额";
    if (d === 0 && c === 0) return "分录金额不能为零";
    if (item.summary.trim() === "") return "分录摘要不能为空";
    debit += d;
    credit += c;
  }
  if (debit !== credit) return "借贷不平衡：借方合计必须等于贷方合计";
  return null;
}

/** 期末余额轧差：借方科目余额 = 借-贷，贷方科目余额 = 贷-借；返回借/贷两列展示值 */
export function closingAmounts(row: {
  direction: string;
  openingDebit: string;
  openingCredit: string;
  periodDebit: string;
  periodCredit: string;
}): { closingDebit: string; closingCredit: string } {
  const net =
    toCents(row.openingDebit) - toCents(row.openingCredit) + toCents(row.periodDebit) - toCents(row.periodCredit);
  if (row.direction === "debit") {
    return net >= 0
      ? { closingDebit: fromCents(net), closingCredit: "0.00" }
      : { closingDebit: "0.00", closingCredit: fromCents(-net) };
  }
  return net <= 0
    ? { closingDebit: "0.00", closingCredit: fromCents(-net) }
    : { closingDebit: fromCents(net), closingCredit: "0.00" };
}

/** 现金流量分类：对方科目代码前缀 → 投资 / 筹资 / 经营 */
export function classifyCashFlow(counterpartCodes: string[]): "operating" | "investing" | "financing" {
  const INVESTING_PREFIXES = ["15", "16", "17"];
  const FINANCING_PREFIXES = ["20", "25", "30", "2231", "2232"];
  if (counterpartCodes.some((code) => FINANCING_PREFIXES.some((p) => code.startsWith(p)))) return "financing";
  if (counterpartCodes.some((code) => INVESTING_PREFIXES.some((p) => code.startsWith(p)))) return "investing";
  return "operating";
}

export interface IncomeStatementView {
  totalRevenue: string;
  totalCostExpense: string;
  netProfit: string;
  lines: { code: string; name: string; amount: string }[];
}

/** 利润表：损益类科目本期发生额（收入贷方净额为正，成本费用借方净额为正） */
export function buildIncomeStatement(rows: AccountBalanceRow[]): IncomeStatementView {
  const lines: { code: string; name: string; amount: string }[] = [];
  let totalRevenue = 0;
  let totalCostExpense = 0;
  for (const row of rows) {
    if (row.category !== "profit") continue;
    const net = toCents(row.periodDebit) - toCents(row.periodCredit);
    // 收入类科目（贷方净额为正）与成本费用类（借方净额为正）统一按「本期净额绝对值」列示
    const isIncome = net < 0 || row.code.startsWith("50") || row.code.startsWith("51") || row.code.startsWith("53");
    const amountCents = isIncome ? -net : net;
    lines.push({ code: row.code, name: row.name, amount: fromCents(amountCents) });
    if (isIncome) totalRevenue += amountCents;
    else totalCostExpense += amountCents;
  }
  return {
    totalRevenue: fromCents(totalRevenue),
    totalCostExpense: fromCents(totalCostExpense),
    netProfit: fromCents(totalRevenue - totalCostExpense),
    lines,
  };
}

export interface BalanceSheetView {
  totalAssets: string;
  totalLiabilities: string;
  totalEquity: string;
  /** 资产 - 负债 - 权益，应为 0.00 */
  checkDiff: string;
  assetLines: { code: string; name: string; amount: string }[];
  liabilityLines: { code: string; name: string; amount: string }[];
  equityLines: { code: string; name: string; amount: string }[];
}

/** 资产负债表：按科目期末余额（借方列或贷方列）归类，勾稽差 = 资产-负债-权益 */
export function buildBalanceSheet(rows: AccountBalanceRow[]): BalanceSheetView {
  const assetLines: { code: string; name: string; amount: string }[] = [];
  const liabilityLines: { code: string; name: string; amount: string }[] = [];
  const equityLines: { code: string; name: string; amount: string }[] = [];
  let totalAssets = 0;
  let totalLiabilities = 0;
  let totalEquity = 0;
  for (const row of rows) {
    const closingCents =
      row.category === "asset" || row.category === "cost"
        ? toCents(row.closingDebit) - toCents(row.closingCredit)
        : toCents(row.closingCredit) - toCents(row.closingDebit);
    if (closingCents === 0 && row.category !== "equity") continue;
    const amount = fromCents(Math.abs(closingCents));
    if (row.category === "asset") {
      assetLines.push({ code: row.code, name: row.name, amount });
      totalAssets += closingCents;
    } else if (row.category === "liability") {
      liabilityLines.push({ code: row.code, name: row.name, amount });
      totalLiabilities += closingCents;
    } else if (row.category === "equity") {
      equityLines.push({ code: row.code, name: row.name, amount });
      totalEquity += closingCents;
    }
  }
  // 未结转前把损益类净额作为「本年累计利润」计入权益侧，保证 勾稽（资产 = 负债 + 权益）
  let profitNet = 0;
  for (const row of rows) {
    if (row.category !== "profit") continue;
    profitNet += toCents(row.periodCredit) - toCents(row.periodDebit);
    profitNet += toCents(row.openingCredit) - toCents(row.openingDebit);
  }
  if (profitNet !== 0) {
    equityLines.push({ code: "-", name: "本年累计利润（损益结转前自动计）", amount: fromCents(profitNet) });
    totalEquity += profitNet;
  }
  return {
    totalAssets: fromCents(totalAssets),
    totalLiabilities: fromCents(totalLiabilities),
    totalEquity: fromCents(totalEquity),
    checkDiff: fromCents(totalAssets - totalLiabilities - totalEquity),
    assetLines,
    liabilityLines,
    equityLines,
  };
}

export interface CashFlowView {
  operating: string;
  investing: string;
  financing: string;
  netIncrease: string;
}

export function buildCashFlow(
  lines: {
    debitAmount: string;
    creditAmount: string;
    counterpartCodes: string[];
  }[]
): CashFlowView {
  let operating = 0;
  let investing = 0;
  let financing = 0;
  for (const line of lines) {
    const net = toCents(line.debitAmount) - toCents(line.creditAmount);
    const kind = classifyCashFlow(line.counterpartCodes);
    if (kind === "investing") investing += net;
    else if (kind === "financing") financing += net;
    else operating += net;
  }
  return {
    operating: fromCents(operating),
    investing: fromCents(investing),
    financing: fromCents(financing),
    netIncrease: fromCents(operating + investing + financing),
  };
}

/** 科目树组装：按 code 排序挂 children */
export function buildAccountTree(flat: AccountItem[]): (AccountItem & { children: AccountItem[] })[] {
  const byId = new Map<number, AccountItem & { children: AccountItem[] }>();
  for (const item of flat) byId.set(item.id, { ...item, children: [] });
  const roots: (AccountItem & { children: AccountItem[] })[] = [];
  for (const node of byId.values()) {
    if (node.parentId !== null && byId.has(node.parentId)) {
      byId.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  roots.sort((a, b) => a.code.localeCompare(b.code));
  return roots;
}
