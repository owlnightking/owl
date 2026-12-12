import { describe, expect, it, vi } from "vitest";
import { BadRequestException } from "@nestjs/common";
import { VoucherService } from "./voucher.service";
import type { AccountService } from "./account.service";
import type {
  AccountItem,
  AccountingRepositoryPort,
  VoucherCreateInput,
  VoucherView,
} from "../domain/accounting.ports";

const OPERATOR_ID = 1;
const ACCOUNT_CODE = "1002";
const INCOME_CODE = "5001";
const ACCOUNT_NAME = "银行存款";
const INCOME_NAME = "主营业务收入";
const SUMMARY_TEXT = "收货款";
const VOUCHER_DATE = "2026-12-10";
const PERIOD = "2026-12";
const DEBIT_TEXT = "100.00";
const CREDIT_TEXT = "0.00";
const OPERATOR_NAME = "甲";
const CREATED_AT = "2026-12-10T00:00:00.000Z";
const OTHER_OPERATOR_ID = 2;
const ACCOUNT_ID = 2;
const VOUCHER_ID = 1;
const NEXT_VOUCHER_NO = "V202612-001";
const UNBALANCED_TEXT = "99.00";
const RED_DEBIT_TEXT = "-100.00";

function makeAccount(overrides: Partial<AccountItem> = {}): AccountItem {
  return {
    id: ACCOUNT_ID,
    code: ACCOUNT_CODE,
    name: ACCOUNT_NAME,
    parentId: null,
    direction: "debit",
    category: "asset",
    isLeaf: true,
    auxTypes: [],
    enabled: true,
    remark: null,
    ...overrides,
  };
}

function makeVoucher(overrides: Partial<VoucherView> = {}): VoucherView {
  return {
    id: VOUCHER_ID,
    voucherNo: NEXT_VOUCHER_NO,
    voucherDate: VOUCHER_DATE,
    period: PERIOD,
    status: "draft",
    sourceType: "manual",
    sourceId: null,
    remark: null,
    preparedBy: OPERATOR_ID,
    preparedByName: OPERATOR_NAME,
    auditedByName: null,
    auditedAt: null,
    postedByName: null,
    postedAt: null,
    reverseOfId: null,
    totalDebit: DEBIT_TEXT,
    totalCredit: DEBIT_TEXT,
    items: [
      {
        id: 1,
        accountId: ACCOUNT_ID,
        accountCode: ACCOUNT_CODE,
        accountName: ACCOUNT_NAME,
        summary: SUMMARY_TEXT,
        debitAmount: DEBIT_TEXT,
        creditAmount: CREDIT_TEXT,
        auxDepartmentName: null,
        auxSupplierName: null,
        auxCustomerName: null,
        auxEmployeeId: null,
        auxEmployeeName: null,
      },
      {
        id: 2,
        accountId: ACCOUNT_ID,
        accountCode: INCOME_CODE,
        accountName: INCOME_NAME,
        summary: SUMMARY_TEXT,
        debitAmount: "0.00",
        creditAmount: DEBIT_TEXT,
        auxDepartmentName: null,
        auxSupplierName: null,
        auxCustomerName: null,
        auxEmployeeId: null,
        auxEmployeeName: null,
      },
    ],
    createdAt: CREATED_AT,
    ...overrides,
  };
}

function makeRepo(overrides: Partial<AccountingRepositoryPort> = {}): AccountingRepositoryPort {
  return {
    listAccounts: vi.fn(async () => []),
    findAccount: vi.fn(async () => makeAccount()),
    findAccountByCode: vi.fn(async () => null),
    createAccount: vi.fn(),
    updateAccount: vi.fn(async () => true),
    isAccountUsed: vi.fn(async () => false),
    listVouchers: vi.fn(async () => ({ items: [], total: 0 })),
    findVoucher: vi.fn(async () => makeVoucher()),
    createVoucher: vi.fn(async () => makeVoucher()),
    updateVoucher: vi.fn(async () => true),
    transitionVoucher: vi.fn(async () => true),
    voucherNoExists: vi.fn(async () => false),
    listTemplates: vi.fn(async () => []),
    createTemplate: vi.fn(),
    deleteTemplate: vi.fn(async () => true),
    listOpeningBalances: vi.fn(async () => []),
    upsertOpeningBalance: vi.fn(),
    fetchAccountBalances: vi.fn(async () => []),
    fetchLedgerLines: vi.fn(async () => null),
    fetchCashLines: vi.fn(async () => []),
    isPeriodClosed: vi.fn(async () => false),
    userNames: vi.fn(async () => new Map()),
    ...overrides,
  };
}

