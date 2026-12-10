import { Module } from "@nestjs/common";
import { PrismaClient } from "@owl/database";
import { CONTRACT_REMINDER_REPOSITORY } from "./domain/contract-reminder.ports";
import { ContractReminderService } from "./application/contract-reminder.service";
import { PrismaContractReminderRepository } from "./infrastructure/prisma-contract-reminder.repository";

@Module({
  providers: [
    ContractReminderService,
    {
      provide: CONTRACT_REMINDER_REPOSITORY,
      useFactory: (prisma: PrismaClient) => new PrismaContractReminderRepository(prisma),
      inject: [PrismaClient],
    },
  ],
  exports: [ContractReminderService],
})
export class ContractReminderModule {}
