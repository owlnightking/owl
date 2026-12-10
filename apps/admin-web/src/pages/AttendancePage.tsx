/**
 * 考勤 —— 页面级小 tab 分三段：申请记录（请假/加班/出差 + 审批）、月度考勤（生成/确认/锁定）、
 * 假期类型与额度。列表与抽屉沿用 SampleListPage 结构（Spin dot + 独立分页 + 右端固定操作列 + 右侧抽屉）。
 * 免打卡制度：月度表只汇总请假/加班/出差，缺勤默认 0。
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  DatePicker,
  Descriptions,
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
import { IconCheck, IconClose, IconPlus, IconRefresh, IconSearch } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import {
  ATTENDANCE_REQUEST_STATUS,
  ATTENDANCE_REQUEST_STATUS_KEYS,
  ATTENDANCE_REQUEST_TYPES,
  ATTENDANCE_REQUEST_TYPE_KEYS,
  MONTHLY_ATTENDANCE_STATUS,
  type AttendanceRequestStatus,
  type AttendanceRequestType,
  type MonthlyAttendanceStatus,
} from "@owl/shared";
import { get, post, put } from "../api/client";
import { Can } from "../components/Can";
import { PersonName } from "../components/PersonName";

interface AttendanceRequestItem {
  id: number;
  userId: number;
  userName: string;
  employeeNo: string | null;
  type: AttendanceRequestType;
  leaveTypeName: string | null;
  startAt: string;
  endAt: string;
  quantity: number;
  reason: string | null;
  status: AttendanceRequestStatus;
  approverName: string | null;
  approvedAt: string | null;
  remark: string | null;
  createdAt: string;
}

interface AttendanceRequestPageData {
  list: AttendanceRequestItem[];
  pageNum: number;
  pageSize: number;
  total: number;
}

interface MonthlyItem {
  id: number;
  userId: number;
  userName: string;
  employeeNo: string | null;
  departmentName: string | null;
  year: number;
  month: number;
  workDays: number;
  leaveDays: number;
  overtimeHours: number;
  tripDays: number;
  absentDays: number;
  status: MonthlyAttendanceStatus;
  confirmedAt: string | null;
  lockedAt: string | null;
}

interface MonthlyPageData {
  list: MonthlyItem[];
  pageNum: number;
  pageSize: number;
  total: number;
}

interface LeaveTypeItem {
  id: number;
  name: string;
  paid: boolean;
  annualQuota: number;
  remark: string | null;
}

interface LeaveQuotaItem {
  id: number;
  userId: number;
  userName: string;
  leaveTypeId: number;
  leaveTypeName: string;
  year: number;
  totalDays: number;
  usedDays: number;
}

interface EmployeeOption {
  id: number;
  name: string;
  employeeNo: string | null;
}

type TabKey = "requests" | "monthly" | "leave";

const DATE_FORMAT = "YYYY-MM-DD";
const MONTH_FORMAT = "YYYY-MM";
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const REMOTE_PAGE_SIZE = 20;
const TABLE_SCROLL_X_REQUESTS = 1180;
const TABLE_SCROLL_X_MONTHLY = 1240;
const TABLE_SCROLL_X_LEAVE = 760;
const REQUEST_STATUS_COLOR: Record<AttendanceRequestStatus, string> = {
  pending: "orange",
  approved: "green",
  rejected: "red",
};
const MONTHLY_STATUS_COLOR: Record<MonthlyAttendanceStatus, string> = {
  draft: "orange",
  confirmed: "arcoblue",
  locked: "green",
};
const TYPE_UNIT: Record<AttendanceRequestType, string> = { leave: "天", overtime: "小时", trip: "天" };

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function splitMonth(value: string): { year: number; month: number } {
  const [year, month] = value.split("-").map(Number);
  return { year, month };
}

export function AttendancePage() {
  const [tab, setTab] = useState<TabKey>("requests");
  const [month, setMonth] = useState(currentMonth());

  // ---------- 申请记录 ----------
  const [requests, setRequests] = useState<AttendanceRequestItem[]>([]);
  const [requestTotal, setRequestTotal] = useState(0);
  const [requestPage, setRequestPage] = useState(1);
  const [requestPageSize, setRequestPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [requestLoading, setRequestLoading] = useState(false);
  const [requestType, setRequestType] = useState<AttendanceRequestType | "">("");
  const [requestStatus, setRequestStatus] = useState<AttendanceRequestStatus | "">("");

  const [requestDrawer, setRequestDrawer] = useState(false);
  const [requestForm] = Form.useForm<{
    userId?: number;
    type?: AttendanceRequestType;
    leaveTypeId?: number;
    startAt?: string;
    endAt?: string;
    quantity?: number;
    reason?: string;
  }>();
  const [employeeOptions, setEmployeeOptions] = useState<EmployeeOption[]>([]);
  const [employeeLoading, setEmployeeLoading] = useState(false);
  const [watchRequestType, setWatchRequestType] = useState<AttendanceRequestType | undefined>(undefined);

  // ---------- 月度考勤 ----------
  const [monthly, setMonthly] = useState<MonthlyItem[]>([]);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [monthlyPage, setMonthlyPage] = useState(1);
  const [monthlyPageSize, setMonthlyPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [monthlyLoading, setMonthlyLoading] = useState(false);
  const [monthlyStatus, setMonthlyStatus] = useState<MonthlyAttendanceStatus | "">("");
  const [monthlyKeyword, setMonthlyKeyword] = useState("");

  // ---------- 假期类型与额度 ----------
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [leaveLoading, setLeaveLoading] = useState(false);
  const [leaveDrawer, setLeaveDrawer] = useState(false);
  const [leaveForm] = Form.useForm<{ name?: string; paid?: string; annualQuota?: number; remark?: string }>();
  const [quotas, setQuotas] = useState<LeaveQuotaItem[]>([]);
  const [quotaDrawer, setQuotaDrawer] = useState(false);
  const [quotaForm] = Form.useForm<{ userId?: number; leaveTypeId?: number; totalDays?: number }>();

  const searchEmployees = async (keyword: string) => {
    setEmployeeLoading(true);
    try {
      const response = await get<{ list: EmployeeOption[] }>("/talent/employees", {
        keyword: keyword || undefined,
        page: 1,
        pageSize: REMOTE_PAGE_SIZE,
      });
      setEmployeeOptions(response.list);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "员工搜索失败" });
    } finally {
      setEmployeeLoading(false);
    }
  };

  const loadRequests = useCallback(
    async (page: number, pageSize: number, type: string, status: string, monthValue: string) => {
      setRequestLoading(true);
      try {
        const { year, month: monthNumber } = splitMonth(monthValue);
        const response = await get<AttendanceRequestPageData>("/talent/attendance-requests", {
          page,
          pageSize,
          year,
          month: monthNumber,
          type: type || undefined,
          status: status || undefined,
        });
        setRequests(response.list);
        setRequestTotal(response.total);
      } catch (error) {
        Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
      } finally {
        setRequestLoading(false);
      }
    },
    []
  );

  const loadMonthly = useCallback(
    async (page: number, pageSize: number, status: string, keyword: string, monthValue: string) => {
      setMonthlyLoading(true);
      try {
        const { year, month: monthNumber } = splitMonth(monthValue);
        const response = await get<MonthlyPageData>("/talent/monthly-attendance", {
          page,
          pageSize,
          year,
          month: monthNumber,
          status: status || undefined,
          keyword: keyword || undefined,
        });
        setMonthly(response.list);
        setMonthlyTotal(response.total);
      } catch (error) {
        Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
      } finally {
        setMonthlyLoading(false);
      }
    },
    []
  );

  const loadLeave = useCallback(async (monthValue: string) => {
    setLeaveLoading(true);
    try {
      const { year } = splitMonth(monthValue);
      const [types, quotaList] = await Promise.all([
        get<LeaveTypeItem[]>("/talent/leave-types"),
        get<LeaveQuotaItem[]>("/talent/leave-quotas", { year }),
      ]);
      setLeaveTypes(types);
      setQuotas(quotaList);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
    } finally {
      setLeaveLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "requests") void loadRequests(requestPage, requestPageSize, requestType, requestStatus, month);
  }, [tab, requestPage, requestPageSize, requestType, requestStatus, month, loadRequests]);

  useEffect(() => {
    if (tab === "monthly") void loadMonthly(monthlyPage, monthlyPageSize, monthlyStatus, monthlyKeyword, month);
  }, [tab, monthlyPage, monthlyPageSize, monthlyStatus, monthlyKeyword, month, loadMonthly]);

  useEffect(() => {
    if (tab === "leave") void loadLeave(month);
  }, [tab, month, loadLeave]);

  const openRequestDrawer = () => {
    requestForm.resetFields();
    requestForm.setFieldsValue({ type: "leave" });
    setWatchRequestType("leave");
    setEmployeeOptions([]);
    void searchEmployees("");
    setRequestDrawer(true);
  };

  const submitRequest = async () => {
    const values = await requestForm.validate().catch(() => null);
    if (!values) return;
    try {
      await post("/talent/attendance-requests", values);
      Notification.success({ title: "成功", content: "已登记，等待审批" });
      setRequestDrawer(false);
      void loadRequests(requestPage, requestPageSize, requestType, requestStatus, month);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "登记失败" });
    }
  };

  const decide = async (record: AttendanceRequestItem, status: "approved" | "rejected") => {
    try {
      await put(`/talent/attendance-requests/${record.id}/decide`, { status });
      Notification.success({ title: "成功", content: `已${status === "approved" ? "通过" : "拒绝"}` });
      void loadRequests(requestPage, requestPageSize, requestType, requestStatus, month);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "审批失败" });
    }
  };

  const generateMonthly = async () => {
    try {
      const { year, month: monthNumber } = splitMonth(month);
      const result = await post<{ written: number; skipped: number; workDays: number }>(
        "/talent/monthly-attendance/generate",
        { year, month: monthNumber }
      );
      Notification.success({
        title: "成功",
        content: `已生成 ${result.written} 条（跳过锁定 ${result.skipped} 条，工作日 ${result.workDays} 天）`,
      });
      void loadMonthly(monthlyPage, monthlyPageSize, monthlyStatus, monthlyKeyword, month);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "生成失败" });
    }
  };

  const transitionMonthly = async (record: MonthlyItem, action: "confirm" | "lock") => {
    try {
      await put(`/talent/monthly-attendance/${record.id}/${action}`);
      Notification.success({ title: "成功", content: action === "confirm" ? "已确认" : "已锁定" });
      void loadMonthly(monthlyPage, monthlyPageSize, monthlyStatus, monthlyKeyword, month);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "操作失败" });
    }
  };

  const submitLeaveType = async () => {
    const values = await leaveForm.validate().catch(() => null);
    if (!values) return;
    try {
      await post("/talent/leave-types", { ...values, paid: values.paid !== "no" });
      Notification.success({ title: "成功", content: "假期类型已新增" });
      setLeaveDrawer(false);
      void loadLeave(month);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "新增失败" });
    }
  };

  const submitQuota = async () => {
    const values = await quotaForm.validate().catch(() => null);
    if (!values) return;
    try {
      const { year } = splitMonth(month);
      await post("/talent/leave-quotas", { ...values, year });
      Notification.success({ title: "成功", content: "额度已保存" });
      setQuotaDrawer(false);
      void loadLeave(month);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "保存失败" });
    }
  };

  const requestColumns: ColumnProps<AttendanceRequestItem>[] = [
    {
      title: "员工",
      dataIndex: "userName",
      fixed: "left" as const,
      width: 150,
      render: (value: string) => <PersonName name={value} />,
    },
    { title: "工号", dataIndex: "employeeNo", width: 90, render: (value: string | null) => value ?? "-" },
    {
      title: "类型",
      dataIndex: "type",
      width: 90,
      render: (value: AttendanceRequestType) => ATTENDANCE_REQUEST_TYPES[value],
    },
    { title: "假期类型", dataIndex: "leaveTypeName", width: 110, render: (value: string | null) => value ?? "-" },
    {
      title: "起止",
      dataIndex: "startAt",
      width: 200,
      render: (_: unknown, record: AttendanceRequestItem) =>
        `${record.startAt.slice(0, 10)} ~ ${record.endAt.slice(0, 10)}`,
    },
    {
      title: "数量",
      dataIndex: "quantity",
      width: 100,
      render: (_: unknown, record: AttendanceRequestItem) => `${record.quantity} ${TYPE_UNIT[record.type]}`,
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 100,
      render: (value: AttendanceRequestStatus) => (
        <Tag color={REQUEST_STATUS_COLOR[value]}>{ATTENDANCE_REQUEST_STATUS[value]}</Tag>
      ),
    },
    {
      title: "事由",
      dataIndex: "reason",
      width: 160,
      render: (value: string | null) => (value ? <Tooltip content={value}>{value.slice(0, 12)}</Tooltip> : "-"),
    },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 110,
      render: (_: unknown, record: AttendanceRequestItem) =>
        record.status === "pending" ? (
          <Can permission="talent:attendance:approve" fallback={<span className="text-gray-400">-</span>}>
            <span className="flex items-center gap-1">
              <Tooltip content="通过">
                <Popconfirm className="w-56" title="确认通过该申请？" onOk={() => decide(record, "approved")}>
                  <Button type="text" status="success" icon={<IconCheck />} />
                </Popconfirm>
              </Tooltip>
              <Tooltip content="拒绝">
                <Popconfirm className="w-56" title="确认拒绝该申请？" onOk={() => decide(record, "rejected")}>
                  <Button type="text" status="danger" icon={<IconClose />} />
                </Popconfirm>
              </Tooltip>
            </span>
          </Can>
        ) : (
          <span className="text-gray-400">已处理</span>
        ),
    },
  ];

  const monthlyColumns: ColumnProps<MonthlyItem>[] = [
    {
      title: "员工",
      dataIndex: "userName",
      fixed: "left" as const,
      width: 150,
      render: (value: string) => <PersonName name={value} />,
    },
    { title: "工号", dataIndex: "employeeNo", width: 90, render: (value: string | null) => value ?? "-" },
    {
      title: "部门",
      dataIndex: "departmentName",
      width: 150,
      render: (value: string | null) => value ?? "-",
    },
    { title: "工作日", dataIndex: "workDays", width: 90 },
    { title: "请假(天)", dataIndex: "leaveDays", width: 100 },
    { title: "加班(小时)", dataIndex: "overtimeHours", width: 110 },
    { title: "出差(天)", dataIndex: "tripDays", width: 100 },
    { title: "缺勤(天)", dataIndex: "absentDays", width: 100 },
    {
      title: "状态",
      dataIndex: "status",
      width: 100,
      render: (value: MonthlyAttendanceStatus) => (
        <Tag color={MONTHLY_STATUS_COLOR[value]}>{MONTHLY_ATTENDANCE_STATUS[value]}</Tag>
      ),
    },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 160,
      render: (_: unknown, record: MonthlyItem) => (
        <Can permission="talent:attendance:approve" fallback={<span className="text-gray-400">-</span>}>
          <span className="flex items-center gap-1">
            {record.status === "draft" ? (
              <Popconfirm
                className="w-56"
                title="确认该员工月度考勤？"
                onOk={() => transitionMonthly(record, "confirm")}
              >
                <Button type="text" status="success" size="small">
                  确认
                </Button>
              </Popconfirm>
            ) : null}
            {record.status === "confirmed" ? (
              <Popconfirm
                className="w-56"
                title="锁定后不可修改，确认锁定？"
                onOk={() => transitionMonthly(record, "lock")}
              >
                <Button type="text" size="small">
                  锁定
                </Button>
              </Popconfirm>
            ) : null}
            {record.status === "locked" ? <span className="text-gray-400">已锁定</span> : null}
          </span>
        </Can>
      ),
    },
  ];

  const leaveTypeColumns: ColumnProps<LeaveTypeItem>[] = [
    { title: "名称", dataIndex: "name", width: 140 },
    {
      title: "带薪",
      dataIndex: "paid",
      width: 90,
      render: (value: boolean) => (value ? <Tag color="green">带薪</Tag> : <Tag color="gray">无薪</Tag>),
    },
    { title: "默认年额度(天)", dataIndex: "annualQuota", width: 140 },
    { title: "备注", dataIndex: "remark", width: 200, render: (value: string | null) => value ?? "-" },
  ];

  const quotaColumns: ColumnProps<LeaveQuotaItem>[] = [
    { title: "员工", dataIndex: "userName", width: 140 },
    { title: "假期类型", dataIndex: "leaveTypeName", width: 120 },
    { title: "年度", dataIndex: "year", width: 90 },
    { title: "总额度(天)", dataIndex: "totalDays", width: 120 },
    { title: "已用(天)", dataIndex: "usedDays", width: 110 },
    {
      title: "剩余",
      dataIndex: "totalDays",
      width: 110,
      render: (_: unknown, record: LeaveQuotaItem) => (
        <span className={record.totalDays - record.usedDays <= 0 ? "text-red-500" : "text-gray-700"}>
          {record.totalDays - record.usedDays}
        </span>
      ),
    },
  ];

  const leaveTypeOptions = useMemo(
    () => leaveTypes.map((item) => ({ label: item.name, value: item.id })),
    [leaveTypes]
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">考勤</h1>
        <DatePicker.MonthPicker
          format={MONTH_FORMAT}
          style={{ width: 140 }}
          value={month}
          onChange={(value) => {
            if (value) {
              setMonth(value);
              setRequestPage(1);
              setMonthlyPage(1);
            }
          }}
        />
      </div>

      <Tabs
        type="capsule"
        size="small"
        className="w-fit shrink-0"
        activeTab={tab}
        onChange={(key) => setTab(key as TabKey)}
      >
        <Tabs.TabPane key="requests" title="申请记录" />
        <Tabs.TabPane key="monthly" title="月度考勤" />
        <Tabs.TabPane key="leave" title="假期类型与额度" />
      </Tabs>

      {tab === "requests" ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-4 gap-3">
            <Select
              placeholder="类型"
              style={{ width: "100%" }}
              value={requestType}
              onChange={(value) => setRequestType(value as AttendanceRequestType | "")}
              options={[
                { label: "全部类型", value: "" },
                ...ATTENDANCE_REQUEST_TYPE_KEYS.map((key) => ({ label: ATTENDANCE_REQUEST_TYPES[key], value: key })),
              ]}
            />
            <Select
              placeholder="状态"
              style={{ width: "100%" }}
              value={requestStatus}
              onChange={(value) => setRequestStatus(value as AttendanceRequestStatus | "")}
              options={[
                { label: "全部状态", value: "" },
                ...ATTENDANCE_REQUEST_STATUS_KEYS.map((key) => ({
                  label: ATTENDANCE_REQUEST_STATUS[key],
                  value: key,
                })),
              ]}
            />
            <div className="col-start-4 flex items-center justify-end gap-2">
              <Tooltip content="搜索">
                <Button
                  type="primary"
                  icon={<IconSearch />}
                  onClick={() => {
                    setRequestPage(1);
                    void loadRequests(1, requestPageSize, requestType, requestStatus, month);
                  }}
                />
              </Tooltip>
              <Tooltip content="重置">
                <Button
                  icon={<IconRefresh />}
                  onClick={() => {
                    setRequestType("");
                    setRequestStatus("");
                    setRequestPage(1);
                    void loadRequests(1, requestPageSize, "", "", month);
                  }}
                />
              </Tooltip>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="ml-auto flex items-center gap-2">
              <Can permission="talent:attendance:write">
                <Tooltip content="登记申请">
                  <Button icon={<IconPlus />} onClick={openRequestDrawer} />
                </Tooltip>
              </Can>
            </div>
          </div>
          <div>
            {/* Spin 必须带 block：Arco 的 .arco-spin 是 display:inline-block，会按内容宽度收缩 */}
            <Spin loading={requestLoading} dot block>
              <Table
                rowKey="id"
                columns={requestColumns}
                data={requests}
                pagination={false}
                scroll={{ x: TABLE_SCROLL_X_REQUESTS }}
              />
            </Spin>
            <div className="mt-4 flex justify-end">
              <Pagination
                showTotal={(count) => `共 ${count} 条`}
                total={requestTotal}
                current={requestPage}
                pageSize={requestPageSize}
                sizeCanChange
                sizeOptions={PAGE_SIZE_OPTIONS}
                onChange={(currentPage, currentSize) => {
                  setRequestPage(currentPage);
                  setRequestPageSize(currentSize);
                }}
                onPageSizeChange={(size) => {
                  setRequestPageSize(size);
                  setRequestPage(1);
                }}
              />
            </div>
          </div>
        </div>
      ) : null}

      {tab === "monthly" ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-4 gap-3">
            <Input
              placeholder="姓名 / 工号"
              style={{ width: "100%" }}
              value={monthlyKeyword}
              onChange={setMonthlyKeyword}
              onPressEnter={() => setMonthlyPage(1)}
            />
            <Select
              placeholder="状态"
              style={{ width: "100%" }}
              value={monthlyStatus}
              onChange={(value) => setMonthlyStatus(value as MonthlyAttendanceStatus | "")}
              options={[
                { label: "全部状态", value: "" },
                ...Object.entries(MONTHLY_ATTENDANCE_STATUS).map(([key, label]) => ({ label, value: key })),
              ]}
            />
            <div className="col-start-4 flex items-center justify-end gap-2">
              <Tooltip content="搜索">
                <Button type="primary" icon={<IconSearch />} onClick={() => setMonthlyPage(1)} />
              </Tooltip>
              <Tooltip content="重置">
                <Button
                  icon={<IconRefresh />}
                  onClick={() => {
                    setMonthlyStatus("");
                    setMonthlyKeyword("");
                    setMonthlyPage(1);
                  }}
                />
              </Tooltip>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="ml-auto flex items-center gap-2">
              <Can permission="talent:attendance:write">
                <Popconfirm
                  className="w-64"
                  title={`确认生成 ${month} 月度考勤表？已锁定行会跳过`}
                  onOk={generateMonthly}
                >
                  <Tooltip content="生成月度表">
                    <Button icon={<IconPlus />} />
                  </Tooltip>
                </Popconfirm>
              </Can>
            </div>
          </div>
          <div>
            {/* Spin 必须带 block：Arco 的 .arco-spin 是 display:inline-block，会按内容宽度收缩 */}
            <Spin loading={monthlyLoading} dot block>
              <Table
                rowKey="id"
                columns={monthlyColumns}
                data={monthly}
                pagination={false}
                scroll={{ x: TABLE_SCROLL_X_MONTHLY }}
              />
            </Spin>
            <div className="mt-4 flex justify-end">
              <Pagination
                showTotal={(count) => `共 ${count} 条`}
                total={monthlyTotal}
                current={monthlyPage}
                pageSize={monthlyPageSize}
                sizeCanChange
                sizeOptions={PAGE_SIZE_OPTIONS}
                onChange={(currentPage, currentSize) => {
                  setMonthlyPage(currentPage);
                  setMonthlyPageSize(currentSize);
                }}
                onPageSizeChange={(size) => {
                  setMonthlyPageSize(size);
                  setMonthlyPage(1);
                }}
              />
            </div>
          </div>
        </div>
      ) : null}

      {tab === "leave" ? (
        <div className="flex flex-col gap-6">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-gray-600">假期类型</span>
              <Can permission="talent:attendance:write">
                <Tooltip content="新增假期类型">
                  <Button
                    icon={<IconPlus />}
                    onClick={() => {
                      leaveForm.resetFields();
                      leaveForm.setFieldsValue({ paid: "yes", annualQuota: 0 });
                      setLeaveDrawer(true);
                    }}
                  />
                </Tooltip>
              </Can>
            </div>
            <Spin loading={leaveLoading} dot block>
              <Table
                rowKey="id"
                columns={leaveTypeColumns}
                data={leaveTypes}
                pagination={false}
                scroll={{ x: TABLE_SCROLL_X_LEAVE }}
              />
            </Spin>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-gray-600">{month.slice(0, 4)} 年度额度</span>
              <Can permission="talent:attendance:write">
                <Tooltip content="设置额度">
                  <Button
                    icon={<IconPlus />}
                    onClick={() => {
                      quotaForm.resetFields();
                      setEmployeeOptions([]);
                      void searchEmployees("");
                      setQuotaDrawer(true);
                    }}
                  />
                </Tooltip>
              </Can>
            </div>
            <Spin loading={leaveLoading} dot block>
              <Table rowKey="id" columns={quotaColumns} data={quotas} pagination={false} scroll={{ x: 690 }} />
            </Spin>
          </div>
        </div>
      ) : null}

      <Drawer
        visible={requestDrawer}
        placement="right"
        width={480}
        title="登记申请"
        unmountOnExit
        okText="保存"
        onOk={submitRequest}
        onCancel={() => setRequestDrawer(false)}
      >
        <Form form={requestForm} layout="vertical" onChange={(_, values) => setWatchRequestType(values.type)}>
          <Form.Item label="员工" field="userId" rules={[{ required: true, message: "请选择员工" }]}>
            <Select
              showSearch
              filterOption={false}
              loading={employeeLoading}
              placeholder="搜索姓名 / 工号（模拟登录用户可搜到全部）"
              style={{ width: "100%" }}
              onSearch={(keyword) => {
                void searchEmployees(keyword);
              }}
            >
              {employeeOptions.map((option) => (
                <Select.Option key={option.id} value={option.id}>
                  {option.name}
                  {option.employeeNo ? `（${option.employeeNo}）` : ""}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item label="类型" field="type" rules={[{ required: true, message: "请选择类型" }]}>
            <Select style={{ width: "100%" }}>
              {ATTENDANCE_REQUEST_TYPE_KEYS.map((key) => (
                <Select.Option key={key} value={key}>
                  {ATTENDANCE_REQUEST_TYPES[key]}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          {watchRequestType === "leave" ? (
            <Form.Item label="假期类型" field="leaveTypeId" rules={[{ required: true, message: "请选择假期类型" }]}>
              <Select style={{ width: "100%" }} options={leaveTypeOptions} placeholder="选择假期类型" />
            </Form.Item>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <Form.Item label="开始日期" field="startAt" rules={[{ required: true, message: "请选择开始日期" }]}>
              <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} placeholder="开始" />
            </Form.Item>
            <Form.Item label="结束日期" field="endAt" rules={[{ required: true, message: "请选择结束日期" }]}>
              <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} placeholder="结束" />
            </Form.Item>
          </div>
          <Form.Item
            label={watchRequestType === "overtime" ? "时长（小时）" : "时长（天）"}
            field="quantity"
            rules={[{ required: true, message: "请输入时长" }]}
          >
            <InputNumber min={0} max={1000} step={0.5} style={{ width: "100%" }} placeholder="如 1 或 0.5" />
          </Form.Item>
          <Form.Item label="事由" field="reason">
            <Input.TextArea placeholder="可选" autoSize={{ minRows: 2, maxRows: 4 }} />
          </Form.Item>
        </Form>
      </Drawer>

      <Drawer
        visible={leaveDrawer}
        placement="right"
        width={480}
        title="新增假期类型"
        unmountOnExit
        okText="保存"
        onOk={submitLeaveType}
        onCancel={() => setLeaveDrawer(false)}
      >
        <Form form={leaveForm} layout="vertical">
          <Form.Item label="名称" field="name" rules={[{ required: true, message: "请输入名称" }]}>
            <Input placeholder="如 年假" allowClear />
          </Form.Item>
          <Form.Item label="是否带薪" field="paid">
            <Select style={{ width: "100%" }}>
              <Select.Option value="yes">带薪</Select.Option>
              <Select.Option value="no">无薪</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item label="默认年额度（天）" field="annualQuota">
            <InputNumber min={0} max={365} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="备注" field="remark">
            <Input placeholder="可选" allowClear />
          </Form.Item>
        </Form>
      </Drawer>

      <Drawer
        visible={quotaDrawer}
        placement="right"
        width={480}
        title="设置年度额度"
        unmountOnExit
        okText="保存"
        onOk={submitQuota}
        onCancel={() => setQuotaDrawer(false)}
      >
        <Form form={quotaForm} layout="vertical">
          <Form.Item label="员工" field="userId" rules={[{ required: true, message: "请选择员工" }]}>
            <Select
              showSearch
              filterOption={false}
              loading={employeeLoading}
              placeholder="搜索姓名 / 工号"
              style={{ width: "100%" }}
              onSearch={(keyword) => {
                void searchEmployees(keyword);
              }}
            >
              {employeeOptions.map((option) => (
                <Select.Option key={option.id} value={option.id}>
                  {option.name}
                  {option.employeeNo ? `（${option.employeeNo}）` : ""}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item label="假期类型" field="leaveTypeId" rules={[{ required: true, message: "请选择假期类型" }]}>
            <Select style={{ width: "100%" }} options={leaveTypeOptions} placeholder="选择假期类型" />
          </Form.Item>
          <Form.Item label="总额度（天）" field="totalDays" rules={[{ required: true, message: "请输入额度" }]}>
            <InputNumber min={0} max={365} step={0.5} style={{ width: "100%" }} />
          </Form.Item>
          <Descriptions column={1} data={[{ label: "年度", value: month.slice(0, 4) }]} />
        </Form>
      </Drawer>
    </div>
  );
}
