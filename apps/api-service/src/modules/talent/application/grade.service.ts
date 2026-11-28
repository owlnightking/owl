import { ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  GRADE_REPOSITORY,
  type EmployeeItem,
  type EmployeeQuery,
  type GradeRepositoryPort,
  type MyGradeItem,
  type UserGradeRaw,
} from "../domain/grade.ports";
import { annualExpGrantAmount, gradeExpCap, isExpFull, upgradeTargets } from "@owl/shared";

@Injectable()
export class GradeService {
  constructor(@Inject(GRADE_REPOSITORY) private readonly repo: GradeRepositoryPort) {}

  async listEmployees(query: EmployeeQuery): Promise<{ items: EmployeeItem[]; total: number }> {
    return this.repo.listEmployees(query);
  }

  async getMyGrade(userId: number): Promise<MyGradeItem> {
    const raw = await this.repo.getUserGrade(userId);
    if (!raw) throw new NotFoundException("user not found");
    return this.derive(raw);
  }

  /** 按当前职级上限三成发放本自然年经验，同一人同年重复发放被唯一约束挡住 */
  async grantExp(userId: number, operatorId: number): Promise<number> {
    const raw = await this.repo.getUserGrade(userId);
    if (!raw) throw new NotFoundException("user not found");

    const amount = annualExpGrantAmount(raw.grade);
    if (amount <= 0) throw new ForbiddenException("该职级没有可发放的年度经验");

    const result = await this.repo.grantExp(userId, new Date().getFullYear(), raw.grade, amount, operatorId);
    if (result === "already_granted") throw new ConflictException("本年度已发放过经验");
    if (result === "user_not_found") throw new NotFoundException("user not found");
    return amount;
  }

  private derive(raw: UserGradeRaw): MyGradeItem {
    const expCap = gradeExpCap(raw.grade);
    const progress = expCap > 0 ? Math.min(100, Math.round((raw.exp / expCap) * 100)) : 0;
    return {
      ...raw,
      expCap,
      progress,
      canUpgrade: isExpFull(raw.grade, raw.exp),
      upgradeTargets: upgradeTargets(raw.grade, raw.exp),
    };
  }
}
