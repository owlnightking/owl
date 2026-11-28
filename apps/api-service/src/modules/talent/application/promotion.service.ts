import { ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  PROMOTION_REPOSITORY,
  type PromotionCreateInput,
  type PromotionDefenseInput,
  type PromotionItem,
  type PromotionOutcome,
  type PromotionQuery,
  type PromotionRepositoryPort,
} from "../domain/promotion.ports";
import { GRADE_REPOSITORY, type GradeRepositoryPort } from "../domain/grade.ports";
import { PROMOTION_STATUS, gradeTrack, promotionFailPenaltyRatio, upgradeTargets } from "@owl/shared";

@Injectable()
export class PromotionService {
  constructor(
    @Inject(PROMOTION_REPOSITORY) private readonly repo: PromotionRepositoryPort,
    @Inject(GRADE_REPOSITORY) private readonly gradeRepo: GradeRepositoryPort
  ) {}

  async list(query: PromotionQuery): Promise<{ items: PromotionItem[]; total: number }> {
    return this.repo.list(query);
  }

  async findById(id: number): Promise<PromotionItem> {
    const item = await this.repo.findById(id);
    if (!item) throw new NotFoundException(`promotion ${id} not found`);
    return item;
  }

  async create(userId: number, input: PromotionCreateInput): Promise<PromotionItem> {
    const raw = await this.gradeRepo.getUserGrade(userId);
    if (!raw) throw new NotFoundException("user not found");

    const targets = upgradeTargets(raw.grade, raw.exp);
    if (!targets.includes(input.targetGrade as (typeof targets)[number])) {
      throw new ForbiddenException("经验未达标或目标职级不可用");
    }
    if (gradeTrack(input.targetGrade) !== input.track) {
      throw new ForbiddenException("所选线路与目标职级不符");
    }

    const active = await this.repo.findActiveByUser(userId);
    if (active) throw new ConflictException("已有进行中的晋升申请");

    return this.repo.create(userId, raw.grade, input);
  }

  async approve(id: number, approverId: number): Promise<void> {
    const item = await this.repo.findById(id);
    if (!item) throw new NotFoundException(`promotion ${id} not found`);
    if (item.status !== PROMOTION_STATUS.APPLIED) throw new ForbiddenException("当前状态不可同意");

    const updated = await this.repo.approve(id, approverId);
    if (!updated) throw new ConflictException("该申请已被处理");
  }

  async defense(id: number, approverId: number, command: PromotionDefenseInput): Promise<void> {
    const item = await this.repo.findById(id);
    if (!item) throw new NotFoundException(`promotion ${id} not found`);
    if (item.status !== PROMOTION_STATUS.DEFENDING) throw new ForbiddenException("当前状态不可填写答辩结果");

    const raw = await this.gradeRepo.getUserGrade(item.userId);
    if (!raw) throw new NotFoundException("user not found");

    const { result, defenseMaterialUrl, defenseTeacherId, defenseComment } = command;
    // PersonSelect 只交出 id，姓名由后端快照进申请记录，避免前端回传可篡改的展示值
    const teacherName = await this.gradeRepo.getUserName(defenseTeacherId);
    if (!teacherName) throw new ForbiddenException("答辩老师不存在");

    const outcome = this.resolveOutcome(result, item, raw.grade, raw.exp, raw.failCount);
    const updated = await this.repo.completeDefense(id, approverId, {
      defenseMaterialUrl,
      defenseTeacherId,
      defenseTeacherName: teacherName,
      defenseComment,
      outcome,
    });
    if (!updated) throw new ConflictException("该申请已被处理");
  }

  /**
   * 成功：晋升到目标职级、经验保留、失败计数清零。
   * 失败：职级不变，按累计失败次数对当前经验阶梯扣减，累计满额后扣尽。
   */
  private resolveOutcome(
    result: "succeeded" | "failed",
    item: PromotionItem,
    currentGrade: string,
    currentExp: number,
    currentFailCount: number
  ): PromotionOutcome {
    if (result === "succeeded") {
      return { status: "succeeded", newGrade: item.toGrade, newExp: currentExp, newFailCount: 0 };
    }
    const failCount = currentFailCount + 1;
    const keepRatio = 1 - promotionFailPenaltyRatio(failCount);
    return {
      status: "failed",
      newGrade: currentGrade,
      newExp: Math.max(0, Math.round(currentExp * keepRatio)),
      newFailCount: failCount,
    };
  }
}
