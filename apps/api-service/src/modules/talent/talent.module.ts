import { Module } from "@nestjs/common";
import { TalentController } from "./presentation/talent.controller";
import { PromotionController } from "./presentation/promotion.controller";
import { GradeService } from "./application/grade.service";
import { PromotionService } from "./application/promotion.service";
import { PrismaGradeRepository } from "./infrastructure/prisma-grade.repository";
import { PrismaPromotionRepository } from "./infrastructure/prisma-promotion.repository";
import { GRADE_REPOSITORY, GRADE_SERVICE } from "./domain/grade.ports";
import { PROMOTION_REPOSITORY, PROMOTION_SERVICE } from "./domain/promotion.ports";
import { AuthModule } from "../auth/auth.module";

@Module({
  imports: [AuthModule],
  controllers: [TalentController, PromotionController],
  providers: [
    { provide: GRADE_REPOSITORY, useClass: PrismaGradeRepository },
    { provide: GRADE_SERVICE, useClass: GradeService },
    { provide: PROMOTION_REPOSITORY, useClass: PrismaPromotionRepository },
    { provide: PROMOTION_SERVICE, useClass: PromotionService },
  ],
})
export class TalentModule {}
