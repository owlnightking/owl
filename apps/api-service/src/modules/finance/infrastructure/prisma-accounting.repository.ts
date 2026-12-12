import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import { Prisma, type PrismaClient } from "@owl/database";
import type { AccountCategory, AccountDirection, AuxType, VoucherSourceType, VoucherStatus } from "@owl/shared";
import { fromCents, toCents } from "../domain/finance.logic";
import type {
  AccountCreateInput,
  AccountItem,
  AccountUpdateInput,
  AccountingRepositoryPort,
  OpeningBalanceInput,
  OpeningBalanceView,
  VoucherCreateInput,
  VoucherItemInput,
  VoucherItemView,
  VoucherQuery,
  VoucherTemplateItemInput,
  VoucherTemplateView,
  VoucherView,
} from "../domain/accounting.ports";

function toItemInput(row: {
  id: number;
  accountId: number;
  summary: string;
  debitAmount: Prisma.Decimal;
  creditAmount: Prisma.Decimal;
  auxDepartmentName: string | null;
  auxSupplierName: string | null;
  auxCustomerName: string | null;
  auxEmployeeId: number | null;
  auxEmployeeName: string | null;
  account: { code: string; name: string };
}): VoucherItemView {
  return {
    id: row.id,
    accountId: row.accountId,
    accountCode: row.account.code,
    accountName: row.account.name,
    summary: row.summary,
    debitAmount: fromCents(toCents(row.debitAmount.toString())),
    creditAmount: fromCents(toCents(row.creditAmount.toString())),
    auxDepartmentName: row.auxDepartmentName,
    auxSupplierName: row.auxSupplierName,
    auxCustomerName: row.auxCustomerName,
    auxEmployeeId: row.auxEmployeeId,
    auxEmployeeName: row.auxEmployeeName,
  };
}

const RECORD_NOT_FOUND_CODE = "P2025";
/** 已记账与已红冲的凭证都进账簿：红字抵销原凭证，原记录保留（红冲后净额为零） */
const POSTED_STATES = ["posted", "reversed"];

const VOUCHER_INCLUDE = {
  items: {
    where: { deletedAt: null },
    include: { account: { select: { code: true, name: true } } },
    orderBy: { id: "asc" },
  },
} satisfies Prisma.VoucherInclude;

type VoucherRow = Prisma.VoucherGetPayload<{ include: typeof VOUCHER_INCLUDE }>;

function toItemAccount(input: VoucherItemInput) {
  return {
    accountId: input.accountId,
    summary: input.summary,
    debitAmount: new Prisma.Decimal(input.debitAmount),
    creditAmount: new Prisma.Decimal(input.creditAmount),
    auxDepartmentName: input.auxDepartmentName ?? null,
    auxSupplierName: input.auxSupplierName ?? null,
    auxCustomerName: input.auxCustomerName ?? null,
    auxEmployeeId: input.auxEmployeeId ?? null,
    auxEmployeeName: input.auxEmployeeName ?? null,
  };
}

