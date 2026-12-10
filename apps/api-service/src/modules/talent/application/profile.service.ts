import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  PROFILE_REPOSITORY,
  type EmployeeProfileDetail,
  type ProfileExportQuery,
  type ProfileExportRow,
  type ProfileRepositoryPort,
  type ProfileUpdateInput,
} from "../domain/profile.ports";

const CSV_HEADERS = [
  "姓名",
  "工号",
  "部门",
  "职级",
  "邮箱",
  "身份证号",
  "学历",
  "毕业院校",
  "专业",
  "紧急联系人",
  "紧急联系电话",
  "关系",
  "开户行",
  "银行卡号",
  "社保账号",
  "公积金账号",
  "合同类型",
  "合同编号",
  "合同开始日",
  "合同到期日",
] as const;

const CSV_BOM = "\uFEFF";
const CSV_FILENAME_DATE_FORMATTER = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** CSV 单元格转义：含逗号/引号/换行时加引号，内部引号翻倍 */
function csvCell(value: string | null): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function isoDateOnly(value: string | null): string {
  return value ? value.slice(0, 10) : "";
}

@Injectable()
export class ProfileService {
  constructor(@Inject(PROFILE_REPOSITORY) private readonly repo: ProfileRepositoryPort) {}

  async getDetail(id: number): Promise<EmployeeProfileDetail> {
    const detail = await this.repo.getDetail(id);
    if (!detail) throw new NotFoundException("员工不存在");
    return detail;
  }

  async updateProfile(id: number, input: ProfileUpdateInput): Promise<void> {
    const found = await this.repo.update(id, input);
    if (!found) throw new NotFoundException("员工不存在");
  }

  /** 按当前筛选条件导出全量档案 CSV（含 BOM，Excel 直接打开不乱码） */
  async exportCsv(query: ProfileExportQuery): Promise<{ filename: string; content: string }> {
    const rows = await this.repo.listForExport(query);
    const lines = [CSV_HEADERS.join(",")];
    for (const row of rows) {
      lines.push(this.toCsvLine(row));
    }
    const date = CSV_FILENAME_DATE_FORMATTER.format(new Date()).replace(/\//g, "-");
    return {
      filename: `员工档案_${date}.csv`,
      content: CSV_BOM + lines.join("\r\n"),
    };
  }

  private toCsvLine(row: ProfileExportRow): string {
    return [
      row.name,
      row.employeeNo,
      row.departmentName,
      row.grade,
      row.email,
      row.idCard,
      row.education,
      row.school,
      row.major,
      row.emergencyContactName,
      row.emergencyContactPhone,
      row.emergencyContactRelation,
      row.bankName,
      row.bankAccount,
      row.socialInsuranceNo,
      row.housingFundNo,
      row.contractType,
      row.contractNo,
      isoDateOnly(row.contractStartAt),
      isoDateOnly(row.contractEndAt),
    ]
      .map(csvCell)
      .join(",");
  }
}
