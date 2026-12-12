import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { ACCOUNTING_REPOSITORY, VOUCHER_SERVICE, type AccountingRepositoryPort } from "../domain/accounting.ports";
import { CASHIER_REPOSITORY, type CashierRepositoryPort } from "../domain/cashier.ports";
import type { VoucherService } from "./voucher.service";
import {
  EXPENSE_REPOSITORY,
  type ExpenseClaimCreateInput,
  type ExpenseClaimItem,
  type ExpenseRepositoryPort,
  type LoanCreateInput,
  type LoanItem,
  type PayClaimInput,
} from "../domain/expense.ports";
import { fromCents, toCents } from "../domain/finance.logic";

const CLAIM_NO_SEQUENCE_MAX = 999;
const CLAIM_NO_PAD = 3;
const AMOUNT_MIN = 0;
const CASH_CODE_BY_TYPE: Record<string, string> = { cash: "1001", bank: "1002", bill: "1012" };

@Injectable()
export class ExpenseService {
  constructor(
    @Inject(EXPENSE_REPOSITORY) private readonly repo: ExpenseRepositoryPort,
    @Inject(ACCOUNTING_REPOSITORY) private readonly accounting: AccountingRepositoryPort,
    @Inject(CASHIER_REPOSITORY) private readonly cashier: CashierRepositoryPort,
    @Inject(VOUCHER_SERVICE) private readonly vouchers: VoucherService
  ) {}

  async listClaims(query: Parameters<ExpenseRepositoryPort["listClaims"]>[0]) {
    return this.repo.listClaims(query);
  }

  async getClaim(id: number): Promise<ExpenseClaimItem> {
    const claim = await this.repo.findClaim(id);
    if (!claim) throw new NotFoundException("报销单不存在");
    return claim;
  }

  /** 手工登记与飞书导入共用：带 importSourceId 时直接置已通过并按 sourceId 幂等 */
  async createClaim(input: ExpenseClaimCreateInput): Promise<ExpenseClaimItem | "duplicate_source"> {
    if (toCents(input.amount) <= AMOUNT_MIN) throw new BadRequestException("金额必须大于 0");
    if (input.importSourceId) {
      const existing = await this.repo.findClaimBySource(input.importSourceId);
      if (existing) return "duplicate_source";
    }
    const exists = await this.repo.userExists(input.userId);
    if (!exists) throw new NotFoundException("员工不存在");
    await this.assertAccount(input.accountId);
    const claimNo = await this.nextClaimNo(input.occurredAt);
    return this.repo.createClaim(input, claimNo);
  }

  async approve(id: number): Promise<void> {
    const result = await this.repo.transitionClaim(id, "approve");
    if (result === "not_found") throw new NotFoundException("报销单不存在");
    if (result === "bad_state") throw new ConflictException("只有草稿状态的报销单可以审批");
  }

  async reject(id: number): Promise<void> {
    const result = await this.repo.transitionClaim(id, "reject");
    if (result === "not_found") throw new NotFoundException("报销单不存在");
    if (result === "bad_state") throw new ConflictException("只有草稿状态的报销单可以拒绝");
  }

  /** 报销 → 付款 → 凭证：要求飞书审批单号；生成付款单（已付款）与凭证草稿（费用/借款科目 → 现金类科目） */
  async pay(input: PayClaimInput): Promise<{ paymentOrderId: number; voucherId: number }> {
    const claim = await this.getClaim(input.claimId);
    if (claim.status === "paid") throw new ConflictException("该报销单已付款");
    if (claim.status !== "approved") throw new BadRequestException("只有已通过的报销单可以付款");
    if (!claim.approvalNo) throw new BadRequestException("未填飞书审批单号，不能付款");

    const account = await this.cashier.findAccount(input.bankAccountId);
    if (!account) throw new NotFoundException("资金账户不存在");

    const loanWriteOff = await this.computeLoanWriteOff(claim);
    const voucher = await this.vouchers.create({
      voucherDate: input.paidAt,
      sourceType: "expense",
      sourceId: String(claim.id),
      preparedBy: input.operatorId,
      remark: `报销付款 ${claim.claimNo}`,
      items: [
        {
          accountId: claim.accountId,
          summary: `报销 ${claim.claimNo}：${claim.summary}`,
          debitAmount: claim.amount,
          creditAmount: "0.00",
        },
        {
          accountId: await this.cashAccountId(account.type),
          summary: `报销付款 ${claim.claimNo}`,
          debitAmount: "0.00",
          creditAmount: claim.amount,
        },
      ],
    });

    const order = await this.cashier.createOrder({
      direction: "out",
      bankAccountId: input.bankAccountId,
      amount: claim.amount,
      counterparty: claim.userName,
      summary: `报销付款 ${claim.claimNo}：${claim.summary}`,
      approvalNo: claim.approvalNo,
      occurredAt: input.paidAt,
      remark: null,
      operatorId: input.operatorId,
    });
    await this.cashier.markPaid(order.id, input.paidAt, input.operatorId);

    const result = await this.repo.transitionClaim(input.claimId, "pay", {
      paymentOrderId: order.id,
      voucherId: voucher.id,
      loanWriteOff,
    });
    if (result !== "ok") throw new ConflictException("报销单状态已变化，请刷新后重试");

    if (claim.loanId && toCents(loanWriteOff) > 0) {
      await this.repo.accumulateLoanWriteOff(claim.loanId, loanWriteOff);
    }
    return { paymentOrderId: order.id, voucherId: voucher.id };
  }

  async listLoans(userId?: number): Promise<LoanItem[]> {
    return this.repo.listLoans(userId);
  }

  async createLoan(input: LoanCreateInput): Promise<LoanItem> {
    if (toCents(input.amount) <= AMOUNT_MIN) throw new BadRequestException("借款金额必须大于 0");
    const exists = await this.repo.userExists(input.userId);
    if (!exists) throw new NotFoundException("员工不存在");
    return this.repo.createLoan(input);
  }

  private async computeLoanWriteOff(claim: ExpenseClaimItem): Promise<string> {
    if (!claim.loanId) return "0.00";
    const loan = await this.repo.findLoan(claim.loanId);
    if (!loan) return "0.00";
    const remaining = toCents(loan.amount) - toCents(loan.writeOffAmount);
    return fromCents(Math.min(toCents(claim.amount), remaining));
  }

  private async assertAccount(accountId: number): Promise<void> {
    const account = await this.accounting.findAccount(accountId);
    if (!account || !account.enabled || !account.isLeaf) {
      throw new BadRequestException("费用科目无效或不可入账");
    }
  }

  private async cashAccountId(bankType: string): Promise<number> {
    const code = CASH_CODE_BY_TYPE[bankType] ?? "1002";
    const account = await this.accounting.findAccountByCode(code);
    if (!account) throw new BadRequestException(`现金类科目 ${code} 不存在，请先维护科目表`);
    return account.id;
  }

  private async nextClaimNo(occurredAt: string): Promise<string> {
    const period = occurredAt.slice(0, 7);
    const prefix = `B${period.replace("-", "")}-`;
    for (let seq = 1; seq <= CLAIM_NO_SEQUENCE_MAX; seq += 1) {
      const claimNo = `${prefix}${String(seq).padStart(CLAIM_NO_PAD, "0")}`;
      const exists = await this.repo.claimNoExists(claimNo);
      if (!exists) return claimNo;
    }
    throw new BadRequestException("本月报销单号已用尽");
  }
}
