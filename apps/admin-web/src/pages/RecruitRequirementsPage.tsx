/**
 * 招聘需求 —— 按 SampleListPage 样板落地：筛选条件网格（岗位关键字 / 状态）→ 操作行（新增）→
 * 表格（Spin dot + 独立分页，右端固定操作列）→ 右侧抽屉（新增 / 编辑 / 详情共用）。
 */
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Notification,
  Pagination,
  Select,
  Spin,
  Table,
  Tag,
  Tooltip,
} from "@arco-design/web-react";
import { IconEdit, IconEye, IconPlus, IconRefresh, IconSearch } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import { REQUIREMENT_STATUS, REQUIREMENT_STATUS_KEYS, type RequirementStatus } from "@owl/shared";
import { get, post, put } from "../api/client";
import { Can } from "../components/Can";

interface RequirementItem {
  id: number;
  title: string;
  departmentName: string | null;
  headcount: number;
  requirement: string | null;
  status: RequirementStatus;
  ownerName: string | null;
  remark: string | null;
  candidateCount: number;
  createdAt: string;
}

interface RequirementPageData {
  list: RequirementItem[];
  pageNum: number;
  pageSize: number;
  total: number;
}

interface RequirementFormValues {
  title?: string;
  departmentName?: string | null;
  headcount?: number;
  requirement?: string | null;
  remark?: string | null;
  status?: RequirementStatus;
}

type DrawerMode = "create" | "edit" | "detail";

const STATUS_ALL = "";
const DRAWER_TITLE: Record<DrawerMode, string> = { create: "新增需求", edit: "编辑需求", detail: "需求详情" };
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const TABLE_SCROLL_X = 980;
const DEFAULT_HEADCOUNT = 1;
const STATUS_COLOR: Record<RequirementStatus, string> = { open: "green", paused: "orange", closed: "gray" };

interface Filters {
  keyword: string;
  status: RequirementStatus | typeof STATUS_ALL;
}

const EMPTY_FILTERS: Filters = { keyword: "", status: STATUS_ALL };

const STATUS_OPTIONS = [
  { label: "全部状态", value: STATUS_ALL },
  ...REQUIREMENT_STATUS_KEYS.map((key) => ({ label: REQUIREMENT_STATUS[key], value: key })),
];

