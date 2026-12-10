import { describe, expect, it, vi } from "vitest";
import { NotFoundException } from "@nestjs/common";
import { TransferService } from "./transfer.service";
import type { TransferCreateInput, TransferItem, TransferRepositoryPort } from "../domain/transfer.ports";

const EMPLOYEE_ID = 7;
const MISSING_EMPLOYEE_ID = 999;
const OPERATOR_ID = 1;
const EMPLOYEE_NO = "E10023";
const EFFECTIVE_DATE = "2026-12-01";
const PAGE_SIZE = 10;

function makeItem(overrides: Partial<TransferItem> = {}): TransferItem {
  return {
    id: 1,
    userId: EMPLOYEE_ID,
    userName: "张三",
    userAvatar: null,
    employeeNo: EMPLOYEE_NO,
    departmentName: "研发部",
    type: "transfer",
    fromValue: "A 部门",
    toValue: "B 部门",
    effectiveAt: "2026-12-01T00:00:00.000Z",
    approvalNo: "AP001",
    remark: null,
    operatorId: OPERATOR_ID,
    operatorName: "李四",
    createdAt: "2026-12-10T00:00:00.000Z",
    ...overrides,
  };
}

function makeRepo(overrides: Partial<TransferRepositoryPort> = {}): TransferRepositoryPort {
  return {
    list: vi.fn(async () => ({ items: [makeItem()], total: 1 })),
    listByUser: vi.fn(async () => [makeItem()]),
    create: vi.fn(async () => makeItem()),
    userExists: vi.fn(async () => true),
    ...overrides,
  };
}

const CREATE_INPUT: TransferCreateInput = {
  userId: EMPLOYEE_ID,
  type: "transfer",
  fromValue: "A 部门",
  toValue: "B 部门",
  effectiveAt: EFFECTIVE_DATE,
  operatorId: OPERATOR_ID,
};

describe("TransferService", () => {
  it("成功路径：list 透传仓储分页结果", async () => {
    const repo = makeRepo();
    const service = new TransferService(repo);
    const result = await service.list({ page: 1, pageSize: PAGE_SIZE, type: "transfer" });
    expect(result.total).toBe(1);
    expect(repo.list).toHaveBeenCalledWith({ page: 1, pageSize: PAGE_SIZE, type: "transfer" });
  });

  it("成功路径：create 校验员工存在后写入", async () => {
    const repo = makeRepo();
    const service = new TransferService(repo);
    const created = await service.create(CREATE_INPUT);
    expect(created.id).toBe(1);
    expect(repo.userExists).toHaveBeenCalledWith(EMPLOYEE_ID);
    expect(repo.create).toHaveBeenCalledWith(CREATE_INPUT);
  });

  it("失败路径：员工不存在时 create 抛 NotFoundException 且不写库", async () => {
    const repo = makeRepo({ userExists: vi.fn(async () => false) });
    const service = new TransferService(repo);
    await expect(service.create({ ...CREATE_INPUT, userId: MISSING_EMPLOYEE_ID })).rejects.toBeInstanceOf(
      NotFoundException
    );
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("失败路径：并发删除导致写入为空时抛 NotFoundException", async () => {
    const repo = makeRepo({ create: vi.fn(async () => null) });
    const service = new TransferService(repo);
    await expect(service.create(CREATE_INPUT)).rejects.toBeInstanceOf(NotFoundException);
  });

  it("成功路径：listByUser 返回该员工时间线", async () => {
    const repo = makeRepo();
    const service = new TransferService(repo);
    const items = await service.listByUser(EMPLOYEE_ID);
    expect(items).toHaveLength(1);
    expect(repo.listByUser).toHaveBeenCalledWith(EMPLOYEE_ID);
  });
});
