import { describe, expect, it, vi } from "vitest";
import { BadRequestException } from "@nestjs/common";
import { ExpenseService } from "./expense.service";
import type { AccountingRepositoryPort } from "../domain/accounting.ports";
import type { CashierRepositoryPort } from "../domain/cashier.ports";
import type { ExpenseClaimItem, ExpenseRepositoryPort } from "../domain/expense.ports";
import type { VoucherService } from "./voucher.service";

const CLAIM_ID = 1;
const OPERATOR_ID = 1;
const PAID_DATE = "2026-12-12";
const AMOUNT_TEXT = "800.00";
const CLAIM_NO = "B202612-001";
const CODE_EXPENSE = "5602";
const CODE_BANK = "1002";
const PAY_ORDER_ID = 9;
const VOUCHER_ID = 77;
const ACCOUNT_ID = 45;
const CASH_ACCOUNT_ID = 2;
const BANK_ACCOUNT_ID = 1;

function makeClaim(overrides: Partial<ExpenseClaimItem> = {}): ExpenseClaimItem {
  return {
    id: CLAIM_ID,
    claimNo: CLAIM_NO,
    userId: 404,
    userName: "Michael",
    accountId: ACCOUNT_ID,
    accountCode: CODE_EXPENSE,
    accountName: "管理费用",
    amount: AMOUNT_TEXT,
    summary: "差旅报销",
    status: "approved",
    approvalNo: "AP1",
    invoiceNos: [],
    fileIds: [],
    loanId: null,
    loanWriteOff: "0.00",
    paymentOrderId: null,
    voucherId: null,
    occurredAt: "2026-12-12T00:00:00.000Z",
    remark: null,
    createdAt: "2026-12-12T00:00:00.000Z",
    ...overrides,
  };
}

function makeRepos() {
  const expense: ExpenseRepositoryPort = {
    listClaims: vi.fn(async () => ({ items: [], total: 0 })),
    findClaim: vi.fn(async () => makeClaim()),
    findClaimBySource: vi.fn(async () => null),
    createClaim: vi.fn(async () => makeClaim({ status: "draft" })),
    transitionClaim: vi.fn(async () => "ok" as const),
    userExists: vi.fn(async () => true),
    findLoan: vi.fn(async () => null),
    listLoans: vi.fn(async () => []),
    createLoan: vi.fn(),
    accumulateLoanWriteOff: vi.fn(async () => undefined),
    claimNoExists: vi.fn(async () => false),
  };
  const accounting = {
    findAccount: vi.fn(async () => ({
      id: ACCOUNT_ID,
      code: CODE_EXPENSE,
      name: "管理费用",
      parentId: null,
      direction: "debit",
      category: "profit",
      isLeaf: true,
      auxTypes: [],
      enabled: true,
      remark: null,
    })),
    findAccountByCode: vi.fn(async () => ({
      id: CASH_ACCOUNT_ID,
      code: CODE_BANK,
      name: "银行存款",
      parentId: null,
      direction: "debit",
      category: "asset",
      isLeaf: true,
      auxTypes: [],
      enabled: true,
      remark: null,
    })),
    listAccounts: vi.fn(async () => []),
    createAccount: vi.fn(),
    updateAccount: vi.fn(),
    isAccountUsed: vi.fn(),
    listVouchers: vi.fn(),
    findVoucher: vi.fn(),
    createVoucher: vi.fn(),
    updateVoucher: vi.fn(),
    transitionVoucher: vi.fn(),
    voucherNoExists: vi.fn(),
    listTemplates: vi.fn(),
    createTemplate: vi.fn(),
    deleteTemplate: vi.fn(),
    listOpeningBalances: vi.fn(),
    upsertOpeningBalance: vi.fn(),
    fetchAccountBalances: vi.fn(),
    fetchLedgerLines: vi.fn(),
    fetchCashLines: vi.fn(),
    userNames: vi.fn(async () => new Map()),
  } as unknown as AccountingRepositoryPort;
  const cashier = {
    findAccount: vi.fn(async () => ({
      id: BANK_ACCOUNT_ID,
      name: "工行",
      type: "bank" as const,
      accountNo: null,
      bankName: null,
      minBalance: "0.00",
      enabled: true,
      remark: null,
    })),
    createOrder: vi.fn(async () => ({
      id: 9,
      direction: "out" as const,
      bankAccountId: BANK_ACCOUNT_ID,
      bankAccountName: "工行",
      amount: AMOUNT_TEXT,
      counterparty: null,
      summary: "x",
      approvalNo: "AP1",
      status: "paid" as const,
      paidAt: null,
      occurredAt: "2026-12-12T00:00:00.000Z",
      remark: null,
      createdAt: "2026-12-12T00:00:00.000Z",
    })),
    markPaid: vi.fn(async () => "ok" as const),
    listAccounts: vi.fn(),
    updateAccount: vi.fn(),
    listOrders: vi.fn(),
    findOrder: vi.fn(),
    listStatements: vi.fn(),
    importStatements: vi.fn(),
    autoMatch: vi.fn(),
    accountMovements: vi.fn(async () => ({ income: "0.00", expense: "0.00" })),
    dailyMovements: vi.fn(),
    listBills: vi.fn(),
    createBill: vi.fn(),
    updateBillStatus: vi.fn(),
  } as unknown as CashierRepositoryPort;
  const vouchers = {
    create: vi.fn(async () => ({ id: VOUCHER_ID })),
  } as unknown as VoucherService;
  return { expense, accounting, cashier, vouchers };
}

