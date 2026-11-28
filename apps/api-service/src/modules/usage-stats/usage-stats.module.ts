import { Module } from "@nestjs/common";
import { USAGE_STATS_REPOSITORY, USAGE_STATS_SERVICE } from "./domain/usage-stats.ports";
import { UsageStatsService } from "./application/usage-stats.service";
import { PrismaUsageStatsRepository } from "./infrastructure/prisma-usage-stats.repository";
import { UsageStatsController } from "./presentation/usage-stats.controller";
import { AuthModule } from "../auth/auth.module";

@Module({
  imports: [AuthModule],
  controllers: [UsageStatsController],
  providers: [
    { provide: USAGE_STATS_REPOSITORY, useClass: PrismaUsageStatsRepository },
    { provide: USAGE_STATS_SERVICE, useClass: UsageStatsService },
  ],
})
export class UsageStatsModule {}
