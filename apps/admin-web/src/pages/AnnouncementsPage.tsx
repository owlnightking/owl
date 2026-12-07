/**
 * 行政公告列表 —— 按 SampleListPage / MdDocsPage 样板（docs/frontend-rules.md 第五节）。
 *
 * 结构：标题区 → 筛选区（通知标题关键字 + 搜索/重置贴最后一行最右）→ 操作行
 * （左侧状态切换页面级小 tab，右侧最右是 icon「新增」）→ 列表区（Spin 点指示符 + 独立分页）。
 * 状态维度由页面级 tab 承担，筛选网格里不再重复放状态条件。
 * 新建 / 编辑 / 预览是独立整页路由（Vditor 编辑器与预览不适合放进抽屉），行操作按路由跳转。
 * 后端未提供批量删除接口，故列表不设多选与「导出 / 批量删除」。
 */
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Input,
  Notification,
  Pagination,
  Popconfirm,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Tooltip,
} from "@arco-design/web-react";
import {
  IconDelete,
  IconEdit,
  IconEye,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconSend,
  IconUndo,
} from "@arco-design/web-react/icon";
import { del, get, post } from "../api/client";
import { Can } from "../components/Can";
import { PersonName } from "../components/PersonName";

interface Announcement {
  id: number;
  title: string;
  content: string;
  excerpt: string | null;
  status: "draft" | "published";
  publishedAt: string | null;
  createdBy: number;
  createdByName: string | null;
  createdByAvatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

interface AnnouncementPage {
  list: Announcement[];
  pageNum: number;
  pageSize: number;
  total: number;
}

interface PublishResult {
  announcement: Announcement;
  inAppCount: number;
  feishuSent: number;
  feishuFailed: number;
}

const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
// 列宽合计（80 + 260 + 320 + 120 + 160 + 160 + 180）：超过容器宽度就横向滚动，配合 fixed 列实现左右两端悬浮。增删列时同步这个值
const TABLE_SCROLL_X = 1280;
/** 页面级 tab：公告状态视图，第一项固定「全部」 */
type StatusTab = "all" | "draft" | "published";
const STATUS_TAB_OPTIONS: { label: string; value: StatusTab }[] = [
  { label: "全部", value: "all" },
  { label: "草稿", value: "draft" },
  { label: "已发布", value: "published" },
];
const STATUS_TEXT: Record<Announcement["status"], string> = { draft: "草稿", published: "已发布" };
const STATUS_COLOR: Record<Announcement["status"], string> = { draft: "orange", published: "green" };

export function AnnouncementsPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<Announcement[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  // draft 是正在编辑的关键字，applied 是点过「搜索」后真正生效的关键字
  const [inputValue, setInputValue] = useState("");
  const [keyword, setKeyword] = useState("");
  // 状态由页面级 tab 承担，即点即生效（不参与「搜索」提交）
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [publishingId, setPublishingId] = useState<number | null>(null);

  const load = useCallback(async (currentPage: number, size: number, search: string, status: StatusTab) => {
    setLoading(true);
    try {
      const result = await get<AnnouncementPage>("/announcements", {
        page: currentPage,
        pageSize: size,
        q: search || undefined,
        status: status === "all" ? undefined : status,
      });
      setData(result.list);
      setTotal(result.total);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(page, pageSize, keyword, statusTab);
  }, [page, pageSize, keyword, statusTab, load]);

  const handleSearch = () => {
    setKeyword(inputValue);
    setPage(1);
  };

  const handleReset = () => {
    setInputValue("");
    setKeyword("");
    setStatusTab("all");
    setPage(1);
  };

  // 状态 tab 像标签页一样即点即生效，不需要再点「搜索」
  const handleStatusChange = (key: string) => {
    const next = STATUS_TAB_OPTIONS.find((option) => option.value === key)?.value ?? "all";
    setStatusTab(next);
    setPage(1);
  };

  const handleDelete = async (id: number) => {
    try {
      await del(`/announcements/${id}`);
      Notification.success({ title: "成功", content: "删除成功" });
      // 删掉本页最后一条时回退一页，避免停在空页
      if (data.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        void load(page, pageSize, keyword, statusTab);
      }
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "删除失败" });
    }
  };

