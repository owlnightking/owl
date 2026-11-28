/**
 * 人员晋升 —— 按 apps/admin-web/src/pages/SampleListPage.tsx 的样板改造（规范见 docs/frontend-rules.md 第五节）。
 *
 * 申请只能由移动端在经验达标后发起，本页没有新增 / 编辑 / 删除接口，因此省略操作行（无「新增」与批量按钮），
 * 状态与关键字都放在筛选条件网格里。行操作只有「详情」以及按状态出现的「同意」「答辩」。
 * 结构：标题区 → 筛选区（关键字 + 状态，搜索/重置贴最后一行最右）→ 列表区（Spin 点指示符、独立分页、
 * 左端固定「申请人」、右端固定「操作」、超长文本截断 + Tooltip）→ 右侧抽屉二态（详情只读 / 答辩表单）。
 */
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Descriptions,
  Drawer,
  Form,
  Input,
  Notification,
  Pagination,
  Popconfirm,
  Radio,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
} from "@arco-design/web-react";
import { IconCheck, IconEye, IconMessage, IconRefresh, IconSearch } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import { PROMOTION_STATUS_LABELS, type PromotionStatus } from "@owl/shared";
import { get, put } from "../api/client";
import { Can } from "../components/Can";
import { PersonName } from "../components/PersonName";
import { PersonSelect } from "../components/PersonSelect";

interface PromotionItem {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string | null;
  employeeNo: string | null;
  fromGrade: string;
  toGrade: string;
  track: string;
  status: PromotionStatus;
  defenseMaterialUrl: string | null;
  defenseTeacherId: number | null;
  defenseTeacherName: string | null;
  defenseComment: string | null;
  defendedAt: string | null;
  approverId: number | null;
  approvedAt: string | null;
  createdAt: string;
}

interface PromotionPageData {
  list: PromotionItem[];
  pageNum: number;
  pageSize: number;
  total: number;
}

/** 状态筛选下拉的取值；"all" 表示不带该条件 */
type StatusFilter = PromotionStatus | "all";

interface PromotionFilters {
  keyword: string;
  status: StatusFilter;
}

interface DefenseFormValues {
  defenseMaterialUrl: string;
  defenseComment: string;
}

type DrawerMode = "detail" | "defense";

const STATUS_ALL: StatusFilter = "all";
const EMPTY_FILTERS: PromotionFilters = { keyword: "", status: STATUS_ALL };
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const DRAWER_WIDTH = 480;
// 列宽合计（申请人 fixed left + 操作 fixed right）：超过容器宽度就横向滚动，两端列始终可见。增删列时同步这个值
const TABLE_SCROLL_X = 1110;
const DEFENSE_SUCCESS = "succeeded";

const STATUS_OPTIONS: { label: string; value: StatusFilter }[] = [
  { label: "全部状态", value: STATUS_ALL },
  { label: PROMOTION_STATUS_LABELS.applied, value: "applied" },
  { label: PROMOTION_STATUS_LABELS.defending, value: "defending" },
  { label: PROMOTION_STATUS_LABELS.succeeded, value: "succeeded" },
  { label: PROMOTION_STATUS_LABELS.failed, value: "failed" },
];

const STATUS_COLOR: Record<PromotionStatus, string> = {
  applied: "orange",
  defending: "arcoblue",
  succeeded: "green",
  failed: "red",
};

const TRACK_TEXT: Record<string, string> = { G: "G 专业线", M: "M 管理线" };

const DRAWER_TITLE: Record<DrawerMode, string> = { detail: "晋升申请详情", defense: "填写答辩结果" };

