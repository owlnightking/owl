/**
 * 凭证管理 —— 列表 + 右侧抽屉（详情/制单/编辑）。制单校验借贷平衡（后端兜底），
 * 制单 ≠ 审核；状态流转：草稿 → 审核 → 记账；已记账只能红冲（生成红字凭证）。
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
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
} from "@arco-design/web-react";
import { IconDelete, IconEdit, IconEye, IconPlus, IconRefresh, IconSearch } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import { VOUCHER_SOURCE_TYPES, VOUCHER_STATUS, type VoucherSourceType, type VoucherStatus } from "@owl/shared";
import { get, post, put } from "../api/client";
import { Can } from "../components/Can";
import { AccountPicker, useAccountOptions } from "../components/finance/AccountPicker";

interface VoucherItem {
  id: number;
  accountId: number;
  accountCode: string;
  accountName: string;
  summary: string;
  debitAmount: string;
  creditAmount: string;
  auxDepartmentName: string | null;
  auxSupplierName: string | null;
  auxCustomerName: string | null;
  auxEmployeeId: number | null;
  auxEmployeeName: string | null;
}

interface VoucherDetail {
  id: number;
  voucherNo: string;
  voucherDate: string;
  period: string;
  status: VoucherStatus;
  sourceType: VoucherSourceType;
  remark: string | null;
  preparedByName: string | null;
  auditedByName: string | null;
  auditedAt: string | null;
  postedByName: string | null;
  postedAt: string | null;
  reverseOfId: number | null;
  totalDebit: string;
  totalCredit: string;
  items: VoucherItem[];
}

interface VoucherPageData {
  list: VoucherDetail[];
  pageNum: number;
  pageSize: number;
  total: number;
}

interface DraftItem {
  key: number;
  accountId?: number;
  summary: string;
  debitAmount: string;
  creditAmount: string;
  auxDepartmentName: string;
  auxSupplierName: string;
  auxCustomerName: string;
  auxEmployeeName: string;
}

type DrawerMode = "detail" | "create" | "edit";

const DATE_FORMAT = "YYYY-MM-DD";
const STATUS_ALL = "";
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const TABLE_SCROLL_X = 1180;
const STATUS_COLOR: Record<VoucherStatus, string> = {
  draft: "gray",
  audited: "arcoblue",
  posted: "green",
  reversed: "red",
};
const EMPTY_ITEM: DraftItem = {
  key: 0,
  summary: "",
  debitAmount: "0.00",
  creditAmount: "0.00",
  auxDepartmentName: "",
  auxSupplierName: "",
  auxCustomerName: "",
  auxEmployeeName: "",
};

function formatItems(items: DraftItem[]) {
  return items.map((item) => ({
    accountId: item.accountId ?? 0,
    summary: item.summary,
    debitAmount: item.debitAmount || "0.00",
    creditAmount: item.creditAmount || "0.00",
    auxDepartmentName: item.auxDepartmentName || null,
    auxSupplierName: item.auxSupplierName || null,
    auxCustomerName: item.auxCustomerName || null,
    auxEmployeeName: item.auxEmployeeName || null,
  }));
}

export function FinanceVouchersPage() {
  const [data, setData] = useState<VoucherDetail[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("");
  const [status, setStatus] = useState<VoucherStatus | typeof STATUS_ALL>("");
  const [keyword, setKeyword] = useState("");
  const [applied, setApplied] = useState({ period: "", status: "", keyword: "" });

  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [detail, setDetail] = useState<VoucherDetail | null>(null);
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<{ voucherDate?: string; remark?: string }>();
  useAccountOptions();

  const load = useCallback(async (currentPage: number, size: number, filters: typeof applied) => {
    setLoading(true);
    try {
      const response = await get<VoucherPageData>("/finance/vouchers", {
        page: currentPage,
        pageSize: size,
        period: filters.period || undefined,
        status: filters.status || undefined,
        keyword: filters.keyword || undefined,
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

  const openDetail = async (id: number) => {
    setDrawerMode("detail");
    setDetail(null);
    try {
      setDetail(await get<VoucherDetail>(`/finance/vouchers/${id}`));
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载详情失败" });
    }
  };

  const openCreate = () => {
    form.resetFields();
    form.setFieldsValue({ voucherDate: new Date().toISOString().slice(0, 10) });
    setDraftItems([
      { ...EMPTY_ITEM, key: Date.now() },
      { ...EMPTY_ITEM, key: Date.now() + 1 },
    ]);
    setDrawerMode("create");
  };

  const openEdit = (record: VoucherDetail) => {
    form.setFieldsValue({ voucherDate: record.voucherDate, remark: record.remark ?? "" });
    setDraftItems(
      record.items.map((item, index) => ({
        key: index,
        accountId: item.accountId,
        summary: item.summary,
        debitAmount: item.debitAmount,
        creditAmount: item.creditAmount,
        auxDepartmentName: item.auxDepartmentName ?? "",
        auxSupplierName: item.auxSupplierName ?? "",
        auxCustomerName: item.auxCustomerName ?? "",
        auxEmployeeName: item.auxEmployeeName ?? "",
      }))
    );
    setDetail(record);
    setDrawerMode("edit");
  };

  const patchItem = (key: number, patch: Partial<DraftItem>) => {
    setDraftItems((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  };

  const handleSave = async () => {
    const values = await form.validate().catch(() => null);
    if (!values) return;
    setSaving(true);
    try {
      const payload = {
        voucherDate: values.voucherDate ?? "",
        remark: values.remark || null,
        items: formatItems(draftItems),
      };
      if (drawerMode === "edit" && detail) {
        await put(`/finance/vouchers/${detail.id}`, payload);
        Notification.success({ title: "成功", content: "凭证已保存" });
      } else {
        await post("/finance/vouchers", payload);
        Notification.success({ title: "成功", content: "凭证已创建（草稿）" });
        setPage(1);
      }
      setDrawerMode(null);
      void load(page, pageSize, applied);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  };

  const transition = async (id: number, action: "audit" | "post" | "reverse") => {
    try {
      await post(`/finance/vouchers/${id}/${action}`);
      Notification.success({
        title: "成功",
        content: action === "audit" ? "已审核" : action === "post" ? "已记账" : "已红冲",
      });
      await openDetail(id);
      void load(page, pageSize, applied);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "操作失败" });
    }
  };

  const columns: ColumnProps<VoucherDetail>[] = [
    {
      title: "凭证号",
      dataIndex: "voucherNo",
      fixed: "left" as const,
      width: 150,
      render: (value: string) => <span className="font-mono text-gray-800">{value}</span>,
    },
    { title: "日期", dataIndex: "voucherDate", width: 120 },
    {
      title: "摘要",
      dataIndex: "items",
      width: 220,
      render: (items: VoucherItem[]) => (
        <Tooltip content={items.map((item) => item.summary).join("；")}>
          <span className="block max-w-[190px] truncate text-gray-700">
            {items[0]?.summary ?? "-"}
            {items.length > 1 ? ` 等 ${items.length} 条` : ""}
          </span>
        </Tooltip>
      ),
    },
    { title: "借方合计", dataIndex: "totalDebit", width: 110 },
    { title: "贷方合计", dataIndex: "totalCredit", width: 110 },
    {
      title: "状态",
      dataIndex: "status",
      width: 100,
      render: (value: VoucherStatus) => <Tag color={STATUS_COLOR[value]}>{VOUCHER_STATUS[value]}</Tag>,
    },
    {
      title: "来源",
      dataIndex: "sourceType",
      width: 90,
      render: (value: VoucherSourceType) => VOUCHER_SOURCE_TYPES[value],
    },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 100,
      render: (_: unknown, record: VoucherDetail) => (
        <span className="flex items-center gap-1">
          <Tooltip content="详情">
            <Button type="text" icon={<IconEye />} onClick={() => void openDetail(record.id)} />
          </Tooltip>
          {record.status === "draft" ? (
            <Can permission="finance:voucher:write">
              <Tooltip content="编辑">
                <Button type="text" icon={<IconEdit />} onClick={() => openEdit(record)} />
              </Tooltip>
            </Can>
          ) : null}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">凭证管理</h1>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <Input placeholder="凭证号 / 摘要" style={{ width: "100%" }} value={keyword} onChange={setKeyword} allowClear />
        <Select
          placeholder="状态"
          style={{ width: "100%" }}
          value={status}
          onChange={(value) => setStatus(value as VoucherStatus | typeof STATUS_ALL)}
          options={[
            { label: "全部状态", value: STATUS_ALL },
            ...Object.entries(VOUCHER_STATUS).map(([key, label]) => ({ label, value: key })),
          ]}
        />
        <DatePicker.MonthPicker
          format="YYYY-MM"
          style={{ width: "100%" }}
          placeholder="期间（可选）"
          value={period || undefined}
          onChange={(value) => setPeriod(value ?? "")}
        />
        <div className="col-start-4 flex items-center justify-end gap-2">
          <Tooltip content="搜索">
            <Button
              type="primary"
              icon={<IconSearch />}
              onClick={() => {
                setApplied({ period, status, keyword });
                setPage(1);
              }}
            />
          </Tooltip>
          <Tooltip content="重置">
            <Button
              icon={<IconRefresh />}
              onClick={() => {
                setPeriod("");
                setStatus("");
                setKeyword("");
                setApplied({ period: "", status: "", keyword: "" });
                setPage(1);
              }}
            />
          </Tooltip>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="ml-auto flex items-center gap-2">
          <Can permission="finance:voucher:write">
            <Tooltip content="制单">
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
        width={drawerMode === "detail" ? 620 : 720}
        title={
          drawerMode === "detail" ? `凭证 ${detail?.voucherNo ?? ""}` : drawerMode === "edit" ? "编辑凭证" : "制单"
        }
        unmountOnExit
        footer={drawerMode === "detail" ? null : undefined}
        okText="保存"
        confirmLoading={saving}
        onOk={handleSave}
        onCancel={() => setDrawerMode(null)}
      >
        {drawerMode === "detail" ? (
          !detail ? (
            <Spin loading dot block className="mt-10" />
          ) : (
            <div>
              <Descriptions
                column={2}
                data={[
                  { label: "凭证号", value: detail.voucherNo },
                  { label: "日期", value: detail.voucherDate },
                  {
                    label: "状态",
                    value: <Tag color={STATUS_COLOR[detail.status]}>{VOUCHER_STATUS[detail.status]}</Tag>,
                  },
                  { label: "来源", value: VOUCHER_SOURCE_TYPES[detail.sourceType] },
                  { label: "制单人", value: detail.preparedByName ?? "-" },
                  { label: "审核人", value: detail.auditedByName ?? "-" },
                  { label: "记账人", value: detail.postedByName ?? "-" },
                  { label: "备注", value: detail.remark ?? "-" },
                ]}
              />
              <Table
                rowKey="id"
                size="small"
                className="mt-3"
                pagination={false}
                scroll={{ x: 560 }}
                columns={[
                  { title: "摘要", dataIndex: "summary", width: 140 },
                  {
                    title: "科目",
                    dataIndex: "accountCode",
                    width: 160,
                    render: (_: unknown, r: VoucherItem) => `${r.accountCode} ${r.accountName}`,
                  },
                  { title: "借方", dataIndex: "debitAmount", width: 90 },
                  { title: "贷方", dataIndex: "creditAmount", width: 90 },
                  {
                    title: "辅助核算",
                    dataIndex: "auxDepartmentName",
                    width: 130,
                    render: (_: unknown, r: VoucherItem) =>
                      [r.auxDepartmentName, r.auxSupplierName, r.auxCustomerName, r.auxEmployeeName]
                        .filter(Boolean)
                        .join(" / ") || "-",
                  },
                ]}
                data={detail.items}
              />
              <Can permission="finance:voucher:audit">
                <Space className="mt-4">
                  {detail.status === "draft" ? (
                    <Popconfirm className="w-56" title="确认审核该凭证？" onOk={() => transition(detail.id, "audit")}>
                      <Button type="primary" size="small">
                        审核
                      </Button>
                    </Popconfirm>
                  ) : null}
                  {detail.status === "audited" ? (
                    <Popconfirm
                      className="w-56"
                      title="确认记账？记账后不可修改。"
                      onOk={() => transition(detail.id, "post")}
                    >
                      <Button type="primary" size="small">
                        记账
                      </Button>
                    </Popconfirm>
                  ) : null}
                  {detail.status === "posted" ? (
                    <Popconfirm
                      className="w-64"
                      title="确认红冲？将生成金额取负的红字凭证。"
                      onOk={() => transition(detail.id, "reverse")}
                    >
                      <Button status="danger" size="small">
                        红冲
                      </Button>
                    </Popconfirm>
                  ) : null}
                </Space>
              </Can>
            </div>
          )
        ) : (
          <Form form={form} layout="vertical">
            <div className="grid grid-cols-2 gap-3">
              <Form.Item label="凭证日期" field="voucherDate" rules={[{ required: true, message: "请选择日期" }]}>
                <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} placeholder="凭证日期" />
              </Form.Item>
              <Form.Item label="备注" field="remark">
                <Input placeholder="可选" allowClear />
              </Form.Item>
            </div>
            <div className="mb-2 text-sm font-medium text-gray-600">分录</div>
            {draftItems.map((item, index) => (
              <div key={item.key} className="mb-3 rounded border border-gray-200 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm text-gray-500">分录 {index + 1}</span>
                  <Button
                    type="text"
                    status="danger"
                    size="small"
                    icon={<IconDelete />}
                    onClick={() => setDraftItems((prev) => prev.filter((row) => row.key !== item.key))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-gray-500">
                    科目 *
                    <AccountPicker
                      value={item.accountId}
                      onChange={(value) => patchItem(item.key, { accountId: value })}
                    />
                  </label>
                  <label className="text-xs text-gray-500">
                    摘要 *
                    <Input
                      size="small"
                      value={item.summary}
                      onChange={(value) => patchItem(item.key, { summary: value })}
                    />
                  </label>
                  <label className="text-xs text-gray-500">
                    借方
                    <Input
                      size="small"
                      value={item.debitAmount}
                      onChange={(value) => patchItem(item.key, { debitAmount: value })}
                    />
                  </label>
                  <label className="text-xs text-gray-500">
                    贷方
                    <Input
                      size="small"
                      value={item.creditAmount}
                      onChange={(value) => patchItem(item.key, { creditAmount: value })}
                    />
                  </label>
                  <label className="text-xs text-gray-500">
                    部门
                    <Input
                      size="small"
                      value={item.auxDepartmentName}
                      onChange={(value) => patchItem(item.key, { auxDepartmentName: value })}
                    />
                  </label>
                  <label className="text-xs text-gray-500">
                    供应商
                    <Input
                      size="small"
                      value={item.auxSupplierName}
                      onChange={(value) => patchItem(item.key, { auxSupplierName: value })}
                    />
                  </label>
                  <label className="text-xs text-gray-500">
                    客户
                    <Input
                      size="small"
                      value={item.auxCustomerName}
                      onChange={(value) => patchItem(item.key, { auxCustomerName: value })}
                    />
                  </label>
                  <label className="text-xs text-gray-500">
                    员工
                    <Input
                      size="small"
                      value={item.auxEmployeeName}
                      onChange={(value) => patchItem(item.key, { auxEmployeeName: value })}
                    />
                  </label>
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between">
              <Button
                type="dashed"
                icon={<IconPlus />}
                onClick={() => setDraftItems((prev) => [...prev, { ...EMPTY_ITEM, key: Date.now() }])}
              >
                添加分录
              </Button>
              <span className="text-sm text-gray-600">
                借方合计 {accountSum(draftItems, "debitAmount")} / 贷方合计 {accountSum(draftItems, "creditAmount")}
              </span>
            </div>
            <div className="mt-2 text-xs text-gray-400">保存后为草稿；审核人与制单人须为不同用户。</div>
          </Form>
        )}
      </Drawer>
    </div>
  );
}

function accountSum(items: DraftItem[], field: "debitAmount" | "creditAmount"): string {
  const cents = items.reduce((sum, item) => sum + Math.round(Number(item[field] || "0") * 100), 0);
  return (cents / 100).toFixed(2);
}