describe("ExpenseService.pay", () => {
  it("成功路径：生成付款单与凭证并置已付款", async () => {
    const { expense, accounting, cashier, vouchers } = makeRepos();
    const service = new ExpenseService(expense, accounting, cashier, vouchers);
    const result = await service.pay({
      claimId: CLAIM_ID,
      bankAccountId: BANK_ACCOUNT_ID,
      paidAt: PAID_DATE,
      operatorId: OPERATOR_ID,
    });
    expect(result).toEqual({ paymentOrderId: PAY_ORDER_ID, voucherId: VOUCHER_ID });
    expect(vouchers.create).toHaveBeenCalledTimes(1);
    expect(cashier.markPaid).toHaveBeenCalledTimes(1);
  });

  it("失败路径：无飞书审批单号不能付款", async () => {
    const { expense, accounting, cashier, vouchers } = makeRepos();
    expense.findClaim = vi.fn(async () => makeClaim({ approvalNo: null }));
    const service = new ExpenseService(expense, accounting, cashier, vouchers);
    await expect(
      service.pay({ claimId: CLAIM_ID, bankAccountId: BANK_ACCOUNT_ID, paidAt: PAID_DATE, operatorId: OPERATOR_ID })
    ).rejects.toThrow("审批单号");
    expect(vouchers.create).not.toHaveBeenCalled();
  });

  it("失败路径：草稿不能付款", async () => {
    const { expense, accounting, cashier, vouchers } = makeRepos();
    expense.findClaim = vi.fn(async () => makeClaim({ status: "draft" }));
    const service = new ExpenseService(expense, accounting, cashier, vouchers);
    await expect(
      service.pay({ claimId: CLAIM_ID, bankAccountId: BANK_ACCOUNT_ID, paidAt: PAID_DATE, operatorId: OPERATOR_ID })
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe("ExpenseService.createClaim", () => {
  it("飞书导入幂等：同 importSourceId 跳过", async () => {
    const { expense, accounting, cashier, vouchers } = makeRepos();
    expense.findClaimBySource = vi.fn(async () => makeClaim());
    const service = new ExpenseService(expense, accounting, cashier, vouchers);
    const result = await service.createClaim({
      userId: 404,
      accountId: ACCOUNT_ID,
      amount: AMOUNT_TEXT,
      summary: "导入单",
      occurredAt: PAID_DATE,
      operatorId: OPERATOR_ID,
      importSourceId: "src-1",
    });
    expect(result).toBe("duplicate_source");
    expect(expense.createClaim).not.toHaveBeenCalled();
  });
});
