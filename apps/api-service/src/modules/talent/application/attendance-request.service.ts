import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  ATTENDANCE_REPOSITORY,
  type AttendanceRepositoryPort,
  type AttendanceRequestCreateInput,
  type AttendanceRequestItem,
  type AttendanceRequestQuery,
} from "../domain/attendance.ports";

const LEAVE_TYPE_REQUIRED = "leave";

@Injectable()
export class AttendanceRequestService {
  constructor(@Inject(ATTENDANCE_REPOSITORY) private readonly repo: AttendanceRepositoryPort) {}

  async list(query: AttendanceRequestQuery): Promise<{ items: AttendanceRequestItem[]; total: number }> {
    return this.repo.listRequests(query);
  }

  async create(input: AttendanceRequestCreateInput): Promise<AttendanceRequestItem> {
    if (input.type === LEAVE_TYPE_REQUIRED && !input.leaveTypeId) {
      throw new BadRequestException("请假必须选择假期类型");
    }
    if (input.quantity <= 0) throw new BadRequestException("数量必须大于 0");
    if (input.endAt < input.startAt) throw new BadRequestException("结束日期不能早于开始日期");
    return this.repo.createRequest(input);
  }

  /** 审批：仅待审批可变更；重复审批返回冲突 */
  async decide(id: number, status: "approved" | "rejected", approverId: number, remark: string | null): Promise<void> {
    const result = await this.repo.decideRequest(id, status, approverId, remark);
    if (result === "not_found") throw new NotFoundException("申请不存在");
    if (result === "not_pending") throw new ConflictException("该申请已处理，不能重复审批");
  }
}
