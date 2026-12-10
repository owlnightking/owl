/**
 * 员工档案右侧抽屉 —— 详情（只读 Descriptions + 骨架屏）/ 编辑（本地扩展字段表单）共用。
 * 基础信息（姓名/工号/部门/职级等）来自飞书同步，两种模式均只读；仅本地扩展字段可编辑。
 * 标量字段走 Arco Form（field 绑定）；工作经历 / 证书是动态数组，用本地 state 维护，保存时合并提交。
 * 日期统一 string（YYYY-MM-DD），后端 DTO 用 IsDateString 校验。
 */
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  DatePicker,
  Descriptions,
  Drawer,
  Form,
  Input,
  Notification,
  Skeleton,
  Tag,
} from "@arco-design/web-react";
import { IconDelete, IconPlus } from "@arco-design/web-react/icon";
import { TRANSFER_TYPES, type TransferType } from "@owl/shared";
import { get, put } from "../api/client";

export type ProfileDrawerMode = "detail" | "edit";

interface WorkExperienceItem {
  company: string;
  title: string;
  startAt: string;
  endAt?: string | null;
  description?: string | null;
}

interface CertificateItem {
  name: string;
  issuer?: string | null;
  issuedAt?: string | null;
}

interface EmployeeProfileDetail {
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
  contractDaysLeft: number | null;
  workExperiences: WorkExperienceItem[];
  certificates: CertificateItem[];
}

interface TransferTimelineItem {
  id: number;
  type: TransferType;
  fromValue: string;
  toValue: string;
  effectiveAt: string;
  approvalNo: string | null;
  remark: string | null;
}

interface ProfileFormValues {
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
}

const CONTRACT_TYPE_HINT = "固定期限 / 无固定期限 / 实习";
const DATE_FORMAT = "YYYY-MM-DD";
const EMPTY_EXPERIENCE: WorkExperienceItem = { company: "", title: "", startAt: "" };
const EMPTY_CERTIFICATE: CertificateItem = { name: "" };

function dayLabel(daysLeft: number | null): { text: string; color: string } | null {
  if (daysLeft === null) return null;
  if (daysLeft < 0) return { text: `已过期 ${-daysLeft} 天`, color: "red" };
  if (daysLeft <= 30) return { text: `剩 ${daysLeft} 天`, color: "orange" };
  return { text: `剩 ${daysLeft} 天`, color: "green" };
}

function dateOnly(value: string | null): string | null {
  return value ? value.slice(0, 10) : null;
}

function sectionTitle(text: string) {
  return <div className="mb-2 mt-4 text-sm font-medium text-gray-600 first:mt-0">{text}</div>;
}

interface EmployeeProfileDrawerProps {
  visible: boolean;
  mode: ProfileDrawerMode;
  employeeId: number | null;
  onClose: () => void;
  onSaved: () => void;
}