@Injectable()
export class PrismaAccountingRepository implements AccountingRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  async listAccounts(): Promise<AccountItem[]> {
    const rows = await this.prisma.account.findMany({
      where: { deletedAt: null },
      orderBy: { code: "asc" },
    });
    return rows.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      parentId: row.parentId,
      direction: row.direction as AccountDirection,
      category: row.category as AccountCategory,
      isLeaf: row.isLeaf,
      auxTypes: (Array.isArray(row.auxTypes) ? row.auxTypes : []) as AuxType[],
      enabled: row.enabled,
      remark: row.remark,
    }));
  }

  async findAccount(id: number): Promise<AccountItem | null> {
    const row = await this.prisma.account.findFirst({ where: { id, deletedAt: null } });
    if (!row) return null;
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      parentId: row.parentId,
      direction: row.direction as AccountDirection,
      category: row.category as AccountCategory,
      isLeaf: row.isLeaf,
      auxTypes: (Array.isArray(row.auxTypes) ? row.auxTypes : []) as AuxType[],
      enabled: row.enabled,
      remark: row.remark,
    };
  }

  async findAccountByCode(code: string): Promise<AccountItem | null> {
    const row = await this.prisma.account.findFirst({ where: { code, deletedAt: null } });
    return row ? this.findAccount(row.id) : null;
  }

  async createAccount(input: AccountCreateInput): Promise<AccountItem> {
    const row = await this.prisma.account.create({
      data: {
        code: input.code,
        name: input.name,
        parentId: input.parentId,
        direction: input.direction,
        category: input.category,
        isLeaf: true,
        auxTypes: input.auxTypes,
        remark: input.remark ?? null,
      },
    });
    if (input.parentId !== null) {
      await this.prisma.account.update({ where: { id: input.parentId }, data: { isLeaf: false } });
    }
    return this.findAccount(row.id) as Promise<AccountItem>;
  }

  async updateAccount(id: number, input: AccountUpdateInput): Promise<boolean> {
    const data: Prisma.AccountUncheckedUpdateInput = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.enabled !== undefined) data.enabled = input.enabled;
    if (input.auxTypes !== undefined) data.auxTypes = input.auxTypes;
    if (input.remark !== undefined) data.remark = input.remark;
    const result = await this.prisma.account.updateMany({ where: { id, deletedAt: null }, data });
    return result.count > 0;
  }

  async isAccountUsed(accountId: number): Promise<boolean> {
    const [items, openings, children] = await Promise.all([
      this.prisma.voucherItem.count({ where: { accountId, deletedAt: null } }),
      this.prisma.openingBalance.count({ where: { accountId, deletedAt: null } }),
      this.prisma.account.count({ where: { parentId: accountId, deletedAt: null } }),
    ]);
    return items + openings + children > 0;
  }

  async listVouchers(query: VoucherQuery): Promise<{ items: VoucherView[]; total: number }> {
    const where: Prisma.VoucherWhereInput = { deletedAt: null };
    if (query.period) where.period = query.period;
    if (query.status) where.status = query.status;
    if (query.sourceType) where.sourceType = query.sourceType;
    if (query.keyword) {
      where.OR = [
        { voucherNo: { contains: query.keyword } },
        { remark: { contains: query.keyword } },
        { items: { some: { summary: { contains: query.keyword }, deletedAt: null } } },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.voucher.findMany({
        where,
        include: VOUCHER_INCLUDE,
        orderBy: [{ voucherDate: "desc" }, { voucherNo: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.voucher.count({ where }),
    ]);
    const userIds = rows.flatMap((row) =>
      [row.preparedBy, row.auditedBy, row.postedBy].filter((id): id is number => id !== null)
    );
    const names = await this.userNames(userIds);
    return { items: rows.map((row) => this.toView(row, names)), total };
  }

  async findVoucher(id: number): Promise<VoucherView | null> {
    const row = await this.prisma.voucher.findFirst({ where: { id, deletedAt: null }, include: VOUCHER_INCLUDE });
    if (!row) return null;
    const names = await this.userNames(
      [row.preparedBy, row.auditedBy, row.postedBy].filter((id): id is number => id !== null)
    );
    return this.toView(row, names);
  }

  async createVoucher(input: VoucherCreateInput, voucherNo: string): Promise<VoucherView> {
    const row = await this.prisma.voucher.create({
      data: {
        voucherNo,
        voucherDate: new Date(`${input.voucherDate}T00:00:00.000Z`),
        period: input.voucherDate.slice(0, 7),
        sourceType: input.sourceType,
        sourceId: input.sourceId ?? null,
        preparedBy: input.preparedBy,
        remark: input.remark ?? null,
        items: { create: input.items.map(toItemAccount) },
      },
      include: VOUCHER_INCLUDE,
    });
    const names = await this.userNames(input.preparedBy !== null ? [input.preparedBy] : []);
    return this.toView(row, names);
  }

  async updateVoucher(id: number, input: VoucherCreateInput): Promise<boolean> {
    try {
      await this.prisma.$transaction([
        this.prisma.voucherItem.updateMany({ where: { voucherId: id }, data: { deletedAt: new Date() } }),
        this.prisma.voucher.update({
          where: { id },
          data: {
            voucherDate: new Date(`${input.voucherDate}T00:00:00.000Z`),
            period: input.voucherDate.slice(0, 7),
            remark: input.remark ?? null,
            items: { create: input.items.map(toItemAccount) },
          },
        }),
      ]);
      return true;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === RECORD_NOT_FOUND_CODE) return false;
      throw error;
    }
  }

  async transitionVoucher(
    id: number,
    action: "audit" | "post" | "reverse",
    operatorId: number,
    reverse?: { voucherNo: string; items: VoucherItemInput[]; remark: string }
  ): Promise<boolean> {
    if (action === "audit") {
      const result = await this.prisma.voucher.updateMany({
        where: { id, status: "draft", deletedAt: null },
        data: { status: "audited", auditedBy: operatorId, auditedAt: new Date() },
      });
      return result.count > 0;
    }
    if (action === "post") {
      const result = await this.prisma.voucher.updateMany({
        where: { id, status: "audited", deletedAt: null },
        data: { status: "posted", postedBy: operatorId, postedAt: new Date() },
      });
      return result.count > 0;
    }
    // 红冲：原凭证置 reversed，生成反向（金额取负）已记账凭证
    const original = await this.prisma.voucher.findFirst({
      where: { id, status: "posted", deletedAt: null },
      select: { id: true, voucherDate: true },
    });
    if (!original || !reverse) return false;
    await this.prisma.$transaction([
      this.prisma.voucher.create({
        data: {
          voucherNo: reverse.voucherNo,
          voucherDate: original.voucherDate,
          period: original.voucherDate.toISOString().slice(0, 7),
          status: "posted",
          sourceType: "manual",
          reverseOfId: id,
          preparedBy: operatorId,
          postedBy: operatorId,
          postedAt: new Date(),
          remark: reverse.remark,
          items: {
            create: reverse.items.map((item) => ({
              ...toItemAccount(item),
              debitAmount: new Prisma.Decimal(item.debitAmount),
              creditAmount: new Prisma.Decimal(item.creditAmount),
            })),
          },
        },
      }),
      this.prisma.voucher.update({
        where: { id },
        data: { status: "reversed", reversedBy: operatorId, reversedAt: new Date() },
      }),
    ]);
    return true;
  }

  async voucherNoExists(voucherNo: string): Promise<boolean> {
    const count = await this.prisma.voucher.count({ where: { voucherNo } });
    return count > 0;
  }

  async listTemplates(): Promise<VoucherTemplateView[]> {
    const rows = await this.prisma.voucherTemplate.findMany({
      where: { deletedAt: null },
      include: {
        items: { where: { deletedAt: null }, include: { account: { select: { code: true, name: true } } } },
      },
      orderBy: { id: "asc" },
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      remark: row.remark,
      items: row.items.map((item) => ({
        accountId: item.accountId,
        accountCode: item.account.code,
        accountName: item.account.name,
        summary: item.summary,
        direction: item.direction as AccountDirection,
      })),
    }));
  }

  async createTemplate(input: {
    name: string;
    remark?: string | null;
    items: VoucherTemplateItemInput[];
  }): Promise<VoucherTemplateView> {
    const row = await this.prisma.voucherTemplate.create({
      data: {
        name: input.name,
        remark: input.remark ?? null,
        items: {
          create: input.items.map((item) => ({
            accountId: item.accountId,
            summary: item.summary,
            direction: item.direction,
          })),
        },
      },
      include: {
        items: { where: { deletedAt: null }, include: { account: { select: { code: true, name: true } } } },
      },
    });
    return {
      id: row.id,
      name: row.name,
      remark: row.remark,
      items: row.items.map((item) => ({
        accountId: item.accountId,
        accountCode: item.account.code,
        accountName: item.account.name,
        summary: item.summary,
        direction: item.direction as AccountDirection,
      })),
    };
  }

  async deleteTemplate(id: number): Promise<boolean> {
    const result = await this.prisma.voucherTemplate.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return result.count > 0;
  }

  async listOpeningBalances(period: string): Promise<OpeningBalanceView[]> {
    const rows = await this.prisma.openingBalance.findMany({
      where: { period, deletedAt: null },
      include: { account: { select: { code: true, name: true } } },
      orderBy: { account: { code: "asc" } },
    });
    return rows.map((row) => ({
      id: row.id,
      accountId: row.accountId,
      accountCode: row.account.code,
      accountName: row.account.name,
      debitAmount: fromCents(toCents(row.debitAmount.toString())),
      creditAmount: fromCents(toCents(row.creditAmount.toString())),
      remark: row.remark,
    }));
  }

  async upsertOpeningBalance(input: OpeningBalanceInput & { period: string }): Promise<OpeningBalanceView> {
    const row = await this.prisma.openingBalance.upsert({
      where: { accountId_period: { accountId: input.accountId, period: input.period } },
      update: {
        debitAmount: new Prisma.Decimal(input.debitAmount),
        creditAmount: new Prisma.Decimal(input.creditAmount),
        remark: input.remark ?? null,
        deletedAt: null,
      },
      create: {
        accountId: input.accountId,
        period: input.period,
        debitAmount: new Prisma.Decimal(input.debitAmount),
        creditAmount: new Prisma.Decimal(input.creditAmount),
        remark: input.remark ?? null,
      },
      include: { account: { select: { code: true, name: true } } },
    });
    return {
      id: row.id,
      accountId: row.accountId,
      accountCode: row.account.code,
      accountName: row.account.name,
      debitAmount: fromCents(toCents(row.debitAmount.toString())),
      creditAmount: fromCents(toCents(row.creditAmount.toString())),
      remark: row.remark,
    };
  }

  async fetchAccountBalances(period: string): Promise<
    {
      account: AccountItem;
      openingDebit: string;
      openingCredit: string;
      periodDebit: string;
      periodCredit: string;
    }[]
  > {
    const accounts = await this.listAccounts();
    const openings = await this.prisma.openingBalance.findMany({ where: { deletedAt: null } });
    const postedItems = await this.prisma.voucherItem.findMany({
      where: { deletedAt: null, voucher: { deletedAt: null, status: { in: POSTED_STATES } } },
      select: {
        accountId: true,
        debitAmount: true,
        creditAmount: true,
        voucher: { select: { period: true } },
      },
    });

    return accounts.map((account) => {
      let openingDebit = 0;
      let openingCredit = 0;
      let periodDebit = 0;
      let periodCredit = 0;
      for (const opening of openings) {
        if (opening.accountId !== account.id) continue;
        openingDebit += toCents(opening.debitAmount.toString());
        openingCredit += toCents(opening.creditAmount.toString());
      }
      for (const item of postedItems) {
        if (item.accountId !== account.id) continue;
        const d = toCents(item.debitAmount.toString());
        const c = toCents(item.creditAmount.toString());
        if (item.voucher.period < period) {
          openingDebit += d;
          openingCredit += c;
        } else if (item.voucher.period === period) {
          periodDebit += d;
          periodCredit += c;
        }
      }
      return {
        account,
        openingDebit: fromCents(openingDebit),
        openingCredit: fromCents(openingCredit),
        periodDebit: fromCents(periodDebit),
        periodCredit: fromCents(periodCredit),
      };
    });
  }

  async fetchLedgerLines(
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
  } | null> {
    const account = await this.findAccount(accountId);
    if (!account) return null;

    const openingRows = await this.prisma.openingBalance.findMany({
      where: { accountId, deletedAt: null },
    });
    let openingCents =
      account.direction === "debit"
        ? openingRows.reduce(
            (sum, row) => sum + toCents(row.debitAmount.toString()) - toCents(row.creditAmount.toString()),
            0
          )
        : openingRows.reduce(
            (sum, row) => sum + toCents(row.creditAmount.toString()) - toCents(row.debitAmount.toString()),
            0
          );

    const items = await this.prisma.voucherItem.findMany({
      where: {
        accountId,
        deletedAt: null,
        voucher: {
          deletedAt: null,
          status: { in: POSTED_STATES },
          voucherDate: { lt: new Date(`${from}T00:00:00.000Z`) },
        },
      },
      select: { debitAmount: true, creditAmount: true },
    });
    for (const item of items) {
      const d = toCents(item.debitAmount.toString());
      const c = toCents(item.creditAmount.toString());
      openingCents += account.direction === "debit" ? d - c : c - d;
    }

    const rangeItems = await this.prisma.voucherItem.findMany({
      where: {
        accountId,
        deletedAt: null,
        voucher: {
          deletedAt: null,
          status: { in: POSTED_STATES },
          voucherDate: { gte: new Date(`${from}T00:00:00.000Z`), lte: new Date(`${to}T23:59:59.000Z`) },
        },
      },
      include: { voucher: { select: { voucherNo: true, voucherDate: true } } },
      orderBy: [{ voucher: { voucherDate: "asc" } }, { voucher: { voucherNo: "asc" } }],
    });

    const lines = rangeItems.map((item) => {
      const aux = [item.auxDepartmentName, item.auxSupplierName, item.auxCustomerName, item.auxEmployeeName]
        .filter((value): value is string => Boolean(value))
        .join(" / ");
      return {
        voucherNo: item.voucher.voucherNo,
        voucherDate: item.voucher.voucherDate.toISOString().slice(0, 10),
        summary: item.summary,
        aux: aux === "" ? null : aux,
        debitAmount: fromCents(toCents(item.debitAmount.toString())),
        creditAmount: fromCents(toCents(item.creditAmount.toString())),
      };
    });

    return { account, openingBalance: fromCents(openingCents), lines };
  }

  async fetchCashLines(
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
  > {
    const vouchers = await this.prisma.voucher.findMany({
      where: {
        deletedAt: null,
        status: { in: POSTED_STATES },
        voucherDate: { gte: new Date(`${from}T00:00:00.000Z`), lte: new Date(`${to}T23:59:59.000Z`) },
        items: { some: { accountId: { in: cashAccountIds }, deletedAt: null } },
      },
      include: {
        items: { where: { deletedAt: null }, include: { account: { select: { code: true } } } },
      },
    });

    const result: {
      cashAccountId: number;
      cashAccountCode: string;
      voucherNo: string;
      debitAmount: string;
      creditAmount: string;
      counterpartCodes: string[];
    }[] = [];

    for (const voucher of vouchers) {
      const counterparts = voucher.items
        .filter((item) => !cashAccountIds.includes(item.accountId))
        .map((item) => item.account.code);
      for (const item of voucher.items) {
        if (!cashAccountIds.includes(item.accountId)) continue;
        result.push({
          cashAccountId: item.accountId,
          cashAccountCode: item.account.code,
          voucherNo: voucher.voucherNo,
          debitAmount: fromCents(toCents(item.debitAmount.toString())),
          creditAmount: fromCents(toCents(item.creditAmount.toString())),
          counterpartCodes: counterparts,
        });
      }
    }
    return result;
  }

  async isPeriodClosed(period: string): Promise<boolean> {
    const count = await this.prisma.periodClose.count({
      where: { period, status: "closed", deletedAt: null },
    });
    return count > 0;
  }

  async userNames(ids: number[]): Promise<Map<number, string>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: unique }, deletedAt: null },
      select: { id: true, name: true },
    });
    return new Map(users.map((user) => [user.id, user.name]));
  }

  private toView(row: VoucherRow, names: Map<number, string>): VoucherView {
    const items = row.items.map((item) => toItemInput(item));
    return {
      id: row.id,
      voucherNo: row.voucherNo,
      voucherDate: row.voucherDate.toISOString().slice(0, 10),
      period: row.period,
      status: row.status as VoucherStatus,
      sourceType: row.sourceType as VoucherSourceType,
      sourceId: row.sourceId,
      remark: row.remark,
      preparedBy: row.preparedBy,
      preparedByName: row.preparedBy !== null ? (names.get(row.preparedBy) ?? null) : null,
      auditedByName: row.auditedBy !== null ? (names.get(row.auditedBy) ?? null) : null,
      auditedAt: row.auditedAt ? row.auditedAt.toISOString() : null,
      postedByName: row.postedBy !== null ? (names.get(row.postedBy) ?? null) : null,
      postedAt: row.postedAt ? row.postedAt.toISOString() : null,
      reverseOfId: row.reverseOfId,
      totalDebit: fromCents(items.reduce((sum, item) => sum + toCents(item.debitAmount), 0)),
      totalCredit: fromCents(items.reduce((sum, item) => sum + toCents(item.creditAmount), 0)),
      items,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
