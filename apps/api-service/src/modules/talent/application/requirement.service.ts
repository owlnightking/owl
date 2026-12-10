import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  REQUIREMENT_REPOSITORY,
  type RequirementCreateInput,
  type RequirementItem,
  type RequirementQuery,
  type RequirementRepositoryPort,
  type RequirementUpdateInput,
} from "../domain/recruit.ports";

@Injectable()
export class RequirementService {
  constructor(@Inject(REQUIREMENT_REPOSITORY) private readonly repo: RequirementRepositoryPort) {}

  async list(query: RequirementQuery): Promise<{ items: RequirementItem[]; total: number }> {
    return this.repo.listRequirements(query);
  }

  async get(id: number): Promise<RequirementItem> {
    const item = await this.repo.findRequirement(id);
    if (!item) throw new NotFoundException("招聘需求不存在");
    return item;
  }

  async create(input: RequirementCreateInput): Promise<RequirementItem> {
    return this.repo.createRequirement(input);
  }

  async update(id: number, input: RequirementUpdateInput): Promise<void> {
    const found = await this.repo.updateRequirement(id, input);
    if (!found) throw new NotFoundException("招聘需求不存在");
  }
}
