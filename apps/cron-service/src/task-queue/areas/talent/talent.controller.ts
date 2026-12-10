import { Body, Controller, Post } from "@nestjs/common";
import { ApiCreatedResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { TaskQueueService } from "../../task-queue.service";
import { DispatchTaskDto } from "../../dto/dispatch-task.dto";
import { ok } from "../../../common/response/api-response";
import { TalentDispatchVo } from "./talent.vo";

@ApiTags("人才中心任务")
@Controller("task-queue/talent")
export class TalentController {
  constructor(private readonly taskQueueService: TaskQueueService) {}

  @Post()
  @ApiOperation({ summary: "投递人才中心任务（默认合同到期提醒）" })
  @ApiCreatedResponse({ description: "投递成功", type: TalentDispatchVo })
  async dispatch(@Body() dto: DispatchTaskDto) {
    return ok(await this.taskQueueService.dispatch("talent", dto.name ?? dto.task ?? "contract-reminder", dto.params));
  }
}
