import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  ACCOUNTING_REPOSITORY,
  ACCOUNT_SERVICE,
  type AccountingRepositoryPort,
  type VoucherCreateInput,
  type VoucherItemInput,
  type VoucherQuery,
  type VoucherView,
} from "../domain/accounting.ports";
import { periodOf, validateVoucherItems } from "../domain/finance.logic";
import { AccountService } from "./account.service";

const VOUCHER_NO_SEQUENCE_MAX = 999;
const VOUCHER_NO_PAD = 3;

@Injectable()
export class VoucherService {
  constructor(
    @Inject(ACCOUNTING_REPOSITORY) private readonly repo: AccountingRepositoryPort,
    @Inject(ACCOUNT_SERVICE) private readonly accounts: AccountService
  ) {}

  async list(query: VoucherQuery): Promise<{ items: VoucherView[]; total: number }> {
    return this.repo.listVouchers(query);
  }

  async get(id: number): Promise<VoucherView> {
    const voucher = await this.repo.findVoucher(id);
    if (!voucher) throw new NotFoundException("凭证不存在");
    return voucher;
  }

  async create(input: VoucherCreateInput): Promise<VoucherView> {
    await this.assertPeriodOpen(periodOf(input.voucherDate));
    await this.validateItems(input.items);
    const voucherNo = await this.nextVoucherNo(input.voucherDate);
    return this.repo.createVoucher(input, voucherNo);
  }

  async update(id: number, input: VoucherCreateInput): Promise<VoucherView> {
    const current = await this.get(id);
    await this.assertPeriodOpen(current.period);
    if (current.status !== "draft") throw new BadRequestException("只有草稿状态的凭证可以编辑");
    await this.validateItems(input.items);
    const found = await this.repo.updateVoucher(id, input);
    if (!found) throw new NotFoundException("凭证不存在");
    return this.get(id);
  }

  /** 审核：draft→audited；制单 ≠ 审核（同一人不能审核自己制的单） */
  async audit(id: number, operatorId: number): Promise<void> {
    const current = await this.get(id);
    await this.assertPeriodOpen(current.period);
    if (current.status !== "draft") throw new BadRequestException("只有草稿状态的凭证可以审核");
    if (current.preparedBy === operatorId) throw new BadRequestException("制单人与审核人不能为同一人");
    const ok = await this.repo.transitionVoucher(id, "audit", operatorId);
    if (!ok) throw new BadRequestException("凭证状态已变化，请刷新后重试");
  }

  async post(id: number, operatorId: number): Promise<void> {
    const current = await this.get(id);
    await this.assertPeriodOpen(current.period);
    if (current.status !== "audited") throw new BadRequestException("只有已审核的凭证可以记账");
    const ok = await this.repo.transitionVoucher(id, "post", operatorId);
    if (!ok) throw new BadRequestException("凭证状态已变化，请刷新后重试");
  }

  /** 红冲：仅已记账凭证；生成金额取负的反向已记账凭证，原凭证置「已红冲」 */
  async reverse(id: number, operatorId: number): Promise<VoucherView> {
    const current = await this.get(id);
    await this.assertPeriodOpen(current.period);
    if (current.status !== "posted") throw new BadRequestException("只有已记账的凭证可以红冲");
    // 红冲采用「金额取负」红字：与原分录同方向取负，净额为零
    const redItems: VoucherItemInput[] = current.items.map((item) => ({
      accountId: item.accountId,
      summary: `红冲 ${current.voucherNo}：${item.summary}`,
      debitAmount: item.debitAmount === "0.00" ? "0.00" : negate(item.debitAmount),
      creditAmount: item.creditAmount === "0.00" ? "0.00" : negate(item.creditAmount),
      auxDepartmentName: item.auxDepartmentName,
      auxSupplierName: item.auxSupplierName,
      auxCustomerName: item.auxCustomerName,
      auxEmployeeId: item.auxEmployeeId,
      auxEmployeeName: item.auxEmployeeName,
    }));
    const voucherNo = await this.nextVoucherNo(current.voucherDate);
    const ok = await this.repo.transitionVoucher(id, "reverse", operatorId, {
      voucherNo,
      items: redItems,
      remark: `红冲凭证 ${current.voucherNo}`,
    });
    if (!ok) throw new BadRequestException("凭证状态已变化，请刷新后重试");
    return this.get(id);
  }

  async listTemplates() {
    return this.repo.listTemplates();
  }

  async createTemplate(input: {
    name: string;
    remark?: string | null;
    items: { accountId: number; summary: string; direction: "debit" | "credit" }[];
  }) {
    for (const item of input.items) {
      await this.accounts.assertPostable(item.accountId);
    }
    return this.repo.createTemplate(input);
  }

  async deleteTemplate(id: number): Promise<void> {
    const found = await this.repo.deleteTemplate(id);
    if (!found) throw new NotFoundException("凭证模板不存在");
  }

  private async assertPeriodOpen(period: string): Promise<void> {
    if (await this.repo.isPeriodClosed(period)) {
      throw new BadRequestException(`期间 ${period} 已结账，不能改动凭证`);
    }
  }

  private async validateItems(items: VoucherItemInput[]): Promise<void> {
    const error = validateVoucherItems(items);
    if (error) throw new BadRequestException(error);
    for (const item of items) {
      await this.accounts.assertPostable(item.accountId);
    }
  }

  /** 生成月内凭证号：V{yyyy}{mm}-{seq3}，撞号自增重试 */
  private async nextVoucherNo(voucherDate: string): Promise<string> {
    const period = periodOf(voucherDate);
    const prefix = `V${period.replace("-", "")}-`;
    for (let seq = 1; seq <= VOUCHER_NO_SEQUENCE_MAX; seq += 1) {
      const voucherNo = `${prefix}${String(seq).padStart(VOUCHER_NO_PAD, "0")}`;
      const exists = await this.repo.voucherNoExists(voucherNo);
      if (!exists) return voucherNo;
    }
    throw new BadRequestException("本月凭证号已用尽");
  }
}

function negate(value: string): string {
  return value.startsWith("-") ? value.slice(1) : value === "0.00" ? "0.00" : `-${value}`;
}