export function RecruitRequirementsPage() {
  const [data, setData] = useState<RequirementItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);

  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [current, setCurrent] = useState<RequirementItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<RequirementFormValues>();

  const load = useCallback(async (currentPage: number, size: number, filters: Filters) => {
    setLoading(true);
    try {
      const response = await get<RequirementPageData>("/talent/recruit-requirements", {
        page: currentPage,
        pageSize: size,
        keyword: filters.keyword || undefined,
        status: filters.status || undefined,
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

  const openDrawer = (mode: DrawerMode, record?: RequirementItem) => {
    setCurrent(record ?? null);
    setDrawerMode(mode);
    if (mode !== "detail") {
      form.resetFields();
      if (record) {
        form.setFieldsValue({
          title: record.title,
          departmentName: record.departmentName,
          headcount: record.headcount,
          requirement: record.requirement,
          remark: record.remark,
          status: record.status,
        });
      } else {
        form.setFieldsValue({ headcount: DEFAULT_HEADCOUNT, status: "open" });
      }
    }
  };

  const closeDrawer = () => {
    setDrawerMode(null);
    setCurrent(null);
  };

  const handleSave = async () => {
    const values = await form.validate().catch(() => null);
    if (!values) return;
    setSaving(true);
    try {
      if (drawerMode === "edit" && current) {
        await put(`/talent/recruit-requirements/${current.id}`, values);
        Notification.success({ title: "成功", content: "需求已保存" });
      } else {
        await post("/talent/recruit-requirements", { ...values, status: undefined });
        Notification.success({ title: "成功", content: "需求已新增" });
        setPage(1);
      }
      closeDrawer();
      void load(page, pageSize, applied);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnProps<RequirementItem>[] = [
    {
      title: "岗位名称",
      dataIndex: "title",
      fixed: "left" as const,
      width: 200,
      render: (value: string) => (
        <Tooltip content={value}>
          <span className="block max-w-[170px] truncate">{value}</span>
        </Tooltip>
      ),
    },
    {
      title: "部门",
      dataIndex: "departmentName",
      width: 160,
      render: (value: string | null) => value ?? "-",
    },
    { title: "招聘人数", dataIndex: "headcount", width: 100 },
    {
      title: "状态",
      dataIndex: "status",
      width: 110,
      render: (value: RequirementStatus) => <Tag color={STATUS_COLOR[value]}>{REQUIREMENT_STATUS[value]}</Tag>,
    },
    { title: "候选人", dataIndex: "candidateCount", width: 100 },
    { title: "负责人", dataIndex: "ownerName", width: 120, render: (value: string | null) => value ?? "-" },
    {
      title: "岗位要求",
      dataIndex: "requirement",
      width: 220,
      render: (value: string | null) =>
        value ? (
          <Tooltip content={value}>
            <span className="block max-w-[190px] truncate text-gray-600">{value}</span>
          </Tooltip>
        ) : (
          "-"
        ),
    },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 110,
      render: (_: unknown, record: RequirementItem) => (
        <span className="flex items-center gap-1">
          <Tooltip content="详情">
            <Button type="text" icon={<IconEye />} onClick={() => openDrawer("detail", record)} />
          </Tooltip>
          <Can permission="talent:recruit:update">
            <Tooltip content="编辑">
              <Button type="text" icon={<IconEdit />} onClick={() => openDrawer("edit", record)} />
            </Tooltip>
          </Can>
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">招聘需求</h1>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <Input
          placeholder="岗位名称"
          style={{ width: "100%" }}
          value={draft.keyword}
          onChange={(value) => patchDraft({ keyword: value })}
          onPressEnter={() => {
            setApplied(draft);
            setPage(1);
          }}
        />
        <Select
          placeholder="状态"
          style={{ width: "100%" }}
          value={draft.status}
          onChange={(value) => patchDraft({ status: value as Filters["status"] })}
          options={STATUS_OPTIONS}
        />
        <div className="col-start-4 flex items-center justify-end gap-2">
          <Tooltip content="搜索">
            <Button
              type="primary"
              icon={<IconSearch />}
              onClick={() => {
                setApplied(draft);
                setPage(1);
              }}
            />
          </Tooltip>
          <Tooltip content="重置">
            <Button
              icon={<IconRefresh />}
              onClick={() => {
                setDraft(EMPTY_FILTERS);
                setApplied(EMPTY_FILTERS);
                setPage(1);
              }}
            />
          </Tooltip>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="ml-auto flex items-center gap-2">
          <Can permission="talent:recruit:create">
            <Tooltip content="新增">
              <Button icon={<IconPlus />} onClick={() => openDrawer("create")} />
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
        title={drawerMode ? DRAWER_TITLE[drawerMode] : ""}
        unmountOnExit
        footer={drawerMode === "detail" ? null : undefined}
        okText="保存"
        confirmLoading={saving}
        onOk={handleSave}
        onCancel={closeDrawer}
      >
        {drawerMode === "detail" && current ? (
          <Descriptions
            column={1}
            data={[
              { label: "岗位名称", value: current.title },
              { label: "部门", value: current.departmentName ?? "-" },
              { label: "招聘人数", value: current.headcount },
              {
                label: "状态",
                value: <Tag color={STATUS_COLOR[current.status]}>{REQUIREMENT_STATUS[current.status]}</Tag>,
              },
              { label: "已关联候选人", value: current.candidateCount },
              { label: "负责人", value: current.ownerName ?? "-" },
              { label: "岗位要求", value: current.requirement ?? "-" },
              { label: "备注", value: current.remark ?? "-" },
              { label: "创建时间", value: current.createdAt.slice(0, 19).replace("T", " ") },
            ]}
          />
        ) : (
          <Form form={form} layout="vertical">
            <Form.Item label="岗位名称" field="title" rules={[{ required: true, message: "请输入岗位名称" }]}>
              <Input placeholder="如 前端工程师" allowClear />
            </Form.Item>
            <Form.Item label="部门" field="departmentName">
              <Input placeholder="如 流程与IT中心" allowClear />
            </Form.Item>
            <Form.Item label="招聘人数" field="headcount" rules={[{ required: true, message: "请输入招聘人数" }]}>
              <InputNumber min={1} max={100} style={{ width: "100%" }} placeholder="请输入招聘人数" />
            </Form.Item>
            {drawerMode === "edit" ? (
              <Form.Item label="状态" field="status">
                <Select style={{ width: "100%" }}>
                  {REQUIREMENT_STATUS_KEYS.map((key) => (
                    <Select.Option key={key} value={key}>
                      {REQUIREMENT_STATUS[key]}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            ) : null}
            <Form.Item label="岗位要求" field="requirement">
              <Input.TextArea placeholder="岗位职责与要求" autoSize={{ minRows: 3, maxRows: 6 }} />
            </Form.Item>
            <Form.Item label="备注" field="remark">
              <Input.TextArea placeholder="可选" autoSize={{ minRows: 2, maxRows: 4 }} />
            </Form.Item>
          </Form>
        )}
      </Drawer>
    </div>
  );
}