export function EmployeeProfileDrawer({ visible, mode, employeeId, onClose, onSaved }: EmployeeProfileDrawerProps) {
  const [detail, setDetail] = useState<EmployeeProfileDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [experiences, setExperiences] = useState<WorkExperienceItem[]>([]);
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [transfers, setTransfers] = useState<TransferTimelineItem[]>([]);
  const [form] = Form.useForm<ProfileFormValues>();

  const load = useCallback(
    async (id: number) => {
      setLoading(true);
      try {
        const [data, timeline] = await Promise.all([
          get<EmployeeProfileDetail>(`/talent/employees/${id}`),
          get<TransferTimelineItem[]>(`/talent/transfers/by-user/${id}`).catch(() => []),
        ]);
        setTransfers(timeline);
        setDetail(data);
        setExperiences(data.workExperiences ?? []);
        setCertificates(data.certificates ?? []);
        form.setFieldsValue({
          idCard: data.idCard,
          education: data.education,
          school: data.school,
          major: data.major,
          emergencyContactName: data.emergencyContactName,
          emergencyContactPhone: data.emergencyContactPhone,
          emergencyContactRelation: data.emergencyContactRelation,
          bankName: data.bankName,
          bankAccount: data.bankAccount,
          socialInsuranceNo: data.socialInsuranceNo,
          housingFundNo: data.housingFundNo,
          contractType: data.contractType,
          contractNo: data.contractNo,
          contractStartAt: dateOnly(data.contractStartAt),
          contractEndAt: dateOnly(data.contractEndAt),
        });
      } catch (error) {
        Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载档案失败" });
      } finally {
        setLoading(false);
      }
    },
    [form]
  );

  useEffect(() => {
    if (visible && employeeId !== null) {
      setDetail(null);
      setExperiences([]);
      setCertificates([]);
      setTransfers([]);
      void load(employeeId);
    } else if (!visible) {
      setDetail(null);
    }
  }, [visible, employeeId, load]);

  const patchExperience = (index: number, patch: Partial<WorkExperienceItem>) => {
    setExperiences((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const patchCertificate = (index: number, patch: Partial<CertificateItem>) => {
    setCertificates((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const handleSave = async () => {
    if (employeeId === null) return;
    const values = await form.validate().catch(() => null);
    if (!values) return; // 校验失败由 Form 内联提示
    const invalidExp = experiences.findIndex((item) => item.company.trim() && (!item.title.trim() || !item.startAt));
    if (invalidExp >= 0) {
      Notification.error({ title: "失败", content: `第 ${invalidExp + 1} 条工作经历缺少职位或开始日期` });
      return;
    }
    const invalidCert = certificates.findIndex((item) => !item.name.trim());
    if (invalidCert >= 0) {
      Notification.error({ title: "失败", content: `第 ${invalidCert + 1} 条证书缺少名称` });
      return;
    }
    setSaving(true);
    try {
      await put(`/talent/employees/${employeeId}/profile`, {
        ...values,
        workExperiences: experiences.filter((item) => item.company.trim() || item.title.trim()),
        certificates: certificates.filter((item) => item.name.trim()),
      });
      Notification.success({ title: "成功", content: "档案已保存" });
      onSaved();
      onClose();
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  };

  const contractTag = dayLabel(detail?.contractDaysLeft ?? null);

  return (
    <Drawer
      visible={visible}
      placement="right"
      width={560}
      title={mode === "edit" ? "编辑档案" : "档案详情"}
      unmountOnExit
      footer={mode === "detail" ? null : undefined}
      okText="保存"
      confirmLoading={saving}
      onOk={handleSave}
      onCancel={onClose}
    >
      {loading || !detail ? (
        <Skeleton text={{ rows: 8 }} />
      ) : mode === "detail" ? (
        <div>
          {sectionTitle("基础信息（飞书同步，只读）")}
          <Descriptions
            column={1}
            data={[
              { label: "姓名", value: detail.name },
              { label: "工号", value: detail.employeeNo ?? "-" },
              { label: "部门", value: detail.departmentName ?? "-" },
              { label: "邮箱", value: detail.email ?? "-" },
              {
                label: "职级 / 经验",
                value: (
                  <span>
                    <Tag color="arcoblue">{detail.grade}</Tag>
                    <span className="ml-2 text-gray-700">
                      {detail.exp} / {detail.expCap}
                    </span>
                  </span>
                ),
              },
              {
                label: "合同",
                value: (
                  <span>
                    {detail.contractType ?? "-"}
                    {detail.contractNo ? `（${detail.contractNo}）` : ""}
                    {detail.contractStartAt && detail.contractEndAt
                      ? ` ${detail.contractStartAt.slice(0, 10)} ~ ${detail.contractEndAt.slice(0, 10)}`
                      : ""}
                    {contractTag ? (
                      <Tag color={contractTag.color} className="ml-2">
                        {contractTag.text}
                      </Tag>
                    ) : null}
                  </span>
                ),
              },
            ]}
          />
          {sectionTitle("身份与教育")}
          <Descriptions
            column={1}
            data={[
              { label: "身份证号", value: detail.idCard ?? "-" },
              { label: "学历", value: detail.education ?? "-" },
              { label: "毕业院校", value: detail.school ?? "-" },
              { label: "专业", value: detail.major ?? "-" },
            ]}
          />
          {sectionTitle("紧急联系人")}
          <Descriptions
            column={1}
            data={[
              { label: "姓名", value: detail.emergencyContactName ?? "-" },
              { label: "电话", value: detail.emergencyContactPhone ?? "-" },
              { label: "关系", value: detail.emergencyContactRelation ?? "-" },
            ]}
          />
          {sectionTitle("银行与社保")}
          <Descriptions
            column={1}
            data={[
              { label: "开户行", value: detail.bankName ?? "-" },
              { label: "银行卡号", value: detail.bankAccount ?? "-" },
              { label: "社保账号", value: detail.socialInsuranceNo ?? "-" },
              { label: "公积金账号", value: detail.housingFundNo ?? "-" },
            ]}
          />
          {sectionTitle("工作经历")}
          {detail.workExperiences.length === 0 ? (
            <div className="text-gray-400">暂无</div>
          ) : (
            <div className="flex flex-col gap-2">
              {detail.workExperiences.map((item, index) => (
                <div key={`${item.company}-${index}`} className="text-sm text-gray-700">
                  <span className="font-medium">
                    {item.company} · {item.title}
                  </span>
                  <span className="ml-2 text-gray-400">
                    {item.startAt} ~ {item.endAt ?? "至今"}
                  </span>
                  {item.description ? <div className="text-gray-500">{item.description}</div> : null}
                </div>
              ))}
            </div>
          )}
          {sectionTitle("证书")}
          {detail.certificates.length === 0 ? (
            <div className="text-gray-400">暂无</div>
          ) : (
            <div className="flex flex-col gap-1">
              {detail.certificates.map((item, index) => (
                <div key={`${item.name}-${index}`} className="text-sm text-gray-700">
                  {item.name}
                  {item.issuer ? <span className="ml-2 text-gray-400">{item.issuer}</span> : null}
                  {item.issuedAt ? <span className="ml-2 text-gray-400">{item.issuedAt}</span> : null}
                </div>
              ))}
            </div>
          )}
          {sectionTitle("异动记录")}
          {transfers.length === 0 ? (
            <div className="text-gray-400">暂无</div>
          ) : (
            <div className="flex flex-col gap-2">
              {transfers.map((item) => (
                <div key={item.id} className="text-sm text-gray-700">
                  <span className="mr-2 text-gray-400">{item.effectiveAt.slice(0, 10)}</span>
                  <span className="font-medium">{TRANSFER_TYPES[item.type]}</span>
                  <span className="ml-2">
                    {item.fromValue} → {item.toValue}
                  </span>
                  {item.approvalNo ? <span className="ml-2 text-gray-400">单号 {item.approvalNo}</span> : null}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <Form form={form} layout="vertical">
          {sectionTitle("身份与教育")}
          <Form.Item label="身份证号" field="idCard">
            <Input placeholder="请输入身份证号" allowClear />
          </Form.Item>
          <Form.Item label="学历" field="education">
            <Input placeholder="请输入学历，如 本科" allowClear />
          </Form.Item>
          <Form.Item label="毕业院校" field="school">
            <Input placeholder="请输入毕业院校" allowClear />
          </Form.Item>
          <Form.Item label="专业" field="major">
            <Input placeholder="请输入专业" allowClear />
          </Form.Item>
          {sectionTitle("紧急联系人")}
          <Form.Item label="姓名" field="emergencyContactName">
            <Input placeholder="请输入紧急联系人姓名" allowClear />
          </Form.Item>
          <Form.Item label="电话" field="emergencyContactPhone">
            <Input placeholder="请输入紧急联系电话" allowClear />
          </Form.Item>
          <Form.Item label="关系" field="emergencyContactRelation">
            <Input placeholder="如 配偶 / 父母" allowClear />
          </Form.Item>
          {sectionTitle("银行与社保")}
          <Form.Item label="开户行" field="bankName">
            <Input placeholder="请输入开户行" allowClear />
          </Form.Item>
          <Form.Item label="银行卡号" field="bankAccount">
            <Input placeholder="请输入银行卡号" allowClear />
          </Form.Item>
          <Form.Item label="社保账号" field="socialInsuranceNo">
            <Input placeholder="请输入社保账号" allowClear />
          </Form.Item>
          <Form.Item label="公积金账号" field="housingFundNo">
            <Input placeholder="请输入公积金账号" allowClear />
          </Form.Item>
          {sectionTitle("合同")}
          <Form.Item label="合同类型" field="contractType">
            <Input placeholder={CONTRACT_TYPE_HINT} allowClear />
          </Form.Item>
          <Form.Item label="合同编号" field="contractNo">
            <Input placeholder="请输入合同编号" allowClear />
          </Form.Item>
          <div className="grid grid-cols-2 gap-3">
            <Form.Item label="合同开始日" field="contractStartAt">
              <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} placeholder="选择开始日" allowClear />
            </Form.Item>
            <Form.Item label="合同到期日" field="contractEndAt">
              <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} placeholder="选择到期日" allowClear />
            </Form.Item>
          </div>
          {sectionTitle("工作经历")}
          <div className="flex flex-col gap-3">
            {experiences.map((item, index) => (
              <div key={index} className="rounded border border-gray-200 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm text-gray-500">经历 {index + 1}</span>
                  <Button
                    type="text"
                    status="danger"
                    size="small"
                    icon={<IconDelete />}
                    onClick={() => setExperiences((prev) => prev.filter((_, i) => i !== index))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="col-span-1 text-xs text-gray-500">
                    公司 *
                    <Input
                      size="small"
                      placeholder="公司"
                      value={item.company}
                      onChange={(value) => patchExperience(index, { company: value })}
                    />
                  </label>
                  <label className="col-span-1 text-xs text-gray-500">
                    职位 *
                    <Input
                      size="small"
                      placeholder="职位"
                      value={item.title}
                      onChange={(value) => patchExperience(index, { title: value })}
                    />
                  </label>
                  <label className="col-span-1 text-xs text-gray-500">
                    开始 *
                    <DatePicker
                      style={{ width: "100%" }}
                      size="small"
                      format={DATE_FORMAT}
                      placeholder="开始日"
                      value={item.startAt || undefined}
                      onChange={(value) => patchExperience(index, { startAt: value ?? "" })}
                    />
                  </label>
                  <label className="col-span-1 text-xs text-gray-500">
                    结束
                    <DatePicker
                      style={{ width: "100%" }}
                      size="small"
                      format={DATE_FORMAT}
                      placeholder="留空为至今"
                      allowClear
                      value={item.endAt || undefined}
                      onChange={(value) => patchExperience(index, { endAt: value ?? null })}
                    />
                  </label>
                </div>
                <label className="mt-1 block text-xs text-gray-500">
                  描述
                  <Input.TextArea
                    placeholder="工作内容（可选）"
                    autoSize={{ minRows: 2, maxRows: 4 }}
                    value={item.description ?? ""}
                    onChange={(value) => patchExperience(index, { description: value })}
                  />
                </label>
              </div>
            ))}
            <Button
              type="dashed"
              long
              icon={<IconPlus />}
              onClick={() => setExperiences((prev) => [...prev, { ...EMPTY_EXPERIENCE }])}
            >
              添加经历
            </Button>
          </div>
          {sectionTitle("证书")}
          <div className="flex flex-col gap-3">
            {certificates.map((item, index) => (
              <div key={index} className="rounded border border-gray-200 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm text-gray-500">证书 {index + 1}</span>
                  <Button
                    type="text"
                    status="danger"
                    size="small"
                    icon={<IconDelete />}
                    onClick={() => setCertificates((prev) => prev.filter((_, i) => i !== index))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="col-span-1 text-xs text-gray-500">
                    名称 *
                    <Input
                      size="small"
                      placeholder="证书名称"
                      value={item.name}
                      onChange={(value) => patchCertificate(index, { name: value })}
                    />
                  </label>
                  <label className="col-span-1 text-xs text-gray-500">
                    发证机构
                    <Input
                      size="small"
                      placeholder="可选"
                      value={item.issuer ?? ""}
                      onChange={(value) => patchCertificate(index, { issuer: value })}
                    />
                  </label>
                  <label className="col-span-2 text-xs text-gray-500">
                    发证日期
                    <DatePicker
                      style={{ width: "100%" }}
                      size="small"
                      format={DATE_FORMAT}
                      placeholder="可选"
                      allowClear
                      value={item.issuedAt || undefined}
                      onChange={(value) => patchCertificate(index, { issuedAt: value ?? null })}
                    />
                  </label>
                </div>
              </div>
            ))}
            <Button
              type="dashed"
              long
              icon={<IconPlus />}
              onClick={() => setCertificates((prev) => [...prev, { ...EMPTY_CERTIFICATE }])}
            >
              添加证书
            </Button>
          </div>
        </Form>
      )}
    </Drawer>
  );
}
