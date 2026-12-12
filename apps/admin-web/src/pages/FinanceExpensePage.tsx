/**
 * 报销与借款 —— 页面级小 tab：报销单（登记/审批/付款→凭证）、借款、工资入账（月度汇总接收→三张凭证）。
 * 付款要求飞书审批单号；飞书审批实例导入接口已预留（幂等），页面以手工登记为主。
 */
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  DatePicker,
  Drawer,
  Form,
  Input,
  InputNumber,
  Notification,
  Pagination,
  Popconfirm,
  Select,
  Spin,
  Table,
  Tabs,
  Tag,
  Tooltip,
} from "@arco-design/web-react";
import { IconPlus, IconSearch } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import { get, post } from "../api/client";
import { Can } from "../components/Can";
import { AccountPicker } from "../components/finance/AccountPicker";

interface ClaimItem {
  id: number;
  claimNo: string;
  userName: string;
  accountCode: string;
  accountName: string;
  amount: string;
  summary: string;
  status: "draft" | "approved" | "paid" | "rejected";
  approvalNo: string | null;
  invoiceNos: string[];
  loanWriteOff: string;
  occurredAt: string;
}

interface LoanItem {
  id: number;
  userName: string;
  amount: string;
  loanDate: string;
  status: "outstanding" | "cleared";
  writeOffAmount: string;
  approvalNo: string | null;
}

interface PayrollRow {
  departmentName: string;
  gross: string;
  socialInsurance: string;
  tax: string;
}

type TabKey = "claims" | "loans" | "payroll";

const DATE_FORMAT = "YYYY-MM-DD";
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const DEFAULT_PAGE_SIZE = 10;
const STATUS_COLOR: Record<ClaimItem["status"], string> = {
  draft: "gray",
  approved: "arcoblue",
  paid: "green",
  rejected: "red",
};
const STATUS_TEXT: Record<ClaimItem["status"], string> = {
  draft: "草稿",
  approved: "已通过",
  paid: "已付款",
  rejected: "已拒绝",
};

