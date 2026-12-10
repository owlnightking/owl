/**
 * 异动记录 —— 按 SampleListPage 样板落地：筛选条件网格（关键字 / 类型 / 生效日范围）→ 操作行（新增）→
 * 表格（Spin dot + 独立分页，右端固定操作列）→ 右侧抽屉（新增表单 / 详情只读）。
 * 记录只增不改：列表只提供详情，不提供编辑与删除入口。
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
  Pagination,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
} from "@arco-design/web-react";
import { IconEye, IconPlus, IconRefresh, IconSearch } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import { TRANSFER_TYPE_KEYS, TRANSFER_TYPES, type TransferType } from "@owl/shared";
import { get, post } from "../api/client";
import { Can } from "../components/Can";
import { PersonName } from "../components/PersonName";

interface TransferItem {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string | null;
  employeeNo: string | null;
  departmentName: string | null;
  type: TransferType;
  fromValue: string;
  toValue: string;
  effectiveAt: string;
  approvalNo: string | null;
  remark: string | null;
  operatorName: string | null;
  createdAt: string;
}

interface TransferPageData {
  list: TransferItem[];
  pageNum: number;
  pageSize: number;
  total: number;
}

interface EmployeeOption {
  id: number;
  name: string;
  employeeNo: string | null;
}

interface TransferFormValues {
  userId?: number;
  type?: TransferType;
  fromValue?: string;
  toValue?: string;
  effectiveAt?: string;
  approvalNo?: string | null;
  remark?: string | null;
}

type DrawerMode = "create" | "detail";

const DATE_FORMAT = "YYYY-MM-DD";
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const TYPE_ALL = "";
const REMOTE_PAGE_SIZE = 20;
const TABLE_SCROLL_X = 1300;
const TYPE_COLOR: Record<TransferType, string> = {
  probation: "green",
  transfer: "arcoblue",
  promotion: "gold",
  salary: "orange",
  additional_post: "cyan",
  reporting: "purple",
  resign: "red",
};

interface Filters {
  keyword: string;
  type: TransferType | typeof TYPE_ALL;
  effectiveRange: string[];
}

const EMPTY_FILTERS: Filters = { keyword: "", type: TYPE_ALL, effectiveRange: [] };

const TYPE_OPTIONS = [
  { label: "全部类型", value: TYPE_ALL },
  ...TRANSFER_TYPE_KEYS.map((key) => ({ label: TRANSFER_TYPES[key], value: key })),
];

function fmtDate(iso: string): string {
  return iso.slice(0, 10);
}

export function TransfersPage() {
  const [data, setData] = useState<TransferItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);

  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [detailRecord, setDetailRecord] = useState<TransferItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [employeeOptions, setEmployeeOptions] = useState<EmployeeOption[]>([]);
  const [employeeLoading, setEmployeeLoading] = useState(false);
  const [form] = Form.useForm<TransferFormValues>();

  const load = useCallback(async (currentPage: number, size: number, filters: Filters) => {
    setLoading(true);
    try {
      const response = await get<TransferPageData>("/talent/transfers", {
        page: currentPage,
        pageSize: size,
        keyword: filters.keyword || undefined,
        type: filters.type || undefined,
        effectiveFrom: filters.effectiveRange[0] || undefined,
        effectiveTo: filters.effectiveRange[1] || undefined,
      });
      setData(response.list);
      setTotal(response.total);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(page, pageSize, applied);
  }, [page, pageSize, applied, load]);

  const patchDraft = (patch: Partial<Filters>) => setDraft((prev) => ({ ...prev, ...patch }));
  const handleSearch = () => {
    setApplied(draft);
    setPage(1);
  };
  const handleReset = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  };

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

  const openCreate = () => {
    form.resetFields();
    setEmployeeOptions([]);
    void searchEmployees("");
    setDrawerMode("create");
  };

  const openDetail = (record: TransferItem) => {
    setDetailRecord(record);
    setDrawerMode("detail");
  };

  const closeDrawer = () => {
    setDrawerMode(null);
    setDetailRecord(null);
  };

  const handleSave = async () => {
    const values = await form.validate().catch(() => null);
    if (!values) return;
    setSaving(true);
    try {
      await post("/talent/transfers", values);
      Notification.success({ title: "成功", content: "异动记录已新增" });
      closeDrawer();
      setPage(1);
      void load(1, pageSize, applied);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnProps<TransferItem>[] = [
    {
      title: "员工",
      dataIndex: "userName",
      fixed: "left" as const,
      width: 180,
      render: (_: unknown, record: TransferItem) => <PersonName name={record.userName} avatarUrl={record.userAvatar} />,
    },
    { title: "工号", dataIndex: "employeeNo", width: 100, render: (value: string | null) => value ?? "-" },
    {
      title: "部门",
      dataIndex: "departmentName",
      width: 150,
      render: (value: string | null) =>
        value ? (
          <Tooltip content={value}>
            <span className="block max-w-[120px] truncate">{value}</span>
          </Tooltip>
        ) : (
          "-"
        ),
    },
    {
      title: "类型",
      dataIndex: "type",
      width: 100,
      render: (value: TransferType) => <Tag color={TYPE_COLOR[value]}>{TRANSFER_TYPES[value]}</Tag>,
    },
    {
      title: "原值 → 新值",
      dataIndex: "fromValue",
      width: 260,
      render: (_: unknown, record: TransferItem) => (
        <Tooltip content={`${record.fromValue} → ${record.toValue}`}>
          <span className="block max-w-[230px] truncate text-gray-700">
            {record.fromValue} → {record.toValue}
          </span>
        </Tooltip>
      ),
    },
    { title: "生效日", dataIndex: "effectiveAt", width: 120, render: (value: string) => fmtDate(value) },
    {
      title: "审批单号",
      dataIndex: "approvalNo",
      width: 150,
      render: (value: string | null) => value ?? "-",
    },
    { title: "操作人", dataIndex: "operatorName", width: 110, render: (value: string | null) => value ?? "-" },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 80,
      render: (_: unknown, record: TransferItem) => (
        <Tooltip content="详情">
          <Button type="text" icon={<IconEye />} onClick={() => openDetail(record)} />
        </Tooltip>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">异动记录</h1>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <Input
          placeholder="姓名 / 工号"
          style={{ width: "100%" }}
          value={draft.keyword}
          onChange={(value) => patchDraft({ keyword: value })}
          onPressEnter={handleSearch}
        />
        <Select
          placeholder="异动类型"
          style={{ width: "100%" }}
          value={draft.type}
          onChange={(value) => patchDraft({ type: value as Filters["type"] })}
          options={TYPE_OPTIONS}
        />
        <DatePicker.RangePicker
          format={DATE_FORMAT}
          style={{ width: "100%" }}
          placeholder={["生效开始", "生效结束"]}
          value={draft.effectiveRange}
          onChange={(value) => patchDraft({ effectiveRange: value ?? [] })}
        />
        <div className="col-start-4 flex items-center justify-end gap-2">
          <Tooltip content="搜索">
            <Button type="primary" icon={<IconSearch />} onClick={handleSearch} />
          </Tooltip>
          <Tooltip content="重置">
            <Button icon={<IconRefresh />} onClick={handleReset} />
          </Tooltip>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="ml-auto flex items-center gap-2">
          <Can permission="talent:transfer:create">
            <Tooltip content="新增异动">
              <Button icon={<IconPlus />} onClick={openCreate} />
            </Tooltip>
          </Can>
        </div>
      </div>

      <div>
        {/* Spin 必须带 block：Arco 的 .arco-spin 是 display:inline-block，会按内容宽度收缩 */}
        <Spin loading={loading} dot block>
          <Table rowKey="id" columns={columns} data={data} pagination={false} scroll={{ x: TABLE_SCROLL_X }} />
        </Spin>
        <div className="mt-4 flex justify-end">
          <Pagination
            showTotal={(count) => `共 ${count} 条`}
            total={total}
            current={page}
            pageSize={pageSize}
            sizeCanChange
            sizeOptions={PAGE_SIZE_OPTIONS}
            onChange={(currentPage, currentSize) => {
              setPage(currentPage);
              setPageSize(currentSize);
            }}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      </div>

      <Drawer
        visible={drawerMode !== null}
        placement="right"
        width={drawerMode === "detail" ? 480 : 520}
        title={drawerMode === "detail" ? "异动详情" : "新增异动"}
        unmountOnExit
        footer={drawerMode === "detail" ? null : undefined}
        okText="保存"
        confirmLoading={saving}
        onOk={handleSave}
        onCancel={closeDrawer}
      >
        {drawerMode === "detail" && detailRecord ? (
          <Descriptions
            column={1}
            data={[
              { label: "员工", value: <PersonName name={detailRecord.userName} avatarUrl={detailRecord.userAvatar} /> },
              { label: "工号", value: detailRecord.employeeNo ?? "-" },
              { label: "部门", value: detailRecord.departmentName ?? "-" },
              {
                label: "类型",
                value: <Tag color={TYPE_COLOR[detailRecord.type]}>{TRANSFER_TYPES[detailRecord.type]}</Tag>,
              },
              { label: "原值", value: detailRecord.fromValue },
              { label: "新值", value: detailRecord.toValue },
              { label: "生效日", value: fmtDate(detailRecord.effectiveAt) },
              { label: "审批单号", value: detailRecord.approvalNo ?? "-" },
              { label: "操作人", value: detailRecord.operatorName ?? "-" },
              { label: "登记时间", value: detailRecord.createdAt.slice(0, 19).replace("T", " ") },
              { label: "备注", value: detailRecord.remark ?? "-" },
            ]}
          />
        ) : drawerMode === "create" ? (
          <Form form={form} layout="vertical">
            <Form.Item label="员工" field="userId" rules={[{ required: true, message: "请选择员工" }]}>
              <Select
                showSearch
                allowClear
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
            <Form.Item label="异动类型" field="type" rules={[{ required: true, message: "请选择异动类型" }]}>
              <Select placeholder="选择类型" style={{ width: "100%" }}>
                {TRANSFER_TYPE_KEYS.map((key) => (
                  <Select.Option key={key} value={key}>
                    {TRANSFER_TYPES[key]}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>
            <Form.Item label="原值" field="fromValue" rules={[{ required: true, message: "请填写原值" }]}>
              <Input placeholder="变更前的状态（如 原部门 / 原职级）" allowClear />
            </Form.Item>
            <Form.Item label="新值" field="toValue" rules={[{ required: true, message: "请填写新值" }]}>
              <Input placeholder="生效后的状态（如 新部门 / 新职级）" allowClear />
            </Form.Item>
            <Form.Item label="生效日" field="effectiveAt" rules={[{ required: true, message: "请选择生效日" }]}>
              <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} placeholder="选择生效日" />
            </Form.Item>
            <Form.Item label="飞书审批单号" field="approvalNo">
              <Input placeholder="可选，如 AP202612010001" allowClear />
            </Form.Item>
            <Form.Item label="备注" field="remark">
              <Input.TextArea placeholder="可选" autoSize={{ minRows: 2, maxRows: 4 }} />
            </Form.Item>
            <Space>
              <span className="text-xs text-gray-400">异动记录只增不改，保存后不可编辑。</span>
            </Space>
          </Form>
        ) : null}
      </Drawer>
    </div>
  );
}
