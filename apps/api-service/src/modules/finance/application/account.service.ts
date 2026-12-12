import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  ACCOUNTING_REPOSITORY,
  type AccountCreateInput,
  type AccountItem,
  type AccountingRepositoryPort,
} from "../domain/accounting.ports";
import { buildAccountTree } from "../domain/finance.logic";

@Injectable()
export class AccountService {
  constructor(@Inject(ACCOUNTING_REPOSITORY) private readonly repo: AccountingRepositoryPort) {}

  async list(): Promise<(AccountItem & { children: AccountItem[] })[]> {
    return buildAccountTree(await this.repo.listAccounts());
  }

  async flatList(): Promise<AccountItem[]> {
    return this.repo.listAccounts();
  }

  async create(input: AccountCreateInput): Promise<AccountItem> {
    const existing = await this.repo.findAccountByCode(input.code);
    if (existing) throw new ConflictException("科目编码已存在");
    if (input.parentId !== null) {
      const parent = await this.repo.findAccount(input.parentId);
      if (!parent) throw new NotFoundException("上级科目不存在");
    }
    return this.repo.createAccount(input);
  }

  async update(
    id: number,
    input: { name?: string; enabled?: boolean; auxTypes?: AccountItem["auxTypes"]; remark?: string | null }
  ): Promise<void> {
    const account = await this.repo.findAccount(id);
    if (!account) throw new NotFoundException("科目不存在");
    const found = await this.repo.updateAccount(id, input);
    if (!found) throw new NotFoundException("科目不存在");
  }

  /** 校验入账科目：必须存在、启用、叶子节点 */
  async assertPostable(id: number): Promise<AccountItem> {
    const account = await this.repo.findAccount(id);
    if (!account) throw new BadRequestException(`科目 ${id} 不存在`);
    if (!account.enabled) throw new BadRequestException(`科目 ${account.code} ${account.name} 已停用`);
    if (!account.isLeaf) throw new BadRequestException(`科目 ${account.code} ${account.name} 非明细科目，不能入账`);
    return account;
  }
}