function notifyError(error: unknown, fallback: string) {
  Notification.error({ title: "失败", content: error instanceof Error ? error.message : fallback });
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function currentMonth(): string {
  return today().slice(0, 7);
}

export function FinanceExpensePage() {
  const [tab, setTab] = useState<TabKey>("claims");
  const [claims, setClaims] = useState<ClaimItem[]>([]);
  const [claimTotal, setClaimTotal] = useState(0);
  const [claimPage, setClaimPage] = useState(1);
  const [claimPageSize, setClaimPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimDrawer, setClaimDrawer] = useState(false);
  const [claimForm] = Form.useForm<{
    userId?: number;
    accountId?: number;
    amount?: number;
    summary?: string;
    approvalNo?: string;
    invoiceNos?: string;
    loanId?: number;
    occurredAt?: string;
    remark?: string;
  }>();

  const [loans, setLoans] = useState<LoanItem[]>([]);
  const [loanLoading, setLoanLoading] = useState(false);
  const [loanDrawer, setLoanDrawer] = useState(false);
  const [loanForm] = Form.useForm<{
    userId?: number;
    amount?: number;
    loanDate?: string;
    approvalNo?: string;
    remark?: string;
  }>();

  const [payrollPeriod, setPayrollPeriod] = useState(currentMonth());
  const [payrollRows, setPayrollRows] = useState<PayrollRow[]>([]);
  const [payrollStatus, setPayrollStatus] = useState<string>("未接收");
  const [payrollLoading, setPayrollLoading] = useState(false);
  const [payrollForm] = Form.useForm<{
    departmentName?: string;
    gross?: number;
    socialInsurance?: number;
    tax?: number;
  }>();

  const [employeeOptions, setEmployeeOptions] = useState<{ id: number; name: string; employeeNo: string | null }[]>([]);
  const [employeeLoading, setEmployeeLoading] = useState(false);
  const [bankAccountId, setBankAccountId] = useState<number | undefined>(undefined);
  const [bankAccounts, setBankAccounts] = useState<{ id: number; name: string }[]>([]);

  const searchEmployees = async (keyword: string) => {
    setEmployeeLoading(true);
    try {
      const response = await get<{ list: { id: number; name: string; employeeNo: string | null }[] }>(
        "/talent/employees",
        {
          keyword: keyword || undefined,
          page: 1,
          pageSize: 20,
        }
      );
      setEmployeeOptions(response.list);
    } catch (error) {
      notifyError(error, "员工搜索失败");
    } finally {
      setEmployeeLoading(false);
    }
  };

  const loadClaims = useCallback(async (page: number, pageSize: number) => {
    setClaimLoading(true);
    try {
      const response = await get<{ list: ClaimItem[]; total: number }>("/finance/expense-claims", { page, pageSize });
      setClaims(response.list);
      setClaimTotal(response.total);
    } catch (error) {
      notifyError(error, "加载失败");
    } finally {
      setClaimLoading(false);
    }
  }, []);

  const loadLoans = useCallback(async () => {
    setLoanLoading(true);
    try {
      setLoans(await get<LoanItem[]>("/finance/loans"));
    } catch (error) {
      notifyError(error, "加载失败");
    } finally {
      setLoanLoading(false);
    }
  }, []);

  const loadPayroll = useCallback(async () => {
    setPayrollLoading(true);
    try {
      const data = await get<{ rows: PayrollRow[]; voucherIds: number[] } | null>("/finance/payroll-pushes", {
        period: payrollPeriod,
      });
      if (data) {
        setPayrollRows(data.rows);
        setPayrollStatus(`已接收（凭证 ${data.voucherIds.join("、")}）`);
      } else {
        setPayrollRows([]);
        setPayrollStatus("未接收");
      }
      const accounts = await get<{ id: number; name: string }[]>("/finance/bank-accounts");
      setBankAccounts(accounts);
    } catch (error) {
      notifyError(error, "加载失败");
    } finally {
      setPayrollLoading(false);
    }
  }, [payrollPeriod]);

  useEffect(() => {
    void loadClaims(claimPage, claimPageSize);
  }, [claimPage, claimPageSize, loadClaims]);

  const openTab = (key: TabKey) => {
    setTab(key);
    if (key === "claims") void loadClaims(claimPage, claimPageSize);
    if (key === "loans") void loadLoans();
    if (key === "payroll") void loadPayroll();
  };

  const saveClaim = async () => {
    const values = await claimForm.validate().catch(() => null);
    if (!values) return;
    try {
      await post("/finance/expense-claims", {
        ...values,
        amount: String(values.amount ?? 0),
        invoiceNos: values.invoiceNos ? values.invoiceNos.split(/[\s,，]+/).filter(Boolean) : [],
        fileIds: [],
        loanId: values.loanId ?? null,
      });
      Notification.success({ title: "成功", content: "报销单已登记" });
      setClaimDrawer(false);
      void loadClaims(claimPage, claimPageSize);
    } catch (error) {
      notifyError(error, "保存失败");
    }
  };

  const actClaim = async (record: ClaimItem, action: "approve" | "reject") => {
    try {
      await post(`/finance/expense-claims/${record.id}/${action}`);
      Notification.success({ title: "成功", content: action === "approve" ? "已通过" : "已拒绝" });
      void loadClaims(claimPage, claimPageSize);
    } catch (error) {
      notifyError(error, "操作失败");
    }
  };

  const payClaim = async (record: ClaimItem) => {
    if (!bankAccountId) {
      Notification.warning({ title: "提示", content: "请先在上方选择付款资金账户" });
      return;
    }
    try {
      await post(`/finance/expense-claims/${record.id}/pay`, { bankAccountId, paidAt: today() });
      Notification.success({ title: "成功", content: "已付款并生成凭证草稿" });
      void loadClaims(claimPage, claimPageSize);
    } catch (error) {
      notifyError(error, "付款失败");
    }
  };

  const saveLoan = async () => {
    const values = await loanForm.validate().catch(() => null);
    if (!values) return;
    try {
      await post("/finance/loans", { ...values, amount: String(values.amount ?? 0) });
      Notification.success({ title: "成功", content: "借款已登记" });
      setLoanDrawer(false);
      void loadLoans();
    } catch (error) {
      notifyError(error, "保存失败");
    }
  };

  const addPayrollRow = async () => {
    const values = await payrollForm.validate().catch(() => null);
    if (!values) return;
    setPayrollRows((prev) => [
      ...prev,
      {
        departmentName: values.departmentName ?? "",
        gross: String(values.gross ?? 0),
        socialInsurance: String(values.socialInsurance ?? 0),
        tax: String(values.tax ?? 0),
      },
    ]);
    payrollForm.resetFields();
  };

  const receivePayroll = async () => {
    try {
      const result = await post<{ period: string; voucherIds: number[] } | "duplicate">("/finance/payroll-pushes", {
        period: payrollPeriod,
        rows: payrollRows,
      });
      if (result === "duplicate") {
        Notification.warning({ title: "提示", content: "该期间已接收过汇总，不重复生成" });
      } else {
        Notification.success({ title: "成功", content: `已生成凭证：${result.voucherIds.join("、")}` });
      }
      void loadPayroll();
    } catch (error) {
      notifyError(error, "接收失败");
    }
  };

  const claimColumns: ColumnProps<ClaimItem>[] = [
    { title: "单号", dataIndex: "claimNo", width: 130 },
    { title: "员工", dataIndex: "userName", width: 100 },
    {
      title: "费用科目",
      dataIndex: "accountName",
      width: 140,
      render: (_: unknown, r: ClaimItem) => `${r.accountCode} ${r.accountName}`,
    },
    { title: "金额", dataIndex: "amount", width: 100 },
    { title: "摘要", dataIndex: "summary", width: 150 },
    {
      title: "发票号",
      dataIndex: "invoiceNos",
      width: 140,
      render: (value: string[]) => (value.length ? value.join("、") : "-"),
    },
    {
      title: "核销借款",
      dataIndex: "loanWriteOff",
      width: 100,
      render: (value: string) => (value !== "0.00" ? value : "-"),
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 90,
      render: (value: ClaimItem["status"]) => <Tag color={STATUS_COLOR[value]}>{STATUS_TEXT[value]}</Tag>,
    },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 160,
      render: (_: unknown, record: ClaimItem) => (
        <Can permission="finance:expense:write" fallback={<span className="text-gray-400">-</span>}>
          <span className="flex items-center gap-1">
            {record.status === "draft" ? (
              <>
                <Popconfirm className="w-56" title="确认通过该报销单？" onOk={() => actClaim(record, "approve")}>
                  <Button type="text" size="small">
                    通过
                  </Button>
                </Popconfirm>
                <Popconfirm className="w-56" title="确认拒绝该报销单？" onOk={() => actClaim(record, "reject")}>
                  <Button type="text" status="danger" size="small">
                    拒绝
                  </Button>
                </Popconfirm>
              </>
            ) : null}
            {record.status === "approved" ? (
              <Popconfirm className="w-64" title="确认付款并生成凭证？需已填审批单号。" onOk={() => payClaim(record)}>
                <Button type="text" status="success" size="small">
                  付款
                </Button>
              </Popconfirm>
            ) : null}
            {record.status === "paid" ? <span className="text-gray-400">已付款</span> : null}
          </span>
        </Can>
      ),
    },
  ];

  const loanColumns: ColumnProps<LoanItem>[] = [
    { title: "员工", dataIndex: "userName", width: 120 },
    { title: "借款金额", dataIndex: "amount", width: 110 },
    { title: "借款日期", dataIndex: "loanDate", width: 120, render: (value: string) => value.slice(0, 10) },
    { title: "已核销", dataIndex: "writeOffAmount", width: 110 },
    {
      title: "状态",
      dataIndex: "status",
      width: 100,
      render: (value: "outstanding" | "cleared") =>
        value === "cleared" ? <Tag color="green">已结清</Tag> : <Tag color="orange">未结清</Tag>,
    },
    { title: "审批单号", dataIndex: "approvalNo", width: 140, render: (value: string | null) => value ?? "-" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">报销与借款</h1>
      </div>
      <Tabs
        type="capsule"
        size="small"
        className="w-fit shrink-0"
        activeTab={tab}
        onChange={(key) => openTab(key as TabKey)}
      >
        <Tabs.TabPane key="claims" title="报销单" />
        <Tabs.TabPane key="loans" title="借款" />
        <Tabs.TabPane key="payroll" title="工资入账" />
      </Tabs>

      {tab === "claims" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Select
              style={{ width: 180 }}
              placeholder="付款资金账户"
              allowClear
              value={bankAccountId}
              onChange={(value) => setBankAccountId(value as number | undefined)}
              options={bankAccounts.map((item) => ({ label: item.name, value: item.id }))}
            />
            <div className="ml-auto">
              <Can permission="finance:expense:write">
                <Tooltip content="登记报销单">
                  <Button
                    icon={<IconPlus />}
                    onClick={() => {
                      claimForm.resetFields();
                      claimForm.setFieldsValue({ occurredAt: today() });
                      setEmployeeOptions([]);
                      void searchEmployees("");
                      void loadPayroll();
                      setClaimDrawer(true);
                    }}
                  />
                </Tooltip>
              </Can>
            </div>
          </div>
          <Spin loading={claimLoading} dot block>
            <Table rowKey="id" columns={claimColumns} data={claims} pagination={false} scroll={{ x: 1180 }} />
          </Spin>
          <div className="mt-2 flex justify-end">
            <Pagination
              showTotal={(count) => `共 ${count} 条`}
              total={claimTotal}
              current={claimPage}
              pageSize={claimPageSize}
              sizeCanChange
              sizeOptions={PAGE_SIZE_OPTIONS}
              onChange={(p, s) => {
                setClaimPage(p);
                setClaimPageSize(s);
                void loadClaims(p, s);
              }}
              onPageSizeChange={(s) => {
                setClaimPageSize(s);
                setClaimPage(1);
                void loadClaims(1, s);
              }}
            />
          </div>
        </div>
      ) : null}

      {tab === "loans" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <div className="ml-auto">
              <Can permission="finance:expense:write">
                <Tooltip content="登记借款">
                  <Button
                    icon={<IconPlus />}
                    onClick={() => {
                      loanForm.resetFields();
                      loanForm.setFieldsValue({ loanDate: today() });
                      setEmployeeOptions([]);
                      void searchEmployees("");
                      setLoanDrawer(true);
                    }}
                  />
                </Tooltip>
              </Can>
            </div>
          </div>
          <Table
            rowKey="id"
            columns={loanColumns}
            data={loans}
            pagination={false}
            loading={loanLoading}
            scroll={{ x: 700 }}
          />
        </div>
      ) : null}

      {tab === "payroll" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Input
              style={{ width: 140 }}
              value={payrollPeriod}
              onChange={setPayrollPeriod}
              placeholder="期间 YYYY-MM"
            />
            <Button icon={<IconSearch />} onClick={() => void loadPayroll()}>
              查询
            </Button>
            <Tag>{payrollStatus}</Tag>
            <div className="ml-auto">
              <Can permission="finance:expense:write">
                <Popconfirm
                  className="w-64"
                  title={`确认接收 ${payrollPeriod} 工资汇总并生成三张凭证？`}
                  onOk={receivePayroll}
                >
                  <Button type="primary" disabled={payrollRows.length === 0}>
                    接收并生成凭证
                  </Button>
                </Popconfirm>
              </Can>
            </div>
          </div>
          <div className="rounded border border-gray-200 p-3">
            <div className="mb-2 text-sm font-medium text-gray-600">添加部门汇总行</div>
            <Form form={payrollForm} layout="inline">
              <Form.Item label="部门" field="departmentName" rules={[{ required: true, message: "请输入部门" }]}>
                <Input placeholder="如 流程与IT中心" style={{ width: 160 }} allowClear />
              </Form.Item>
              <Form.Item label="应发" field="gross" rules={[{ required: true, message: "请输入应发" }]}>
                <InputNumber min={0} precision={2} style={{ width: 110 }} />
              </Form.Item>
              <Form.Item label="社保" field="socialInsurance">
                <InputNumber min={0} precision={2} style={{ width: 100 }} />
              </Form.Item>
              <Form.Item label="个税" field="tax">
                <InputNumber min={0} precision={2} style={{ width: 100 }} />
              </Form.Item>
              <Button size="small" type="primary" onClick={addPayrollRow}>
                添加
              </Button>
            </Form>
          </div>
          <Spin loading={payrollLoading} dot block>
            <Table
              rowKey="departmentName"
              pagination={false}
              scroll={{ x: 560 }}
              columns={[
                { title: "部门", dataIndex: "departmentName", width: 160 },
                { title: "应发", dataIndex: "gross", width: 110 },
                { title: "社保", dataIndex: "socialInsurance", width: 110 },
                { title: "个税", dataIndex: "tax", width: 110 },
                {
                  title: "操作",
                  dataIndex: "actions",
                  width: 90,
                  render: (_: unknown, record: PayrollRow) => (
                    <Button
                      type="text"
                      size="small"
                      onClick={() =>
                        setPayrollRows((prev) => prev.filter((row) => row.departmentName !== record.departmentName))
                      }
                    >
                      移除
                    </Button>
                  ),
                },
              ]}
              data={payrollRows}
            />
          </Spin>
        </div>
      ) : null}

      <Drawer
        visible={claimDrawer}
        placement="right"
        width={520}
        title="登记报销单"
        unmountOnExit
        okText="保存"
        onOk={saveClaim}
        onCancel={() => setClaimDrawer(false)}
      >
        <Form form={claimForm} layout="vertical">
          <Form.Item label="员工" field="userId" rules={[{ required: true, message: "请选择员工" }]}>
            <Select
              showSearch
              filterOption={false}
              loading={employeeLoading}
              placeholder="搜索姓名 / 工号"
              style={{ width: "100%" }}
              onSearch={(keyword) => void searchEmployees(keyword)}
            >
              {employeeOptions.map((option) => (
                <Select.Option key={option.id} value={option.id}>
                  {option.name}
                  {option.employeeNo ? `（${option.employeeNo}）` : ""}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item label="费用科目" field="accountId" rules={[{ required: true, message: "请选择科目" }]}>
            <AccountPicker />
          </Form.Item>
          <Form.Item label="金额" field="amount" rules={[{ required: true, message: "请输入金额" }]}>
            <InputNumber min={0} precision={2} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="摘要" field="summary" rules={[{ required: true, message: "请输入摘要" }]}>
            <Input placeholder="如 差旅报销" allowClear />
          </Form.Item>
          <Form.Item label="发票号（逗号分隔）" field="invoiceNos">
            <Input placeholder="INV001, INV002" allowClear />
          </Form.Item>
          <Form.Item label="核销借款 id（可选）" field="loanId">
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="飞书审批单号" field="approvalNo">
            <Input placeholder="付款必填" allowClear />
          </Form.Item>
          <Form.Item label="发生日期" field="occurredAt" rules={[{ required: true, message: "请选择日期" }]}>
            <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} />
          </Form.Item>
          <Form.Item label="备注" field="remark">
            <Input placeholder="可选" allowClear />
          </Form.Item>
        </Form>
      </Drawer>

      <Drawer
        visible={loanDrawer}
        placement="right"
        width={480}
        title="登记借款"
        unmountOnExit
        okText="保存"
        onOk={saveLoan}
        onCancel={() => setLoanDrawer(false)}
      >
        <Form form={loanForm} layout="vertical">
          <Form.Item label="员工" field="userId" rules={[{ required: true, message: "请选择员工" }]}>
            <Select
              showSearch
              filterOption={false}
              loading={employeeLoading}
              placeholder="搜索姓名 / 工号"
              style={{ width: "100%" }}
              onSearch={(keyword) => void searchEmployees(keyword)}
            >
              {employeeOptions.map((option) => (
                <Select.Option key={option.id} value={option.id}>
                  {option.name}
                  {option.employeeNo ? `（${option.employeeNo}）` : ""}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item label="借款金额" field="amount" rules={[{ required: true, message: "请输入金额" }]}>
            <InputNumber min={0} precision={2} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="借款日期" field="loanDate" rules={[{ required: true, message: "请选择日期" }]}>
            <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} />
          </Form.Item>
          <Form.Item label="飞书审批单号" field="approvalNo">
            <Input placeholder="可选" allowClear />
          </Form.Item>
          <Form.Item label="备注" field="remark">
            <Input placeholder="可选" allowClear />
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
}
