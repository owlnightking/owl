import { Module } from "@nestjs/common";
import { TaskQueuePublisher } from "./task-queue.publisher";
import { TaskQueueConsumer } from "./task-queue.consumer";
import { TaskQueueService } from "./task-queue.service";
import { TaskQueueScheduler } from "./task-queue.scheduler";
import { TaskQueueController } from "./task-queue.controller";
import { BaseDataController } from "./areas/base-data/base-data.controller";
import { BaseDataTasks } from "./areas/base-data/base-data.tasks";
import { ExchangeRateController } from "./areas/exchange-rate/exchange-rate.controller";
import { ExchangeRateTasks } from "./areas/exchange-rate/exchange-rate.tasks";
import { TalentController } from "./areas/talent/talent.controller";
import { TalentTasks } from "./areas/talent/talent.tasks";
import { FeishuSyncModule } from "../modules/feishu-sync/feishu-sync.module";
import { ExchangeRateSyncModule } from "../modules/exchange-rate-sync/exchange-rate-sync.module";
import { ContractReminderModule } from "../modules/contract-reminder/contract-reminder.module";
import { PerformanceAutoModule } from "../modules/performance-auto/performance-auto.module";

@Module({
  imports: [FeishuSyncModule, ExchangeRateSyncModule, ContractReminderModule, PerformanceAutoModule],
  controllers: [TaskQueueController, BaseDataController, ExchangeRateController, TalentController],
  providers: [
    TaskQueuePublisher,
    TaskQueueConsumer,
    TaskQueueService,
    TaskQueueScheduler,
    BaseDataTasks,
    ExchangeRateTasks,
    TalentTasks,
  ],
  exports: [TaskQueueService],
})
export class TaskQueueModule {}
