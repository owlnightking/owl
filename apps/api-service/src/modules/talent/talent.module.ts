import { Module } from "@nestjs/common";
import { TalentController } from "./presentation/talent.controller";
import { PromotionController } from "./presentation/promotion.controller";
import { ProfileController } from "./presentation/profile.controller";
import { TransferController } from "./presentation/transfer.controller";
import { RecruitRequirementController } from "./presentation/recruit-requirement.controller";
import { CandidateController } from "./presentation/candidate.controller";
import { AttendanceController } from "./presentation/attendance.controller";
import { PerformanceController } from "./presentation/performance.controller";
import { GradeService } from "./application/grade.service";
import { PromotionService } from "./application/promotion.service";
import { ProfileService } from "./application/profile.service";
import { TransferService } from "./application/transfer.service";
import { RequirementService } from "./application/requirement.service";
import { CandidateService } from "./application/candidate.service";
import { AttendanceService } from "./application/attendance.service";
import { AttendanceRequestService } from "./application/attendance-request.service";
import { MonthlyAttendanceService } from "./application/monthly-attendance.service";
import { PerformanceService } from "./application/performance.service";
import { RewardPunishmentService } from "./application/reward-punishment.service";
import { PrismaGradeRepository } from "./infrastructure/prisma-grade.repository";
import { PrismaPromotionRepository } from "./infrastructure/prisma-promotion.repository";
import { PrismaProfileRepository } from "./infrastructure/prisma-profile.repository";
import { PrismaTransferRepository } from "./infrastructure/prisma-transfer.repository";
import { PrismaRecruitRepository } from "./infrastructure/prisma-recruit.repository";
import { PrismaAttendanceRepository } from "./infrastructure/prisma-attendance.repository";
import { PrismaPerformanceRepository } from "./infrastructure/prisma-performance.repository";
import { GRADE_REPOSITORY, GRADE_SERVICE } from "./domain/grade.ports";
import { PROMOTION_REPOSITORY, PROMOTION_SERVICE } from "./domain/promotion.ports";
import { PROFILE_REPOSITORY, PROFILE_SERVICE } from "./domain/profile.ports";
import { TRANSFER_REPOSITORY, TRANSFER_SERVICE } from "./domain/transfer.ports";
import {
  CANDIDATE_REPOSITORY,
  CANDIDATE_SERVICE,
  REQUIREMENT_REPOSITORY,
  REQUIREMENT_SERVICE,
} from "./domain/recruit.ports";
import {
  ATTENDANCE_REPOSITORY,
  ATTENDANCE_REQUEST_SERVICE,
  ATTENDANCE_SERVICE,
  MONTHLY_ATTENDANCE_SERVICE,
} from "./domain/attendance.ports";
import { PERFORMANCE_REPOSITORY, PERFORMANCE_SERVICE, REWARD_PUNISHMENT_SERVICE } from "./domain/performance.ports";
import { AuthModule } from "../auth/auth.module";

@Module({
  imports: [AuthModule],
  controllers: [
    TalentController,
    PromotionController,
    ProfileController,
    TransferController,
    RecruitRequirementController,
    CandidateController,
    AttendanceController,
    PerformanceController,
  ],
  providers: [
    { provide: GRADE_REPOSITORY, useClass: PrismaGradeRepository },
    { provide: GRADE_SERVICE, useClass: GradeService },
    { provide: PROMOTION_REPOSITORY, useClass: PrismaPromotionRepository },
    { provide: PROMOTION_SERVICE, useClass: PromotionService },
    { provide: PROFILE_REPOSITORY, useClass: PrismaProfileRepository },
    { provide: PROFILE_SERVICE, useClass: ProfileService },
    { provide: TRANSFER_REPOSITORY, useClass: PrismaTransferRepository },
    { provide: TRANSFER_SERVICE, useClass: TransferService },
    { provide: REQUIREMENT_REPOSITORY, useClass: PrismaRecruitRepository },
    { provide: REQUIREMENT_SERVICE, useClass: RequirementService },
    { provide: CANDIDATE_REPOSITORY, useClass: PrismaRecruitRepository },
    { provide: CANDIDATE_SERVICE, useClass: CandidateService },
    { provide: ATTENDANCE_REPOSITORY, useClass: PrismaAttendanceRepository },
    { provide: ATTENDANCE_SERVICE, useClass: AttendanceService },
    { provide: ATTENDANCE_REQUEST_SERVICE, useClass: AttendanceRequestService },
    { provide: MONTHLY_ATTENDANCE_SERVICE, useClass: MonthlyAttendanceService },
    { provide: PERFORMANCE_REPOSITORY, useClass: PrismaPerformanceRepository },
    { provide: PERFORMANCE_SERVICE, useClass: PerformanceService },
    { provide: REWARD_PUNISHMENT_SERVICE, useClass: RewardPunishmentService },
  ],
})
export class TalentModule {}
