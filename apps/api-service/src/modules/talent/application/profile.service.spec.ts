import { describe, expect, it, vi } from "vitest";
import { NotFoundException } from "@nestjs/common";
import { ProfileService } from "./profile.service";
import { type EmployeeProfileDetail, type ProfileRepositoryPort } from "../domain/profile.ports";

const EMPLOYEE_ID = 7;
const MISSING_EMPLOYEE_ID = 999;
const EMPLOYEE_NO = "E10023";
const CSV_FILENAME_PREFIX = "员工档案_";
const CSV_FILENAME_SUFFIX = ".csv";
function makeDetail(overrides: Partial<EmployeeProfileDetail> = {}): EmployeeProfileDetail {
  return {
    id: 7,
    name: "张三",
    avatar: null,
    employeeNo: EMPLOYEE_NO,
    departmentName: "研发部",
    email: "zhangsan@example.com",
    status: "active",
    grade: "G2",
    exp: 1200,
    expCap: 2000,
    idCard: null,
    education: null,
    school: null,
    major: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    emergencyContactRelation: null,
    bankName: null,
    bankAccount: null,
    socialInsuranceNo: null,
    housingFundNo: null,
    contractType: null,
    contractNo: null,
    contractStartAt: null,
    contractEndAt: null,
    contractDaysLeft: null,
    workExperiences: [],
    certificates: [],
    ...overrides,
  };
}

function makeRepo(overrides: Partial<ProfileRepositoryPort> = {}): ProfileRepositoryPort {
  return {
    getDetail: vi.fn(async () => makeDetail()),
    update: vi.fn(async () => true),
    listForExport: vi.fn(async () => []),
    ...overrides,
  };
}

describe("ProfileService", () => {
  it("成功路径：getDetail 返回档案详情", async () => {
    const repo = makeRepo();
    const service = new ProfileService(repo);
    const detail = await service.getDetail(7);
    expect(detail.id).toBe(EMPLOYEE_ID);
    expect(repo.getDetail).toHaveBeenCalledWith(EMPLOYEE_ID);
  });

  it("失败路径：员工不存在时 getDetail 抛 NotFoundException", async () => {
    const repo = makeRepo({ getDetail: vi.fn(async () => null) });
    const service = new ProfileService(repo);
    await expect(service.getDetail(MISSING_EMPLOYEE_ID)).rejects.toBeInstanceOf(NotFoundException);
  });

  it("成功路径：updateProfile 更新存在员工返回", async () => {
    const repo = makeRepo();
    const service = new ProfileService(repo);
    await expect(service.updateProfile(EMPLOYEE_ID, { education: "本科" })).resolves.toBeUndefined();
    expect(repo.update).toHaveBeenCalledWith(EMPLOYEE_ID, { education: "本科" });
  });

  it("失败路径：更新不存在员工抛 NotFoundException", async () => {
    const repo = makeRepo({ update: vi.fn(async () => false) });
    const service = new ProfileService(repo);
    await expect(service.updateProfile(MISSING_EMPLOYEE_ID, { education: "本科" })).rejects.toBeInstanceOf(
      NotFoundException
    );
  });

  it("成功路径：exportCsv 输出带表头与 BOM 的 CSV", async () => {
    const repo = makeRepo({
      listForExport: vi.fn(async () => [
        {
          name: "张三",
          employeeNo: EMPLOYEE_NO,
          departmentName: "研发部",
          grade: "G2",
          email: "a@b.c",
          idCard: null,
          education: "本科",
          school: null,
          major: null,
          emergencyContactName: null,
          emergencyContactPhone: null,
          emergencyContactRelation: null,
          bankName: null,
          bankAccount: null,
          socialInsuranceNo: null,
          housingFundNo: null,
          contractType: null,
          contractNo: null,
          contractStartAt: null,
          contractEndAt: null,
        },
      ]),
    });
    const service = new ProfileService(repo);
    const result = await service.exportCsv({ keyword: "张" });
    expect(result.filename.startsWith(CSV_FILENAME_PREFIX)).toBe(true);
    expect(result.filename.endsWith(CSV_FILENAME_SUFFIX)).toBe(true);
    expect(result.content.startsWith("\uFEFF")).toBe(true);
    const lines = result.content.replace("\uFEFF", "").split("\r\n");
    expect(lines[0]).toContain("姓名");
    expect(lines[1]).toContain("张三");
    expect(lines).toHaveLength(2);
    expect(repo.listForExport).toHaveBeenCalledWith({ keyword: "张" });
  });

  it("成功路径：含逗号与引号的字段被正确转义", async () => {
    const repo = makeRepo({
      listForExport: vi.fn(async () => [
        {
          name: '张,三 "小"',
          employeeNo: null,
          departmentName: null,
          grade: "G1",
          email: null,
          idCard: null,
          education: null,
          school: null,
          major: null,
          emergencyContactName: null,
          emergencyContactPhone: null,
          emergencyContactRelation: null,
          bankName: null,
          bankAccount: null,
          socialInsuranceNo: null,
          housingFundNo: null,
          contractType: null,
          contractNo: null,
          contractStartAt: null,
          contractEndAt: null,
        },
      ]),
    });
    const service = new ProfileService(repo);
    const result = await service.exportCsv({});
    expect(result.content).toContain('"张,三 ""小"""');
  });
});
