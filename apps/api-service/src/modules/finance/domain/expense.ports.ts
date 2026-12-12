export interface ExpenseClaimItem {
  id: number;
  claimNo: string;
  userId: number;
  userName: string;
  accountId: number;
  accountCode: string;
  accountName: string;
  amount: string;
  summary: string;
  status: "draft" | "approved" | "paid" | "rejected";
  approvalNo: string | null;
  invoiceNos: string[];
  fileIds: number[];
  loanId: number | null;
  loanWriteOff: string;
  paymentOrderId: number | null;
  voucherId: number | null;
  occurredAt: string;
  remark: string | null;
  createdAt: string;
}

export interface LoanItem {
  id: number;
  userId: number;
  userName: string;
  amount: string;
  loanDate: string;
  status: "outstanding" | "cleared";
  writeOffAmount: string;
  approvalNo: string | null;
  remark: string | null;
  createdAt: string;
}

export interface ExpenseClaimCreateInput {
  userId: number;
  accountId: number;
  amount: string;
  summary: string;
  approvalNo?: string | null;
  invoiceNos?: string[];
  fileIds?: number[];
  loanId?: number | null;
  occurredAt: string;
  remark?: string | null;
  operatorId: number | null;
  /** 预留飞书审批导入：同 sourceId 幂等跳过 */
  importSourceId?: string | null;
}

export interface PayClaimInput {
  claimId: number;
  bankAccountId: number;
  paidAt: string;
  operatorId: number;
}

export interface LoanCreateInput {
  userId: number;
  amount: string;
  loanDate: string;
  approvalNo?: string | null;
  remark?: string | null;
  operatorId: number | null;
}

export interface ExpenseRepositoryPort {
  listClaims(query: {
    status?: string;
    keyword?: string;
    page: number;
    pageSize: number;
  }): Promise<{ items: ExpenseClaimItem[]; total: number }>;
  findClaim(id: number): Promise<ExpenseClaimItem | null>;
  findClaimBySource(importSourceId: string): Promise<ExpenseClaimItem | null>;
  createClaim(input: ExpenseClaimCreateInput, claimNo: string): Promise<ExpenseClaimItem>;
  transitionClaim(
    id: number,
    action: "approve" | "reject" | "pay",
    extra?: { paymentOrderId?: number; voucherId?: number; loanWriteOff?: string }
  ): Promise<"ok" | "not_found" | "bad_state">;
  userExists(userId: number): Promise<boolean>;
  findLoan(id: number): Promise<LoanItem | null>;
  listLoans(userId?: number): Promise<LoanItem[]>;
  createLoan(input: LoanCreateInput): Promise<LoanItem>;
  /** 累计核销额，超过借款金额自动置 cleared */
  accumulateLoanWriteOff(loanId: number, amount: string): Promise<void>;
  claimNoExists(claimNo: string): Promise<boolean>;
}

export const EXPENSE_REPOSITORY = Symbol("EXPENSE_REPOSITORY");
export const EXPENSE_SERVICE = Symbol("EXPENSE_SERVICE");
