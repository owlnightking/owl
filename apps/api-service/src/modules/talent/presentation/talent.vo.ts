import { ApiProperty } from "@nestjs/swagger";
import { PageMetaVo } from "../../../common/response/page.vo";

export class ActiveApplicationVo {
  @ApiProperty({ description: "晋升申请 id", example: 12 })
  id!: number;

  @ApiProperty({ description: "状态", enum: ["applied", "defending"], example: "applied" })
  status!: string;

  @ApiProperty({ description: "目标职级", example: "G3" })
  toGrade!: string;

  @ApiProperty({ description: "申请时间", example: "2026-11-28T10:00:00.000Z" })
  createdAt!: string;
}

export class MyGradeVo {
  @ApiProperty({ description: "当前职级", example: "G2" })
  grade!: string;

  @ApiProperty({ description: "当前经验值", example: 2000 })
  exp!: number;

  @ApiProperty({ description: "当前职级经验上限", example: 2000 })
  expCap!: number;

  @ApiProperty({ description: "经验进度百分比（0-100）", example: 100 })
  progress!: number;

  @ApiProperty({ description: "经验是否已达上限，可发起晋升", example: true })
  canUpgrade!: boolean;

  @ApiProperty({ description: "可申请的目标职级", example: ["G3", "M0"], type: [String] })
  upgradeTargets!: string[];

  @ApiProperty({ description: "晋升失败累计次数（成功后清零）", example: 0 })
  failCount!: number;

  @ApiProperty({ description: "进行中的晋升申请", nullable: true, type: ActiveApplicationVo })
  activeApplication!: ActiveApplicationVo | null;
}

export class PromotionVo {
  @ApiProperty({ description: "申请 id", example: 12 })
  id!: number;

  @ApiProperty({ description: "申请人 id", example: 7 })
  userId!: number;

  @ApiProperty({ description: "申请人姓名", example: "张三" })
  userName!: string;

  @ApiProperty({ description: "申请人头像", nullable: true })
  userAvatar!: string | null;

  @ApiProperty({ description: "工号", nullable: true, example: "E10023" })
  employeeNo!: string | null;

  @ApiProperty({ description: "申请时职级", example: "G2" })
  fromGrade!: string;

  @ApiProperty({ description: "目标职级", example: "G3" })
  toGrade!: string;

  @ApiProperty({ description: "申请线路", enum: ["G", "M"], example: "G" })
  track!: string;

  @ApiProperty({
    description: "状态",
    enum: ["applied", "defending", "succeeded", "failed"],
    example: "applied",
  })
  status!: string;

  @ApiProperty({ description: "答辩材料飞书链接", nullable: true })
  defenseMaterialUrl!: string | null;

  @ApiProperty({ description: "答辩老师 id", nullable: true, example: 3 })
  defenseTeacherId!: number | null;

  @ApiProperty({ description: "答辩老师姓名", nullable: true, example: "李四" })
  defenseTeacherName!: string | null;

  @ApiProperty({ description: "答辩评语", nullable: true })
  defenseComment!: string | null;

  @ApiProperty({ description: "答辩时间", nullable: true, example: "2026-11-28T10:00:00.000Z" })
  defendedAt!: string | null;

  @ApiProperty({ description: "审批人 id", nullable: true, example: 1 })
  approverId!: number | null;

  @ApiProperty({ description: "同意时间", nullable: true, example: "2026-11-27T10:00:00.000Z" })
  approvedAt!: string | null;

  @ApiProperty({ description: "申请时间", example: "2026-11-26T10:00:00.000Z" })
  createdAt!: string;
}

export class PromotionPageVo extends PageMetaVo {
  @ApiProperty({ description: "晋升申请列表", type: [PromotionVo] })
  list!: PromotionVo[];
}

export class EmployeeVo {
  @ApiProperty({ description: "用户 id", example: 7 })
  id!: number;

  @ApiProperty({ description: "姓名", example: "张三" })
  name!: string;

  @ApiProperty({ description: "头像", nullable: true })
  avatar!: string | null;

  @ApiProperty({ description: "工号", nullable: true, example: "E10023" })
  employeeNo!: string | null;

  @ApiProperty({ description: "部门", nullable: true, example: "研发部" })
  departmentName!: string | null;

  @ApiProperty({ description: "当前职级", example: "G2" })
  grade!: string;

  @ApiProperty({ description: "当前经验值", example: 1200 })
  exp!: number;

  @ApiProperty({ description: "职级经验上限", example: 2000 })
  expCap!: number;

  @ApiProperty({ description: "本自然年是否已发放年度经验", example: false })
  grantedThisYear!: boolean;
}

export class EmployeePageVo extends PageMetaVo {
  @ApiProperty({ description: "员工档案列表", type: [EmployeeVo] })
  list!: EmployeeVo[];
}

export class GradeOptionVo {
  @ApiProperty({ description: "职级代码", example: "G2" })
  grade!: string;

  @ApiProperty({ description: "经验上限", example: 2000 })
  expCap!: number;

  @ApiProperty({ description: "所属线路", enum: ["G", "M"], example: "G" })
  track!: string;
}

export class GrantExpVo {
  @ApiProperty({ description: "本次发放经验值", example: 600 })
  amount!: number;

  @ApiProperty({ description: "发放自然年", example: 2026 })
  year!: number;
}