export function PromotionsPage() {
  const [data, setData] = useState<PromotionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  // draft 是正在编辑的条件，applied 是点过「搜索」后真正生效的条件
  const [draft, setDraft] = useState<PromotionFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<PromotionFilters>(EMPTY_FILTERS);
  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [drawerRecord, setDrawerRecord] = useState<PromotionItem | null>(null);
  const [teacherIds, setTeacherIds] = useState<number[]>([]);
  const [result, setResult] = useState<string>(DEFENSE_SUCCESS);
  const [form] = Form.useForm<DefenseFormValues>();

  const load = useCallback(async (currentPage: number, size: number, filters: PromotionFilters) => {
    setLoading(true);
    try {
      const response = await get<PromotionPageData>("/talent/promotions", {
        page: currentPage,
        pageSize: size,
        keyword: filters.keyword || undefined,
        status: filters.status === STATUS_ALL ? undefined : filters.status,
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

  const patchDraft = (patch: Partial<PromotionFilters>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const handleSearch = () => {
    setApplied(draft);
    setPage(1);
  };

  const handleReset = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  };

  const openDrawer = (mode: DrawerMode, record: PromotionItem) => {
    setDrawerMode(mode);
    setDrawerRecord(record);
    form.resetFields();
    setTeacherIds(record.defenseTeacherId ? [record.defenseTeacherId] : []);
    setResult(DEFENSE_SUCCESS);
    if (mode === "defense") {
      form.setFieldsValue({
        defenseMaterialUrl: record.defenseMaterialUrl ?? "",
        defenseComment: record.defenseComment ?? "",
      });
    }
  };

  const closeDrawer = () => {
    setDrawerMode(null);
    setDrawerRecord(null);
  };

  const approve = async (record: PromotionItem) => {
    try {
      await put<void>(`/talent/promotions/${record.id}/approve`);
      Notification.success({ title: "成功", content: "已同意，状态流转为答辩中" });
      void load(page, pageSize, applied);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "操作失败" });
    }
  };

  const submitDefense = async () => {
    if (!drawerRecord) return;
    const values = await form.validate();
    if (teacherIds.length === 0) {
      Notification.warning({ title: "提示", content: "请选择答辩老师" });
      return;
    }
    try {
      await put<void>(`/talent/promotions/${drawerRecord.id}/defense`, {
        result,
        defenseMaterialUrl: values.defenseMaterialUrl,
        defenseTeacherId: teacherIds[0],
        defenseComment: values.defenseComment,
      });
      Notification.success({ title: "成功", content: "答辩结果已提交" });
      closeDrawer();
      void load(page, pageSize, applied);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "提交失败" });
    }
  };

  const columns: ColumnProps<PromotionItem>[] = [
    // 左侧固定列必须排在列首（表格库的通用约束）
    {
      title: "申请人",
      dataIndex: "userName",
      fixed: "left" as const,
      width: 180,
      render: (_: unknown, record: PromotionItem) => (
        <PersonName name={record.userName} avatarUrl={record.userAvatar} />
      ),
    },
    {
      title: "工号",
      dataIndex: "employeeNo",
      width: 110,
      render: (value: string | null) => value ?? "-",
    },
    { title: "当前职级", dataIndex: "fromGrade", width: 100 },
    {
      title: "目标职级",
      dataIndex: "toGrade",
      width: 100,
      render: (value: string) => <Tag color="arcoblue">{value}</Tag>,
    },
    {
      title: "线路",
      dataIndex: "track",
      width: 110,
      render: (value: string) => TRACK_TEXT[value] ?? value,
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 110,
      render: (value: PromotionStatus) => <Tag color={STATUS_COLOR[value]}>{PROMOTION_STATUS_LABELS[value]}</Tag>,
    },
    {
      title: "答辩老师",
      dataIndex: "defenseTeacherName",
      width: 120,
      render: (value: string | null) => value ?? "-",
    },
    {
      title: "申请时间",
      dataIndex: "createdAt",
      width: 170,
      render: (value: string) => new Date(value).toLocaleString(),
    },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 150,
      render: (_: unknown, record: PromotionItem) => (
        <Space>
          <Tooltip content="详情">
            <Button type="text" icon={<IconEye />} onClick={() => openDrawer("detail", record)} />
          </Tooltip>
          <Can permission="talent:promotion:approve">
            {record.status === "applied" && (
              <Tooltip content="同意">
                <Popconfirm
                  className="w-64"
                  title={`同意 ${record.userName} 的晋升申请？同意后进入答辩中。`}
                  onOk={() => approve(record)}
                >
                  <Button type="text" status="success" icon={<IconCheck />} />
                </Popconfirm>
              </Tooltip>
            )}
            {record.status === "defending" && (
              <Tooltip content="答辩">
                <Button type="text" icon={<IconMessage />} onClick={() => openDrawer("defense", record)} />
              </Tooltip>
            )}
          </Can>
        </Space>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* 1. 页面标题区 */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">人员晋升</h1>
      </div>

      {/* 2. 筛选区：条件网格 + 搜索/重置贴最后一行最右 */}
      <div className="grid grid-cols-4 gap-3">
        <Input
          placeholder="申请人姓名"
          style={{ width: "100%" }}
          value={draft.keyword}
          onChange={(value) => patchDraft({ keyword: value })}
          onPressEnter={handleSearch}
        />
        <Select
          placeholder="状态"
          style={{ width: "100%" }}
          value={draft.status}
          onChange={(value) => patchDraft({ status: value as StatusFilter })}
          options={STATUS_OPTIONS}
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

      {/* 3. 列表区：Spin 点指示符 + 独立分页（申请只能由移动端发起，本页没有新增与批量操作） */}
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

      {/* 4. 右侧抽屉：详情只读 / 答辩表单 */}
      <Drawer
        visible={drawerMode !== null}
        placement="right"
        width={DRAWER_WIDTH}
        title={drawerMode ? DRAWER_TITLE[drawerMode] : ""}
        unmountOnExit
        footer={drawerMode === "detail" ? null : undefined}
        onOk={submitDefense}
        onCancel={closeDrawer}
      >
        {drawerMode === "detail" ? (
          drawerRecord ? (
            <Descriptions
              column={1}
              data={[
                { label: "申请人", value: drawerRecord.userName },
                { label: "工号", value: drawerRecord.employeeNo ?? "-" },
                {
                  label: "申请线路",
                  value: TRACK_TEXT[drawerRecord.track] ?? drawerRecord.track,
                },
                {
                  label: "职级变化",
                  value: `${drawerRecord.fromGrade} → ${drawerRecord.toGrade}`,
                },
                {
                  label: "状态",
                  value: (
                    <Tag color={STATUS_COLOR[drawerRecord.status]}>{PROMOTION_STATUS_LABELS[drawerRecord.status]}</Tag>
                  ),
                },
                { label: "申请时间", value: new Date(drawerRecord.createdAt).toLocaleString() },
                {
                  label: "同意时间",
                  value: drawerRecord.approvedAt ? new Date(drawerRecord.approvedAt).toLocaleString() : "-",
                },
                {
                  label: "答辩时间",
                  value: drawerRecord.defendedAt ? new Date(drawerRecord.defendedAt).toLocaleString() : "-",
                },
                { label: "答辩老师", value: drawerRecord.defenseTeacherName ?? "-" },
                {
                  label: "答辩材料",
                  value: drawerRecord.defenseMaterialUrl ? (
                    <a href={drawerRecord.defenseMaterialUrl} target="_blank" rel="noreferrer">
                      打开飞书文档
                    </a>
                  ) : (
                    "-"
                  ),
                },
                { label: "答辩评语", value: drawerRecord.defenseComment ?? "-" },
              ]}
            />
          ) : null
        ) : (
          <Form form={form} layout="vertical">
            <Form.Item label="答辩结论" field="result" initialValue={DEFENSE_SUCCESS}>
              <Radio.Group value={result} onChange={setResult}>
                <Radio value="succeeded">晋升成功</Radio>
                <Radio value="failed">晋升失败</Radio>
              </Radio.Group>
            </Form.Item>
            <Form.Item
              label="答辩材料（飞书链接）"
              field="defenseMaterialUrl"
              rules={[
                { required: true, message: "请输入答辩材料飞书链接" },
                { match: /^https?:\/\/.+/, message: "请输入有效的链接" },
              ]}
            >
              <Input placeholder="https://xxx.feishu.cn/docx/..." />
            </Form.Item>
            <Form.Item label="答辩老师" required>
              <PersonSelect
                multiple={false}
                value={teacherIds}
                onChange={setTeacherIds}
                presetLabels={
                  drawerRecord?.defenseTeacherId && drawerRecord.defenseTeacherName
                    ? [
                        {
                          id: drawerRecord.defenseTeacherId,
                          name: drawerRecord.defenseTeacherName,
                        },
                      ]
                    : undefined
                }
              />
            </Form.Item>
            <Form.Item
              label="答辩评语"
              field="defenseComment"
              rules={[
                { required: true, message: "请填写答辩评语" },
                { maxLength: 2000, message: "评语不超过 2000 个字符" },
              ]}
            >
              <Input.TextArea placeholder="请填写答辩评语" autoSize={{ minRows: 4, maxRows: 8 }} />
            </Form.Item>
          </Form>
        )}
      </Drawer>
    </div>
  );
}
