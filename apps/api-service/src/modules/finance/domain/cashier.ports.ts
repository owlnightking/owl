import type { BankAccountType, BillStatus, PaymentDirection, PaymentOrderStatus } from "@owl/shared";

export interface BankAccountItem {
  id: number;
  name: string;
  type: BankAccountType;
  accountNo: string | null;
  bankName: string | null;
  minBalance: string;
  enabled: boolean;
  remark: string | null;
}

export interface PaymentOrderItem {
  id: number;
  direction: PaymentDirection;
  bankAccountId: number;
  bankAccountName: string;
  amount: string;
  counterparty: string | null;
  summary: string;
  approvalNo: string | null;
  status: PaymentOrderStatus;
  paidAt: string | null;
  occurredAt: string;
  remark: string | null;
  createdAt: string;
}

export interface StatementItem {
  id: number;
  bankAccountId: number;
  bankAccountName: string;
  occurredAt: string;
  direction: PaymentDirection;
  amount: string;
  counterparty: string | null;
  summary: string | null;
  matchedOrderId: number | null;
  matchedAt: string | null;
}

export interface BillItem {
  id: number;
  billNo: string;
  type: string;
  amount: string;
  counterparty: string | null;
  dueAt: string | null;
  status: BillStatus;
  remark: string | null;
}

export interface DailyReportAccountRow {
  bankAccountId: number;
  name: string;
  type: BankAccountType;
  opening: string;
  income: string;
  expense: string;
  balance: string;
  minBalance: string;
  redLineHit: boolean;
}

export interface CashierRepositoryPort {
  listAccounts(): Promise<BankAccountItem[]>;
  createAccount(input: Omit<BankAccountItem, "id">): Promise<BankAccountItem>;
  updateAccount(id: number, input: Partial<Omit<BankAccountItem, "id">>): Promise<boolean>;
  findAccount(id: number): Promise<BankAccountItem | null>;

  listOrders(query: {
    status?: string;
    page: number;
    pageSize: number;
  }): Promise<{ items: PaymentOrderItem[]; total: number }>;
  createOrder(input: {
    direction: PaymentDirection;
    bankAccountId: number;
    amount: string;
    counterparty?: string | null;
    summary: string;
    approvalNo?: string | null;
    occurredAt: string;
    remark?: string | null;
    operatorId: number | null;
  }): Promise<PaymentOrderItem>;
  findOrder(id: number): Promise<PaymentOrderItem | null>;
  /** 标记已付款：要求审批单号；返回 not_found / already_paid / ok */
  markPaid(id: number, paidAt: string, operatorId: number): Promise<"ok" | "not_found" | "already_paid">;

  listStatements(query: {
    bankAccountId?: number;
    from?: string;
    to?: string;
    matched?: boolean;
    page: number;
    pageSize: number;
  }): Promise<{ items: StatementItem[]; total: number }>;
  importStatements(
    rows: {
      bankAccountId: number;
      occurredAt: string;
      direction: PaymentDirection;
      amount: string;
      counterparty?: string | null;
      summary?: string | null;
    }[]
  ): Promise<number>;
  /** 自动匹配：未匹配流水 × 待付款单，同账户同方向同金额且日期相差不超过窗口天数 */
  autoMatch(windowDays: number): Promise<number>;
  /** 账户截至某日的资金变动（流水为准） */
  accountMovements(bankAccountId: number, before: string): Promise<{ income: string; expense: string }>;
  /** 某日各账户收支（含截至日前余额） */
  dailyMovements(date: string): Promise<{ bankAccountId: number; opening: string; income: string; expense: string }[]>;

  listBills(): Promise<BillItem[]>;
  createBill(input: Omit<BillItem, "id" | "status"> & { status?: BillStatus }): Promise<BillItem>;
  updateBillStatus(id: number, status: BillStatus, remark?: string | null): Promise<boolean>;
}

export const CASHIER_REPOSITORY = Symbol("CASHIER_REPOSITORY");
export const CASHIER_SERVICE = Symbol("CASHIER_SERVICE");
