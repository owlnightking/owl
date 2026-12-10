/**
 * 候选人 —— 按 SampleListPage 样板落地：筛选（关键字 / 状态 / 招聘需求）→ 操作行（新增）→ 表格 → 右侧抽屉。
 * 抽屉三种用途：新增 / 编辑（候选人字段）/ 详情（基本信息 + 状态流转 + 面试轮次 + Offer + 入职）。
 * 候选人状态机由后端校验（@owl/shared 的 CANDIDATE_STATUS_TRANSITIONS），前端只按当前状态给出可选项。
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
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Tooltip,
} from "@arco-design/web-react";
import { IconEdit, IconEye, IconPlus, IconRefresh, IconSearch } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import {
  CANDIDATE_SOURCES,
  CANDIDATE_SOURCE_KEYS,
  CANDIDATE_STATUS,
  CANDIDATE_STATUS_KEYS,
  CANDIDATE_STATUS_TRANSITIONS,
  INTERVIEW_RESULT,
  OFFER_STATUS,
  type CandidateSource,
  type CandidateStatus,
  type InterviewResult,
  type OfferStatus,
} from "@owl/shared";
import { get, post, put } from "../api/client";
import { Can } from "../components/Can";

interface CandidateItem {
  id: number;
  requirementId: number | null;
  requirementTitle: string | null;
  name: string;
  mobile: string;
  email: string | null;
  source: CandidateSource | null;
  status: CandidateStatus;
  currentCompany: string | null;
  currentTitle: string | null;
  expectedSalary: number | null;
  remark: string | null;
  roundCount: number;
  createdAt: string;
}

interface InterviewRoundItem {
  id: number;
  roundNo: number;
  interviewerName: string | null;
  scheduledAt: string | null;
  result: InterviewResult;
  score: number | null;
  comment: string | null;
}

interface JobOfferItem {
  id: number;
  title: string;
  salary: number | null;
  expectedOnboardAt: string | null;
  approvalNo: string | null;
  status: OfferStatus;
  remark: string | null;
}

interface CandidateDetail extends CandidateItem {
  rounds: InterviewRoundItem[];
  offers: JobOfferItem[];
}

interface CandidatePageData {
  list: CandidateItem[];
  pageNum: number;
  pageSize: number;
  total: number;
}

interface RequirementOption {
  id: number;
  title: string;
}

interface EmployeeOption {
  id: number;
  name: string;
  employeeNo: string | null;
}

interface CandidateFormValues {
  name?: string;
  mobile?: string;
  email?: string | null;
  requirementId?: number | null;
  source?: CandidateSource | null;
  currentCompany?: string | null;
  currentTitle?: string | null;
  expectedSalary?: number | null;
  remark?: string | null;
}

type DrawerMode = "create" | "edit" | "detail";

const DATE_FORMAT = "YYYY-MM-DD";
const STATUS_ALL = "";
const DRAWER_TITLE: Record<DrawerMode, string> = { create: "新增候选人", edit: "编辑候选人", detail: "候选人详情" };
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const TABLE_SCROLL_X = 1400;
const REMOTE_PAGE_SIZE = 20;
const STATUS_COLOR: Record<CandidateStatus, string> = {
  screening: "gray",
  interview: "arcoblue",
  offer: "orange",
  hired: "green",
  rejected: "red",
  pool: "purple",
};
const RESULT_COLOR: Record<InterviewResult, string> = { pending: "gray", pass: "green", fail: "red" };
const OFFER_COLOR: Record<OfferStatus, string> = {
  draft: "gray",
  sent: "arcoblue",
  accepted: "green",
  rejected: "red",
  onboarded: "green",
};

interface Filters {
  keyword: string;
  status: CandidateStatus | typeof STATUS_ALL;
  requirementId?: number;
}

const EMPTY_FILTERS: Filters = { keyword: "", status: STATUS_ALL };

export function CandidatesPage() {
  const [data, setData] = useState<CandidateItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [requirementOptions, setRequirementOptions] = useState<RequirementOption[]>([]);

  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [current, setCurrent] = useState<CandidateItem | null>(null);
  const [detail, setDetail] = useState<CandidateDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("basic");

  const [statusTarget, setStatusTarget] = useState<CandidateStatus | undefined>(undefined);
  const [roundForm] = Form.useForm<{ interviewerName?: string; scheduledAt?: string; comment?: string }>();
  const [offerForm] = Form.useForm<{
    title?: string;
    salary?: number;
    expectedOnboardAt?: string;
    approvalNo?: string;
  }>();
  const [onboardForm] = Form.useForm<{ userId?: number; effectiveAt?: string; approvalNo?: string }>();
  const [employeeOptions, setEmployeeOptions] = useState<EmployeeOption[]>([]);
  const [employeeLoading, setEmployeeLoading] = useState(false);
  const [form] = Form.useForm<CandidateFormValues>();

  const load = useCallback(async (currentPage: number, size: number, filters: Filters) => {
    setLoading(true);
    try {
      const response = await get<CandidatePageData>("/talent/candidates", {
        page: currentPage,
        pageSize: size,
        keyword: filters.keyword || undefined,
        status: filters.status || undefined,
        requirementId: filters.requirementId,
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

  useEffect(() => {
    void (async () => {
      try {
        const response = await get<{ list: RequirementOption[] }>("/talent/recruit-requirements", {
          page: 1,
          pageSize: REMOTE_PAGE_SIZE,
        });
        setRequirementOptions(response.list);
      } catch (error) {
        Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载招聘需求失败" });
      }
    })();
  }, []);

  const loadDetail = useCallback(async (id: number) => {
    setDetailLoading(true);
    try {
      setDetail(await get<CandidateDetail>(`/talent/candidates/${id}`));
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载详情失败" });
    } finally {
      setDetailLoading(false);
    }
  }, []);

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

  const openDrawer = (mode: DrawerMode, record?: CandidateItem) => {
    setDrawerMode(mode);
    setCurrent(record ?? null);
    setDetail(null);
    setActiveTab("basic");
    setStatusTarget(undefined);
    if (mode === "detail" && record) {
      void loadDetail(record.id);
    }
    if (mode === "create") {
      form.resetFields();
    }
    if (mode === "edit" && record) {
      form.resetFields();
      form.setFieldsValue({
        name: record.name,
        mobile: record.mobile,
        email: record.email,
        requirementId: record.requirementId ?? undefined,
        source: record.source ?? undefined,
        currentCompany: record.currentCompany,
        currentTitle: record.currentTitle,
        expectedSalary: record.expectedSalary,
        remark: record.remark,
      });
      setDetail(null);
    }
    if (mode === "detail") {
      roundForm.resetFields();
      offerForm.resetFields();
      onboardForm.resetFields();
      setEmployeeOptions([]);
      void searchEmployees("");
    }
  };

  const closeDrawer = () => {
    setDrawerMode(null);
    setCurrent(null);
    setDetail(null);
  };

  const handleSave = async () => {
    const values = await form.validate().catch(() => null);
    if (!values) return;
    setSaving(true);
    try {
      if (drawerMode === "edit" && current) {
        await put(`/talent/candidates/${current.id}`, values);
        Notification.success({ title: "成功", content: "候选人已保存" });
      } else {
        await post("/talent/candidates", values);
        Notification.success({ title: "成功", content: "候选人已新增" });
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

  const changeStatus = async () => {
    if (!detail || !statusTarget) return;
    try {
      await put(`/talent/candidates/${detail.id}`, { status: statusTarget });
      Notification.success({ title: "成功", content: `已流转为「${CANDIDATE_STATUS[statusTarget]}」` });
      setStatusTarget(undefined);
      await loadDetail(detail.id);
      void load(page, pageSize, applied);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "状态流转失败" });
    }
  };

  const addRound = async () => {
    if (!detail) return;
    const values = await roundForm.validate().catch(() => null);
    if (!values) return;
    try {
      await post(`/talent/candidates/${detail.id}/rounds`, values);
      Notification.success({ title: "成功", content: "面试轮次已新增" });
      roundForm.resetFields();
      await loadDetail(detail.id);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "新增轮次失败" });
    }
  };

  const markRound = async (round: InterviewRoundItem, result: InterviewResult) => {
    if (!detail) return;
    try {
      await put(`/talent/candidates/${detail.id}/rounds/${round.id}`, { result });
      Notification.success({ title: "成功", content: `第 ${round.roundNo} 轮标记为${INTERVIEW_RESULT[result]}` });
      await loadDetail(detail.id);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "更新轮次失败" });
    }
  };

  const addOffer = async () => {
    if (!detail) return;
    const values = await offerForm.validate().catch(() => null);
    if (!values) return;
    try {
      await post(`/talent/candidates/${detail.id}/offers`, values);
      Notification.success({ title: "成功", content: "Offer 已新增" });
      offerForm.resetFields();
      await loadDetail(detail.id);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "新增 Offer 失败" });
    }
  };

  const onboard = async () => {
    if (!detail) return;
    const values = await onboardForm.validate().catch(() => null);
    if (!values) return;
    try {
      await post(`/talent/candidates/${detail.id}/onboard`, values);
      Notification.success({ title: "成功", content: "入职已办理，已同步写入职异动" });
      onboardForm.resetFields();
      await loadDetail(detail.id);
      void load(page, pageSize, applied);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "入职办理失败" });
    }
  };

  const nextStatuses = useMemo(() => (detail ? CANDIDATE_STATUS_TRANSITIONS[detail.status] : []), [detail]);

  const columns: ColumnProps<CandidateItem>[] = [
    {
      title: "姓名",
      dataIndex: "name",
      fixed: "left" as const,
      width: 130,
      render: (value: string) => <span className="font-medium text-gray-800">{value}</span>,
    },
    { title: "手机号", dataIndex: "mobile", width: 130 },
    {
      title: "应聘岗位",
      dataIndex: "requirementTitle",
      width: 160,
      render: (value: string | null) => value ?? "-",
    },
    {
      title: "渠道",
      dataIndex: "source",
      width: 110,
      render: (value: CandidateSource | null) => (value ? CANDIDATE_SOURCES[value] : "-"),
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 100,
      render: (value: CandidateStatus) => <Tag color={STATUS_COLOR[value]}>{CANDIDATE_STATUS[value]}</Tag>,
    },
    {
      title: "当前公司 / 职位",
      dataIndex: "currentCompany",
      width: 220,
      render: (_: unknown, record: CandidateItem) =>
        record.currentCompany || record.currentTitle ? (
          <span className="text-gray-700">
            {record.currentCompany ?? "-"} / {record.currentTitle ?? "-"}
          </span>
        ) : (
          "-"
        ),
    },
    {
      title: "期望月薪",
      dataIndex: "expectedSalary",
      width: 110,
      render: (value: number | null) => (value ? `${value} 元` : "-"),
    },
    { title: "面试轮次", dataIndex: "roundCount", width: 100 },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 110,
      render: (_: unknown, record: CandidateItem) => (
        <span className="flex items-center gap-1">
          <Tooltip content="详情">
            <Button type="text" icon={<IconEye />} onClick={() => openDrawer("detail", record)} />
          </Tooltip>
          <Can permission="talent:candidate:update">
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
        <h1 className="text-xl font-semibold text-gray-800">候选人</h1>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <Input
          placeholder="姓名 / 手机号 / 公司"
          style={{ width: "100%" }}
          value={draft.keyword}
          onChange={(value) => setDraft((prev) => ({ ...prev, keyword: value }))}
          onPressEnter={() => {
            setApplied(draft);
            setPage(1);
          }}
        />
        <Select
          placeholder="状态"
          style={{ width: "100%" }}
          value={draft.status}
          onChange={(value) => setDraft((prev) => ({ ...prev, status: value as Filters["status"] }))}
          options={[
            { label: "全部状态", value: STATUS_ALL },
            ...CANDIDATE_STATUS_KEYS.map((key) => ({ label: CANDIDATE_STATUS[key], value: key })),
          ]}
        />
        <Select
          placeholder="应聘岗位"
          allowClear
          style={{ width: "100%" }}
          value={draft.requirementId}
          onChange={(value) => setDraft((prev) => ({ ...prev, requirementId: value }))}
          options={requirementOptions.map((option) => ({ label: option.title, value: option.id }))}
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
          <Can permission="talent:candidate:create">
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
        width={drawerMode === "detail" ? 620 : 520}
        title={drawerMode ? DRAWER_TITLE[drawerMode] : ""}
        unmountOnExit
        footer={drawerMode === "detail" ? null : undefined}
        okText="保存"
        confirmLoading={saving}
        onOk={handleSave}
        onCancel={closeDrawer}
      >
        {drawerMode === "detail" ? (
          detailLoading || !detail ? (
            <Spin loading dot block className="mt-10" />
          ) : (
            <Tabs activeTab={activeTab} onChange={setActiveTab}>
              <Tabs.TabPane key="basic" title="基本信息">
                <Descriptions
                  column={1}
                  data={[
                    { label: "姓名", value: detail.name },
                    { label: "手机号", value: detail.mobile },
                    { label: "邮箱", value: detail.email ?? "-" },
                    { label: "应聘岗位", value: detail.requirementTitle ?? "-" },
                    { label: "渠道", value: detail.source ? CANDIDATE_SOURCES[detail.source] : "-" },
                    {
                      label: "状态",
                      value: <Tag color={STATUS_COLOR[detail.status]}>{CANDIDATE_STATUS[detail.status]}</Tag>,
                    },
                    {
                      label: "当前公司 / 职位",
                      value: `${detail.currentCompany ?? "-"} / ${detail.currentTitle ?? "-"}`,
                    },
                    { label: "期望月薪", value: detail.expectedSalary ? `${detail.expectedSalary} 元` : "-" },
                    { label: "备注", value: detail.remark ?? "-" },
                    { label: "创建时间", value: detail.createdAt.slice(0, 19).replace("T", " ") },
                  ]}
                />
                {nextStatuses.length > 0 ? (
                  <div className="mt-4 flex items-center gap-2">
                    <span className="text-sm text-gray-600">状态流转</span>
                    <Select
                      placeholder="选择目标状态"
                      style={{ width: 180 }}
                      value={statusTarget}
                      onChange={(value) => setStatusTarget(value as CandidateStatus)}
                      options={nextStatuses.map((key) => ({ label: CANDIDATE_STATUS[key], value: key }))}
                    />
                    <Popconfirm className="w-64" title="确认流转候选人状态？" onOk={changeStatus}>
                      <Button type="primary" size="small" disabled={!statusTarget}>
                        确认流转
                      </Button>
                    </Popconfirm>
                  </div>
                ) : (
                  <div className="mt-4 text-sm text-gray-400">该候选人已入职，状态不可再流转。</div>
                )}
              </Tabs.TabPane>

              <Tabs.TabPane key="interview" title="面试">
                <div className="flex flex-col gap-2">
                  {detail.rounds.length === 0 ? (
                    <div className="text-gray-400">暂无面试轮次</div>
                  ) : (
                    detail.rounds.map((round) => (
                      <div
                        key={round.id}
                        className="flex items-center justify-between rounded border border-gray-200 p-3"
                      >
                        <div className="text-sm text-gray-700">
                          <span className="mr-2 font-medium">第 {round.roundNo} 轮</span>
                          <span className="mr-2 text-gray-400">{round.interviewerName ?? "未指定面试官"}</span>
                          {round.scheduledAt ? (
                            <span className="mr-2 text-gray-400">{round.scheduledAt.slice(0, 10)}</span>
                          ) : null}
                          <Tag color={RESULT_COLOR[round.result]}>{INTERVIEW_RESULT[round.result]}</Tag>
                          {round.score !== null ? <span className="ml-2 text-gray-500">{round.score} 分</span> : null}
                          {round.comment ? <div className="text-gray-500">{round.comment}</div> : null}
                        </div>
                        <Space>
                          <Button size="mini" status="success" onClick={() => markRound(round, "pass")}>
                            通过
                          </Button>
                          <Button size="mini" status="danger" onClick={() => markRound(round, "fail")}>
                            未通过
                          </Button>
                        </Space>
                      </div>
                    ))
                  )}
                </div>
                <div className="mt-4 rounded border border-gray-200 p-3">
                  <div className="mb-2 text-sm font-medium text-gray-600">新增面试轮次</div>
                  <Form form={roundForm} layout="vertical">
                    <Form.Item label="面试官姓名" field="interviewerName">
                      <Input placeholder="可选" allowClear />
                    </Form.Item>
                    <Form.Item label="面试时间" field="scheduledAt">
                      <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} placeholder="可选" allowClear />
                    </Form.Item>
                    <Form.Item label="评语" field="comment">
                      <Input.TextArea placeholder="可选" autoSize={{ minRows: 2, maxRows: 4 }} />
                    </Form.Item>
                    <Button type="primary" size="small" onClick={addRound}>
                      添加轮次
                    </Button>
                  </Form>
                </div>
              </Tabs.TabPane>

              <Tabs.TabPane key="offer" title="Offer">
                <div className="flex flex-col gap-2">
                  {detail.offers.length === 0 ? (
                    <div className="text-gray-400">暂无 Offer</div>
                  ) : (
                    detail.offers.map((offer) => (
                      <div key={offer.id} className="rounded border border-gray-200 p-3 text-sm text-gray-700">
                        <span className="mr-2 font-medium">{offer.title}</span>
                        <Tag color={OFFER_COLOR[offer.status]}>{OFFER_STATUS[offer.status]}</Tag>
                        <div className="mt-1 text-gray-500">
                          {offer.salary !== null ? `月薪 ${offer.salary} 元 · ` : ""}
                          {offer.expectedOnboardAt ? `预计入职 ${offer.expectedOnboardAt.slice(0, 10)} · ` : ""}
                          审批单号 {offer.approvalNo ?? "-"}
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="mt-4 rounded border border-gray-200 p-3">
                  <div className="mb-2 text-sm font-medium text-gray-600">新增 Offer</div>
                  <Form form={offerForm} layout="vertical">
                    <Form.Item label="Offer 岗位" field="title" rules={[{ required: true, message: "请输入岗位" }]}>
                      <Input placeholder="如 前端工程师" allowClear />
                    </Form.Item>
                    <Form.Item label="月薪（元）" field="salary">
                      <InputNumber min={0} style={{ width: "100%" }} placeholder="可选" />
                    </Form.Item>
                    <Form.Item label="预计入职日" field="expectedOnboardAt">
                      <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} placeholder="可选" allowClear />
                    </Form.Item>
                    <Form.Item label="飞书审批单号" field="approvalNo">
                      <Input placeholder="可选" allowClear />
                    </Form.Item>
                    <Button type="primary" size="small" onClick={addOffer}>
                      添加 Offer
                    </Button>
                  </Form>
                </div>
                {detail.status === "offer" ? (
                  <div className="mt-4 rounded border border-gray-200 p-3">
                    <div className="mb-2 text-sm font-medium text-gray-600">办理入职</div>
                    <Form form={onboardForm} layout="vertical">
                      <Form.Item
                        label="绑定系统用户"
                        field="userId"
                        rules={[{ required: true, message: "请选择用户" }]}
                      >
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
                      <Form.Item
                        label="入职生效日"
                        field="effectiveAt"
                        rules={[{ required: true, message: "请选择日期" }]}
                      >
                        <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} placeholder="选择入职日" />
                      </Form.Item>
                      <Form.Item label="审批单号" field="approvalNo">
                        <Input placeholder="可选" allowClear />
                      </Form.Item>
                      <Popconfirm className="w-64" title="确认办理入职并写入职异动？" onOk={onboard}>
                        <Button type="primary" size="small">
                          确认入职
                        </Button>
                      </Popconfirm>
                    </Form>
                  </div>
                ) : null}
              </Tabs.TabPane>
            </Tabs>
          )
        ) : drawerMode === "create" || drawerMode === "edit" ? (
          <Form form={form} layout="vertical">
            <Form.Item label="姓名" field="name" rules={[{ required: true, message: "请输入姓名" }]}>
              <Input placeholder="请输入姓名" allowClear />
            </Form.Item>
            <Form.Item label="手机号" field="mobile" rules={[{ required: true, message: "请输入手机号" }]}>
              <Input placeholder="请输入手机号（唯一）" allowClear />
            </Form.Item>
            <Form.Item label="邮箱" field="email">
              <Input placeholder="可选" allowClear />
            </Form.Item>
            <Form.Item label="应聘岗位" field="requirementId">
              <Select
                allowClear
                placeholder="选择招聘需求"
                style={{ width: "100%" }}
                options={requirementOptions.map((option) => ({ label: option.title, value: option.id }))}
              />
            </Form.Item>
            <Form.Item label="渠道" field="source">
              <Select allowClear placeholder="选择渠道" style={{ width: "100%" }}>
                {CANDIDATE_SOURCE_KEYS.map((key) => (
                  <Select.Option key={key} value={key}>
                    {CANDIDATE_SOURCES[key]}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>
            <div className="grid grid-cols-2 gap-3">
              <Form.Item label="当前公司" field="currentCompany">
                <Input placeholder="可选" allowClear />
              </Form.Item>
              <Form.Item label="当前职位" field="currentTitle">
                <Input placeholder="可选" allowClear />
              </Form.Item>
            </div>
            <Form.Item label="期望月薪（元）" field="expectedSalary">
              <InputNumber min={0} style={{ width: "100%" }} placeholder="可选" />
            </Form.Item>
            <Form.Item label="备注" field="remark">
              <Input.TextArea placeholder="可选" autoSize={{ minRows: 2, maxRows: 4 }} />
            </Form.Item>
          </Form>
        ) : null}
      </Drawer>
    </div>
  );
}
