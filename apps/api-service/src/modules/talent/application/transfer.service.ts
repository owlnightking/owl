import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  TRANSFER_REPOSITORY,
  type TransferCreateInput,
  type TransferItem,
  type TransferQuery,
  type TransferRepositoryPort,
} from "../domain/transfer.ports";

@Injectable()
export class TransferService {
  constructor(@Inject(TRANSFER_REPOSITORY) private readonly repo: TransferRepositoryPort) {}

  async list(query: TransferQuery): Promise<{ items: TransferItem[]; total: number }> {
    return this.repo.list(query);
  }

  async listByUser(userId: number): Promise<TransferItem[]> {
    return this.repo.listByUser(userId);
  }

  /** 异动记录只增不改：校验员工存在后写入一条原值→新值快照 */
  async create(input: TransferCreateInput): Promise<TransferItem> {
    const exists = await this.repo.userExists(input.userId);
    if (!exists) throw new NotFoundException("员工不存在");
    const created = await this.repo.create(input);
    if (!created) throw new NotFoundException("员工不存在");
    return created;
  }
}
