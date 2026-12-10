/** 工作经历明细（存 user.work_experiences JSON 列） */
export interface WorkExperienceItem {
  company: string;
  title: string;
  startAt: string;
  endAt?: string | null;
  description?: string | null;
}

/** 证书明细（存 user.certificates JSON 列） */
export interface CertificateItem {
  name: string;
  issuer?: string | null;
  issuedAt?: string | null;
}

/** 员工档案详情：飞书基础信息（只读）+ 本地扩展字段 */
export interface EmployeeProfileDetail {
  id: number;
  name: string;
  avatar: string | null;
  employeeNo: string | null;
  departmentName: string | null;
  email: string | null;
  status: string;
  grade: string;
  exp: number;
  expCap: number;
  idCard: string | null;
  education: string | null;
  school: string | null;
  major: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
  bankName: string | null;
  bankAccount: string | null;
  socialInsuranceNo: string | null;
  housingFundNo: string | null;
  contractType: string | null;
  contractNo: string | null;
  contractStartAt: string | null;
  contractEndAt: string | null;
  /** 合同到期剩余天数（已过期为负数），无合同为 null —— 派生字段 */
  contractDaysLeft: number | null;
  workExperiences: WorkExperienceItem[];
  certificates: CertificateItem[];
}

/** 更新档案的本地扩展字段（PUT 全量语义：传入即覆盖，null/空串清空） */
export interface ProfileUpdateInput {
  idCard?: string | null;
  education?: string | null;
  school?: string | null;
  major?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRelation?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
  socialInsuranceNo?: string | null;
  housingFundNo?: string | null;
  contractType?: string | null;
  contractNo?: string | null;
  contractStartAt?: string | null;
  contractEndAt?: string | null;
  workExperiences?: WorkExperienceItem[] | null;
  certificates?: CertificateItem[] | null;
}

/** 导出行（CSV 用，字段顺序即列顺序） */
export interface ProfileExportRow {
  name: string;
  employeeNo: string | null;
  departmentName: string | null;
  grade: string;
  email: string | null;
  idCard: string | null;
  education: string | null;
  school: string | null;
  major: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
  bankName: string | null;
  bankAccount: string | null;
  socialInsuranceNo: string | null;
  housingFundNo: string | null;
  contractType: string | null;
  contractNo: string | null;
  contractStartAt: string | null;
  contractEndAt: string | null;
}

export interface ProfileExportQuery {
  keyword?: string;
  grade?: string;
}

export interface ProfileRepositoryPort {
  getDetail(id: number): Promise<EmployeeProfileDetail | null>;
  update(id: number, input: ProfileUpdateInput): Promise<boolean>;
  listForExport(query: ProfileExportQuery): Promise<ProfileExportRow[]>;
}

export const PROFILE_REPOSITORY = Symbol("PROFILE_REPOSITORY");
export const PROFILE_SERVICE = Symbol("PROFILE_SERVICE");
