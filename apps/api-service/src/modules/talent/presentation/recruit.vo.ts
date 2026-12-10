import { ApiProperty } from "@nestjs/swagger";
import { PageMetaVo } from "../../../common/response/page.vo";

export class RequirementVo {
  @ApiProperty({ description: "需求 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "岗位名称", example: "前端工程师" })
  title!: string;

  @ApiProperty({ description: "部门名称（快照）", nullable: true, example: "流程与IT中心" })
  departmentName!: string | null;

  @ApiProperty({ description: "招聘人数", example: 2 })
  headcount!: number;

  @ApiProperty({ description: "岗位要求", nullable: true })
  requirement!: string | null;

  @ApiProperty({ description: "状态", enum: ["open", "paused", "closed"], example: "open" })
  status!: string;

  @ApiProperty({ description: "负责人 id", nullable: true, example: 1 })
  ownerId!: number | null;

  @ApiProperty({ description: "负责人姓名", nullable: true, example: "李四" })
  ownerName!: string | null;

  @ApiProperty({ description: "备注", nullable: true })
  remark!: string | null;

  @ApiProperty({ description: "已关联候选人数", example: 3 })
  candidateCount!: number;

  @ApiProperty({ description: "创建时间", example: "2026-12-10T10:00:00.000Z" })
  createdAt!: string;

  @ApiProperty({ description: "更新时间", example: "2026-12-10T10:00:00.000Z" })
  updatedAt!: string;
}

export class RequirementPageVo extends PageMetaVo {
  @ApiProperty({ description: "招聘需求列表", type: [RequirementVo] })
  list!: RequirementVo[];
}

export class InterviewRoundVo {
  @ApiProperty({ description: "轮次 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "轮次序号（从 1 开始）", example: 1 })
  roundNo!: number;

  @ApiProperty({ description: "面试官姓名", nullable: true, example: "王五" })
  interviewerName!: string | null;

  @ApiProperty({ description: "面试时间", nullable: true, example: "2026-12-12T06:00:00.000Z" })
  scheduledAt!: string | null;

  @ApiProperty({ description: "结果", enum: ["pending", "pass", "fail"], example: "pending" })
  result!: string;

  @ApiProperty({ description: "评分（0-100）", nullable: true, example: 85 })
  score!: number | null;

  @ApiProperty({ description: "评语", nullable: true })
  comment!: string | null;
}

export class JobOfferVo {
  @ApiProperty({ description: "Offer id", example: 1 })
  id!: number;

  @ApiProperty({ description: "Offer 岗位", example: "前端工程师" })
  title!: string;

  @ApiProperty({ description: "月薪（元）", nullable: true, example: 25000 })
  salary!: number | null;

  @ApiProperty({ description: "预计入职日", nullable: true, example: "2026-12-20T00:00:00.000Z" })
  expectedOnboardAt!: string | null;

  @ApiProperty({ description: "飞书审批单号", nullable: true })
  approvalNo!: string | null;

  @ApiProperty({
    description: "Offer 状态",
    enum: ["draft", "sent", "accepted", "rejected", "onboarded"],
    example: "sent",
  })
  status!: string;

  @ApiProperty({ description: "备注", nullable: true })
  remark!: string | null;
}

export class CandidateVo {
  @ApiProperty({ description: "候选人 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "关联招聘需求 id", nullable: true, example: 1 })
  requirementId!: number | null;

  @ApiProperty({ description: "关联需求岗位", nullable: true, example: "前端工程师" })
  requirementTitle!: string | null;

  @ApiProperty({ description: "姓名", example: "张三" })
  name!: string;

  @ApiProperty({ description: "手机号", example: "13800000000" })
  mobile!: string;

  @ApiProperty({ description: "邮箱", nullable: true })
  email!: string | null;

  @ApiProperty({ description: "渠道", nullable: true, enum: ["boss", "referral", "lagou", "campus", "other"] })
  source!: string | null;

  @ApiProperty({
    description: "状态",
    enum: ["screening", "interview", "offer", "hired", "rejected", "pool"],
    example: "screening",
  })
  status!: string;

  @ApiProperty({ description: "当前公司", nullable: true })
  currentCompany!: string | null;

  @ApiProperty({ description: "当前职位", nullable: true })
  currentTitle!: string | null;

  @ApiProperty({ description: "期望月薪（元）", nullable: true, example: 20000 })
  expectedSalary!: number | null;

  @ApiProperty({ description: "招聘负责人 id", nullable: true })
  ownerId!: number | null;

  @ApiProperty({ description: "入职后绑定的系统用户 id", nullable: true })
  userId!: number | null;

  @ApiProperty({ description: "备注", nullable: true })
  remark!: string | null;

  @ApiProperty({ description: "面试轮次数", example: 2 })
  roundCount!: number;

  @ApiProperty({ description: "创建时间", example: "2026-12-10T10:00:00.000Z" })
  createdAt!: string;
}

export class CandidateDetailVo extends CandidateVo {
  @ApiProperty({ description: "面试轮次", type: [InterviewRoundVo] })
  rounds!: InterviewRoundVo[];

  @ApiProperty({ description: "Offer 列表（倒序）", type: [JobOfferVo] })
  offers!: JobOfferVo[];
}

export class CandidatePageVo extends PageMetaVo {
  @ApiProperty({ description: "候选人列表", type: [CandidateVo] })
  list!: CandidateVo[];
}
