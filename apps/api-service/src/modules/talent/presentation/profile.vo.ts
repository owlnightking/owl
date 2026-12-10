import { ApiProperty } from "@nestjs/swagger";

export class WorkExperienceVo {
  @ApiProperty({ description: "公司", example: "某某科技" })
  company!: string;

  @ApiProperty({ description: "职位", example: "前端工程师" })
  title!: string;

  @ApiProperty({ description: "开始日期", example: "2020-06-01" })
  startAt!: string;

  @ApiProperty({ description: "结束日期", nullable: true, example: "2023-05-31" })
  endAt!: string | null;

  @ApiProperty({ description: "工作描述", nullable: true })
  description!: string | null;
}

export class CertificateVo {
  @ApiProperty({ description: "证书名称", example: "PMP" })
  name!: string;

  @ApiProperty({ description: "发证机构", nullable: true, example: "PMI" })
  issuer!: string | null;

  @ApiProperty({ description: "发证日期", nullable: true, example: "2024-03-01" })
  issuedAt!: string | null;
}

export class EmployeeProfileVo {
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

  @ApiProperty({ description: "邮箱", nullable: true })
  email!: string | null;

  @ApiProperty({ description: "在职状态", enum: ["active", "inactive"], example: "active" })
  status!: string;

  @ApiProperty({ description: "当前职级", example: "G2" })
  grade!: string;

  @ApiProperty({ description: "当前经验值", example: 1200 })
  exp!: number;

  @ApiProperty({ description: "职级经验上限", example: 2000 })
  expCap!: number;

  @ApiProperty({ description: "身份证号", nullable: true })
  idCard!: string | null;

  @ApiProperty({ description: "学历", nullable: true, example: "本科" })
  education!: string | null;

  @ApiProperty({ description: "毕业院校", nullable: true })
  school!: string | null;

  @ApiProperty({ description: "专业", nullable: true })
  major!: string | null;

  @ApiProperty({ description: "紧急联系人", nullable: true })
  emergencyContactName!: string | null;

  @ApiProperty({ description: "紧急联系电话", nullable: true })
  emergencyContactPhone!: string | null;

  @ApiProperty({ description: "紧急联系人关系", nullable: true, example: "配偶" })
  emergencyContactRelation!: string | null;

  @ApiProperty({ description: "开户行", nullable: true })
  bankName!: string | null;

  @ApiProperty({ description: "银行卡号", nullable: true })
  bankAccount!: string | null;

  @ApiProperty({ description: "社保账号", nullable: true })
  socialInsuranceNo!: string | null;

  @ApiProperty({ description: "公积金账号", nullable: true })
  housingFundNo!: string | null;

  @ApiProperty({ description: "合同类型", nullable: true, example: "固定期限" })
  contractType!: string | null;

  @ApiProperty({ description: "合同编号", nullable: true })
  contractNo!: string | null;

  @ApiProperty({ description: "合同开始日", nullable: true, example: "2025-01-01T00:00:00.000Z" })
  contractStartAt!: string | null;

  @ApiProperty({ description: "合同到期日", nullable: true, example: "2027-01-01T00:00:00.000Z" })
  contractEndAt!: string | null;

  @ApiProperty({ description: "合同到期剩余天数（负数为已过期），无合同为 null", example: 365 })
  contractDaysLeft!: number | null;

  @ApiProperty({ description: "工作经历", type: [WorkExperienceVo] })
  workExperiences!: WorkExperienceVo[];

  @ApiProperty({ description: "证书", type: [CertificateVo] })
  certificates!: CertificateVo[];
}

export class ProfileUpdateResultVo {
  @ApiProperty({ description: "是否更新成功", example: true })
  updated!: boolean;
}

export class ProfileExportVo {
  @ApiProperty({ description: "文件名", example: "员工档案_2026-12-10.csv" })
  filename!: string;

  @ApiProperty({ description: "CSV 文本内容（含 BOM）" })
  content!: string;
}
