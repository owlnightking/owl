import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  PERFORMANCE_REPOSITORY,
  type PerformanceRepositoryPort,
  type RewardPunishmentCreateInput,
  type RewardPunishmentItem,
  type RewardPunishmentQuery,
} from "../domain/performance.ports";

@Injectable()
export class RewardPunishmentService {
  constructor(@Inject(PERFORMANCE_REPOSITORY) private readonly repo: PerformanceRepositoryPort) {}

  async list(query: RewardPunishmentQuery): Promise<{ items: RewardPunishmentItem[]; total: number }> {
    return this.repo.listRewards(query);
  }

  async create(input: RewardPunishmentCreateInput): Promise<RewardPunishmentItem> {
    const exists = await this.repo.userExists(input.userId);
    if (!exists) throw new NotFoundException("员工不存在");
    return this.repo.createReward(input);
  }
}
