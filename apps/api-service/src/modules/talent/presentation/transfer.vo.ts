import { ApiProperty } from "@nestjs/swagger";
import { PageMetaVo } from "../../../common/response/page.vo";

export class TransferVo {
  @ApiProperty({ description: "记录 id", example: 1 })
  id!: number;

  @ApiProperty({ description: "员工用户 id", example: 7 })
  userId!: number;

  @ApiProperty({ description: "员工姓名", example: "张三" })
  userName!: string;

  @ApiProperty({ description: "员工头像", nullable: true })
  userAvatar!: string | null;

  @ApiProperty({ description: "工号", nullable: true, example: "E10023" })
  employeeNo!: string | null;

  @ApiProperty({ description: "部门", nullable: true, example: "研发部" })
  departmentName!: string | null;

  @ApiProperty({
    description: "异动类型",
    enum: ["probation", "transfer", "promotion", "salary", "additional_post", "reporting", "resign"],
    example: "transfer",
  })
  type!: string;

  @ApiProperty({ description: "原值", example: "财务与商业中心 / 会计" })
  fromValue!: string;

  @ApiProperty({ description: "新值", example: "品牌与运营中心 / 运营专员" })
  toValue!: string;

  @ApiProperty({ description: "生效日", example: "2026-12-01T00:00:00.000Z" })
  effectiveAt!: string;

  @ApiProperty({ description: "飞书审批单号", nullable: true, example: "AP202612010001" })
  approvalNo!: string | null;

  @ApiProperty({ description: "备注", nullable: true })
  remark!: string | null;

  @ApiProperty({ description: "操作人 id", example: 1 })
  operatorId!: number;

  @ApiProperty({ description: "操作人姓名", nullable: true, example: "李四" })
  operatorName!: string | null;

  @ApiProperty({ description: "创建时间", example: "2026-12-10T10:00:00.000Z" })
  createdAt!: string;
}

export class TransferPageVo extends PageMetaVo {
  @ApiProperty({ description: "异动记录列表", type: [TransferVo] })
  list!: TransferVo[];
}