function makeAccounts(): AccountService {
  return {
    assertPostable: vi.fn(async () => makeAccount()),
    list: vi.fn(),
    flatList: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  } as unknown as AccountService;
}

const CREATE_INPUT: VoucherCreateInput = {
  voucherDate: VOUCHER_DATE,
  sourceType: "manual",
  preparedBy: OPERATOR_ID,
  items: [
    { accountId: ACCOUNT_ID, summary: SUMMARY_TEXT, debitAmount: DEBIT_TEXT, creditAmount: CREDIT_TEXT },
    { accountId: ACCOUNT_ID, summary: SUMMARY_TEXT, debitAmount: CREDIT_TEXT, creditAmount: DEBIT_TEXT },
  ],
};

describe("VoucherService", () => {
  it("成功路径：创建凭证生成月内凭证号", async () => {
    const repo = makeRepo();
    const service = new VoucherService(repo, makeAccounts());
    const created = await service.create(CREATE_INPUT);
    expect(created.voucherNo).toBe(NEXT_VOUCHER_NO);
    expect(repo.createVoucher).toHaveBeenCalledWith(CREATE_INPUT, NEXT_VOUCHER_NO);
  });

  it("失败路径：借贷不平衡拒绝", async () => {
    const service = new VoucherService(makeRepo(), makeAccounts());
    await expect(
      service.create({
        ...CREATE_INPUT,
        items: [{ ...CREATE_INPUT.items[0] }, { ...CREATE_INPUT.items[1], creditAmount: UNBALANCED_TEXT }],
      })
    ).rejects.toThrow("借贷不平衡");
  });

  it("失败路径：制单人不能审核自己的凭证", async () => {
    const service = new VoucherService(makeRepo(), makeAccounts());
    await expect(service.audit(VOUCHER_ID, OPERATOR_ID)).rejects.toBeInstanceOf(BadRequestException);
  });

  it("成功路径：他人可审核；审核后可记账", async () => {
    const repo = makeRepo();
    const service = new VoucherService(repo, makeAccounts());
    await expect(service.audit(VOUCHER_ID, OTHER_OPERATOR_ID)).resolves.toBeUndefined();
    expect(repo.transitionVoucher).toHaveBeenCalledWith(VOUCHER_ID, "audit", OTHER_OPERATOR_ID);

    repo.findVoucher = vi.fn(async () => makeVoucher({ status: "audited" }));
    await expect(service.post(VOUCHER_ID, OTHER_OPERATOR_ID)).resolves.toBeUndefined();
    expect(repo.transitionVoucher).toHaveBeenCalledWith(VOUCHER_ID, "post", OTHER_OPERATOR_ID);
  });

  it("失败路径：草稿不能记账", async () => {
    const service = new VoucherService(makeRepo(), makeAccounts());
    await expect(service.post(VOUCHER_ID, OTHER_OPERATOR_ID)).rejects.toBeInstanceOf(BadRequestException);
  });

  it("红冲：仅已记账可红冲，生成红字反向凭证", async () => {
    const repo = makeRepo({
      findVoucher: vi.fn(async () => makeVoucher({ status: "posted" })),
      createVoucher: vi.fn(async () => makeVoucher()),
    });
    const service = new VoucherService(repo, makeAccounts());
    await service.reverse(VOUCHER_ID, OTHER_OPERATOR_ID);
    const call = vi.mocked(repo.transitionVoucher).mock.calls[0];
    expect(call[1]).toBe("reverse");
    const redItems = call[3]!.items;
    expect(redItems[0].debitAmount).toBe(RED_DEBIT_TEXT);
    expect(redItems[0].creditAmount).toBe(CREDIT_TEXT);
    expect(redItems[1].creditAmount).toBe(RED_DEBIT_TEXT);
  });

  it("失败路径：草稿不能红冲", async () => {
    const service = new VoucherService(makeRepo(), makeAccounts());
    await expect(service.reverse(VOUCHER_ID, OTHER_OPERATOR_ID)).rejects.toBeInstanceOf(BadRequestException);
  });
});
