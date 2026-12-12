import { describe, expect, it, vi } from "vitest";
import { BadRequestException, ConflictException } from "@nestjs/common";
import { CashierService } from "./cashier.service";
import type { CashierRepositoryPort, PaymentOrderItem } from "../domain/cashier.ports";

const ORDER_ID = 1;
const ACCOUNT_ID = 1;
const OPERATOR_ID = 1;
const PAID_DATE = "2026-12-12";
const AMOUNT_TEXT = "500.00";
const ZERO_TEXT = "0.00";
const MIN_BALANCE_TEXT = "1000.00";
const APPROVAL_NO = "AP1";
const BALANCE_2000 = "2000.00";
const BALANCE_1200 = "1200.00";

function makeOrder(overrides: Partial<PaymentOrderItem> = {}): PaymentOrderItem {
  return {
    id: ORDER_ID,
    direction: "out",
    bankAccountId: ACCOUNT_ID,
    bankAccountName: "工行",
    amount: AMOUNT_TEXT,
    counterparty: null,
    summary: "付货款",
    approvalNo: APPROVAL_NO,
    status: "pending",
    paidAt: null,
    occurredAt: "2026-12-12T00:00:00.000Z",
    remark: null,
    createdAt: "2026-12-12T00:00:00.000Z",
    ...overrides,
  };
}

function makeRepo(overrides: Partial<CashierRepositoryPort> = {}): CashierRepositoryPort {
  return {
    listAccounts: vi.fn(async () => [
      {
        id: ACCOUNT_ID,
        name: "工行",
        type: "bank" as const,
        accountNo: null,
        bankName: null,
        minBalance: MIN_BALANCE_TEXT,
        enabled: true,
        remark: null,
      },
    ]),
    createAccount: vi.fn(),
    updateAccount: vi.fn(async () => true),
    findAccount: vi.fn(async () => ({
      id: ACCOUNT_ID,
      name: "工行",
      type: "bank" as const,
      accountNo: null,
      bankName: null,
      minBalance: MIN_BALANCE_TEXT,
      enabled: true,
      remark: null,
    })),
    listOrders: vi.fn(async () => ({ items: [], total: 0 })),
    createOrder: vi.fn(async () => makeOrder()),
    findOrder: vi.fn(async () => makeOrder()),
    markPaid: vi.fn(async () => "ok" as const),
    listStatements: vi.fn(async () => ({ items: [], total: 0 })),
    importStatements: vi.fn(async () => 1),
    autoMatch: vi.fn(async () => 0),
    accountMovements: vi.fn(async () => ({ income: BALANCE_2000, expense: ZERO_TEXT })),
    dailyMovements: vi.fn(async () => []),
    listBills: vi.fn(async () => []),
    createBill: vi.fn(),
    updateBillStatus: vi.fn(async () => true),
    ...overrides,
  };
}

describe("CashierService.markPaid", () => {
  it("成功路径：有审批单号且余额充足时标记付款", async () => {
    const repo = makeRepo();
    const service = new CashierService(repo);
    await expect(service.markPaid(ORDER_ID, PAID_DATE, OPERATOR_ID)).resolves.toBeUndefined();
    expect(repo.markPaid).toHaveBeenCalledWith(ORDER_ID, PAID_DATE, OPERATOR_ID);
  });

  it("失败路径：无飞书审批单号不能标记已付款", async () => {
    const repo = makeRepo({ findOrder: vi.fn(async () => makeOrder({ approvalNo: null })) });
    const service = new CashierService(repo);
    await expect(service.markPaid(ORDER_ID, PAID_DATE, OPERATOR_ID)).rejects.toThrow("审批单号");
    expect(repo.markPaid).not.toHaveBeenCalled();
  });

  it("失败路径：触碰现金红线阻断", async () => {
    const repo = makeRepo({
      accountMovements: vi.fn(async () => ({ income: BALANCE_1200, expense: ZERO_TEXT })),
    });
    const service = new CashierService(repo);
    // 1200 - 500 = 700 < 红线 1000
    await expect(service.markPaid(ORDER_ID, PAID_DATE, OPERATOR_ID)).rejects.toBeInstanceOf(BadRequestException);
  });

  it("失败路径：重复标记付款返回冲突", async () => {
    const repo = makeRepo({ markPaid: vi.fn(async () => "already_paid" as const) });
    const service = new CashierService(repo);
    await expect(service.markPaid(ORDER_ID, PAID_DATE, OPERATOR_ID)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe("CashierService.createOrder", () => {
  it("失败路径：金额非正拒绝", async () => {
    const service = new CashierService(makeRepo());
    await expect(
      service.createOrder({
        direction: "in",
        bankAccountId: ACCOUNT_ID,
        amount: ZERO_TEXT,
        summary: "空",
        occurredAt: PAID_DATE,
        operatorId: OPERATOR_ID,
      })
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
