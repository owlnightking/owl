import { Module } from "@nestjs/common";
import { PrismaClient } from "@owl/database";
import { PERFORMANCE_AUTO_REPOSITORY } from "./domain/performance-auto.ports";
import { PerformanceAutoService } from "./application/performance-auto.service";
import { PrismaPerformanceAutoRepository } from "./infrastructure/prisma-performance-auto.repository";

@Module({
  providers: [
    PerformanceAutoService,
    {
      provide: PERFORMANCE_AUTO_REPOSITORY,
      useFactory: (prisma: PrismaClient) => new PrismaPerformanceAutoRepository(prisma),
      inject: [PrismaClient],
    },
  ],
  exports: [PerformanceAutoService],
})
export class PerformanceAutoModule {}