  const handlePublish = async (id: number) => {
    setPublishingId(id);
    try {
      const result = await post<PublishResult>(`/announcements/${id}/publish`);
      Notification.success({
        title: "成功",
        content: `发布成功：站内 ${result.inAppCount} 条，飞书成功 ${result.feishuSent}、失败 ${result.feishuFailed}`,
      });
      void load(page, pageSize, keyword, statusTab);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "发布失败" });
    } finally {
      setPublishingId(null);
    }
  };

  const handleUnpublish = async (id: number) => {
    try {
      await post(`/announcements/${id}/unpublish`);
      Notification.success({ title: "成功", content: "已撤回为草稿" });
      void load(page, pageSize, keyword, statusTab);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "撤回失败" });
    }
  };

  const columns = [
    // 左侧固定列必须排在列首
    { title: "ID", dataIndex: "id", width: 80, fixed: "left" as const },
    {
      title: "通知标题",
      dataIndex: "title",
      width: 260,
      render: (text: string) => (
        <Tooltip content={text}>
          <span className="block max-w-[240px] truncate">{text}</span>
        </Tooltip>
      ),
    },
    {
      title: "摘要",
      dataIndex: "excerpt",
      width: 320,
      render: (text: string | null) => (
        <Tooltip content={text ?? "-"}>
          <span className="block max-w-[300px] truncate text-gray-500">{text ?? "-"}</span>
        </Tooltip>
      ),
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 120,
      render: (value: Announcement["status"]) => <Tag color={STATUS_COLOR[value]}>{STATUS_TEXT[value]}</Tag>,
    },
    {
      title: "创建人",
      dataIndex: "createdByName",
      width: 160,
      render: (_: unknown, record: Announcement) => (
        <PersonName name={record.createdByName} avatarUrl={record.createdByAvatarUrl} size={20} />
      ),
    },
    {
      title: "更新时间",
      dataIndex: "updatedAt",
      width: 160,
      render: (value: string) => value.slice(0, 16).replace("T", " "),
    },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 180,
      render: (_: unknown, record: Announcement) => (
        <Space>
          <Tooltip content="预览">
            <Button
              type="text"
              icon={<IconEye />}
              onClick={() => navigate(`/talent/announcements/${record.id}/preview`)}
            />
          </Tooltip>
          <Can permission="talent:announcement:update">
            <Tooltip content="编辑">
              <Button
                type="text"
                icon={<IconEdit />}
                onClick={() => navigate(`/talent/announcements/${record.id}/edit`)}
              />
            </Tooltip>
          </Can>
          {record.status === "draft" ? (
            <Can permission="talent:announcement:publish">
              <Tooltip content="发布">
                <Popconfirm
                  className="w-56"
                  title="确认发布该公告（站内 + 飞书同步通知）？"
                  onOk={() => handlePublish(record.id)}
                >
                  <Button type="text" icon={<IconSend />} loading={publishingId === record.id} />
                </Popconfirm>
              </Tooltip>
            </Can>
          ) : (
            <Can permission="talent:announcement:update">
              <Tooltip content="撤回">
                <Button type="text" icon={<IconUndo />} onClick={() => void handleUnpublish(record.id)} />
              </Tooltip>
            </Can>
          )}
          <Can permission="talent:announcement:delete">
            <Tooltip content="删除">
              <Popconfirm className="w-56" title="确认删除该公告？" onOk={() => handleDelete(record.id)}>
                <Button type="text" status="danger" icon={<IconDelete />} />
              </Popconfirm>
            </Tooltip>
          </Can>
        </Space>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* 1. 页面标题区 */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">行政公告</h1>
      </div>

      {/* 2. 筛选区：条件网格，搜索 / 重置 贴在最后一个条件那一行的最右。无卡片容器 */}
      <div className="grid grid-cols-4 gap-3">
        <Input
          placeholder="通知标题"
          style={{ width: "100%" }}
          value={inputValue}
          onChange={setInputValue}
          onPressEnter={handleSearch}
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

      {/* 3. 操作行：左侧状态切换（页面级小 tab，点一下立即生效），右侧靠最右是「新增」。
          不给「刷新」按钮：重新取数由搜索 / 重置 / 翻页 / 增删改保存后的自动刷新承担。 */}
      <div className="flex items-center gap-2">
        <Tabs
          type="capsule"
          size="small"
          className="w-fit shrink-0"
          activeTab={statusTab}
          onChange={handleStatusChange}
        >
          {STATUS_TAB_OPTIONS.map((option) => (
            <Tabs.TabPane key={option.value} title={option.label} />
          ))}
        </Tabs>
        <div className="ml-auto flex items-center gap-2">
          <Can permission="talent:announcement:create">
            <Tooltip content="新增">
              <Button icon={<IconPlus />} onClick={() => navigate("/talent/announcements/new")} />
            </Tooltip>
          </Can>
        </div>
      </div>

      {/* 4. 列表区：无卡片容器 */}
      <div>
        {/* Spin 必须带 block：Arco 的 .arco-spin 是 display:inline-block，会按内容宽度收缩，
            宽表格会被撑出页面、内部横向滚动失效 */}
        <Spin loading={loading} dot block>
          <Table
            rowKey="id"
            columns={columns}
            data={data}
            pagination={false}
            scroll={{ x: TABLE_SCROLL_X }}
            noDataElement={<div className="py-8 text-center text-gray-400">暂无公告</div>}
          />
        </Spin>
        <div className="mt-4 flex justify-end">
          {/* 分页：展示总数、可切页、可切换每页条数（切换后回到第 1 页） */}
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
    </div>
  );
}
