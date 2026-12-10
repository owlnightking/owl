import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ContractReminderService } from "../../../modules/contract-reminder/application/contract-reminder.service";
import { PerformanceAutoService } from "../../../modules/performance-auto/application/performance-auto.service";
import { registerTask } from "../../task-registry";

@Injectable()
export class TalentTasks implements OnModuleInit {
  private readonly logger = new Logger(TalentTasks.name);

  constructor(
    private readonly contractReminderService: ContractReminderService,
    private readonly performanceAutoService: PerformanceAutoService
  ) {}

  onModuleInit() {
    registerTask("talent", "contract-reminder", () => this.contractReminder());
    registerTask("talent", "performance-auto", () => this.performanceAuto());
    this.logger.log("Registered task handler: talent:contract-reminder, talent:performance-auto");
  }

  async contractReminder() {
    this.logger.log("Executing talent:contract-reminder task");
    await this.contractReminderService.execute();
  }

  async performanceAuto() {
    this.logger.log("Executing talent:performance-auto task");
    await this.performanceAutoService.execute();
  }
}
