import type { AccountCategory, AccountDirection, AuxType, VoucherSourceType, VoucherStatus } from "@owl/shared";

export interface AccountItem {
  id: number;
  code: string;
  name: string;
  parentId: number | null;
  direction: AccountDirection;
  category: AccountCategory;
  isLeaf: boolean;
  auxTypes: AuxType[];
  enabled: boolean;
  remark: string | null;
}

export interface AccountCreateInput {
  code: string;
  name: string;
  parentId: number | null;
  direction: AccountDirection;
  category: AccountCategory;
  auxTypes: AuxType[];
  remark?: string | null;
}

export interface AccountUpdateInput {
  name?: string;
  enabled?: boolean;
  auxTypes?: AuxType[];
  remark?: string | null;
}

export interface VoucherItemInput {
  accountId: number;
  summary: string;
  debitAmount: string;
  creditAmount: string;
  auxDepartmentName?: string | null;
  auxSupplierName?: string | null;
  auxCustomerName?: string | null;
  auxEmployeeId?: number | null;
  auxEmployeeName?: string | null;
}

export interface VoucherItemView extends VoucherItemInput {
  id: number;
  accountCode: string;
  accountName: string;
}

export interface VoucherCreateInput {
  voucherDate: string;
  items: VoucherItemInput[];
  remark?: string | null;
  sourceType: VoucherSourceType;
  sourceId?: string | null;
  preparedBy: number | null;
}

export interface VoucherView {
  id: number;
  voucherNo: string;
  voucherDate: string;
  period: string;
  status: VoucherStatus;
  sourceType: VoucherSourceType;
  sourceId: string | null;
  remark: string | null;
  preparedBy: number | null;
  preparedByName: string | null;
  auditedByName: string | null;
  auditedAt: string | null;
  postedByName: string | null;
  postedAt: string | null;
  reverseOfId: number | null;
  totalDebit: string;
  totalCredit: string;
  items: VoucherItemView[];
  createdAt: string;
}

export interface VoucherQuery {
  period?: string;
  status?: VoucherStatus;
  sourceType?: VoucherSourceType;
  keyword?: string;
  page: number;
  pageSize: number;
}

export interface VoucherTemplateItemInput {
  accountId: number;
  summary: string;
  direction: AccountDirection;
}

export interface VoucherTemplateView {
  id: number;
  name: string;
  remark: string | null;
  items: (VoucherTemplateItemInput & { accountCode: string; accountName: string })[];
}

export interface OpeningBalanceInput {
  accountId: number;
  debitAmount: string;
  creditAmount: string;
  remark?: string | null;
}

export interface OpeningBalanceView extends OpeningBalanceInput {
  id: number;
  accountCode: string;
  accountName: string;
}

/** 科目余额行（期初 + 本期 + 期末，按科目方向轧差） */
export interface AccountBalanceRow {
  accountId: number;
  code: string;
  name: string;
  direction: AccountDirection;
  category: AccountCategory;
  openingDebit: string;
  openingCredit: string;
  periodDebit: string;
  periodCredit: string;
  closingDebit: string;
  closingCredit: string;
}

export interface LedgerLine {
  voucherNo: string;
  voucherDate: string;
  summary: string;
  aux: string | null;
  debitAmount: string;
  creditAmount: string;
  balance: string;
}

export interface AccountingRepositoryPort {
  listAccounts(): Promise<AccountItem[]>;
  findAccount(id: number): Promise<AccountItem | null>;
  findAccountByCode(code: string): Promise<AccountItem | null>;
  createAccount(input: AccountCreateInput): Promise<AccountItem>;
  updateAccount(id: number, input: AccountUpdateInput): Promise<boolean>;
  /** 该科目是否已有分录或期初余额占用（占用中禁止改结构） */
  isAccountUsed(accountId: number): Promise<boolean>;

  listVouchers(query: VoucherQuery): Promise<{ items: VoucherView[]; total: number }>;
  findVoucher(id: number): Promise<VoucherView | null>;
  createVoucher(input: VoucherCreateInput, voucherNo: string): Promise<VoucherView>;
  updateVoucher(id: number, input: VoucherCreateInput): Promise<boolean>;
  /** 状态流转：draft→audited→posted；posted→reversed 时写入红冲凭证 */
  transitionVoucher(
    id: number,
    action: "audit" | "post" | "reverse",
    operatorId: number,
    reverse?: { voucherNo: string; items: VoucherItemInput[]; remark: string }
  ): Promise<boolean>;
  /** 同期凭证号是否已存在（防并发重号） */
  voucherNoExists(voucherNo: string): Promise<boolean>;

  listTemplates(): Promise<VoucherTemplateView[]>;
  createTemplate(input: {
    name: string;
    remark?: string | null;
    items: VoucherTemplateItemInput[];
  }): Promise<VoucherTemplateView>;
  deleteTemplate(id: number): Promise<boolean>;

  listOpeningBalances(period: string): Promise<OpeningBalanceView[]>;
  upsertOpeningBalance(input: OpeningBalanceInput & { period: string }): Promise<OpeningBalanceView>;
  /** 科目余额表数据：期初、本期发生、期末（posted + 期初） */
  fetchAccountBalances(period: string): Promise<
    {
      account: AccountItem;
      openingDebit: string;
      openingCredit: string;
      periodDebit: string;
      periodCredit: string;
    }[]
  >;
  /** 明细账分录（按时间正序） */
  fetchLedgerLines(
    accountId: number,
    from: string,
    to: string
  ): Promise<{
    account: AccountItem;
    openingBalance: string;
    lines: {
      voucherNo: string;
      voucherDate: string;
      summary: string;
      aux: string | null;
      debitAmount: string;
      creditAmount: string;
    }[];
  } | null>;
  /** 现金类科目在期间内的分录（含对方科目），用于现金流量表 */
  fetchCashLines(
    cashAccountIds: number[],
    from: string,
    to: string
  ): Promise<
    {
      cashAccountId: number;
      cashAccountCode: string;
      voucherNo: string;
      debitAmount: string;
      creditAmount: string;
      counterpartCodes: string[];
    }[]
  >;
  /** 期间是否已结账（结账后凭证不可创建/修改/流转） */
  isPeriodClosed(period: string): Promise<boolean>;
  userNames(ids: number[]): Promise<Map<number, string>>;
}

export const ACCOUNTING_REPOSITORY = Symbol("ACCOUNTING_REPOSITORY");
export const ACCOUNT_SERVICE = Symbol("ACCOUNT_SERVICE");
export const VOUCHER_SERVICE = Symbol("VOUCHER_SERVICE");
export const LEDGER_SERVICE = Symbol("LEDGER_SERVICE");
