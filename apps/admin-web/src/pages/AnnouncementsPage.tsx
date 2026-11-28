/**
 * 行政公告列表 —— 按 SampleListPage / MdDocsPage 样板（docs/frontend-rules.md 第五节）。
 * 结构：筛选 → 操作行 → 表格；新建/编辑/预览为独立整页（Vditor 不适合抽屉）。
 */
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Input,
  Notification,
  Pagination,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tag,
} from "@arco-design/web-react";
import { IconDelete, IconEdit, IconEye, IconPlus, IconRefresh, IconSearch } from "@arco-design/web-react/icon";
import { del, get, post } from "../api/client";
import { Can } from "../components/Can";

interface Announcement {
  id: number;
  title: string;
  content: string;
  excerpt: string | null;
  status: "draft" | "published";
  publishedAt: string | null;
  createdBy: number;
  createdByName: string | null;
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
// 列宽合计（80 + 260 + 320 + 120 + 160 + 160 + 200）：超宽横向滚动，配合 fixed 列
const TABLE_SCROLL_X = 1300;

export function AnnouncementsPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<Announcement[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [inputValue, setInputValue] = useState("");
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "draft" | "published">("");
  const [publishingId, setPublishingId] = useState<number | null>(null);

  const load = useCallback(async (currentPage: number, size: number, search: string, status: string) => {
    setLoading(true);
    try {
      const result = await get<AnnouncementPage>("/announcements", {
        page: currentPage,
        pageSize: size,
        q: search || undefined,
        status: status || undefined,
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
    void load(page, pageSize, keyword, statusFilter);
  }, [page, pageSize, keyword, statusFilter, load]);

  const reload = useCallback(() => {
    void load(page, pageSize, keyword, statusFilter);
  }, [load, page, pageSize, keyword, statusFilter]);

  const handleSearch = () => {
    setKeyword(inputValue);
    setPage(1);
  };

  const handleReset = () => {
    setInputValue("");
    setKeyword("");
    setStatusFilter("");
    setPage(1);
  };

  const handleDelete = async (id: number) => {
    try {
      await del(`/announcements/${id}`);
      Notification.success({ title: "成功", content: "已删除" });
      reload();
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "删除失败" });
    }
  };

  const handlePublish = async (id: number) => {
    setPublishingId(id);
    try {
      const result = await post<PublishResult>(`/announcements/${id}/publish`);
      Notification.success({
        title: "发布成功",
        content: `站内 ${result.inAppCount} 条，飞书成功 ${result.feishuSent}、失败 ${result.feishuFailed}`,
      });
      reload();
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
      reload();
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "撤回失败" });
    }
  };

  const columns = [
    {
      title: "ID",
      dataIndex: "id",
      width: 80,
      fixed: "left" as const,
    },
    {
      title: "通知标题",
      dataIndex: "title",
      width: 260,
      render: (_: unknown, record: Announcement) => <span className="line-clamp-2">{record.title}</span>,
    },
    {
      title: "摘要",
      dataIndex: "excerpt",
      width: 320,
      render: (_: unknown, record: Announcement) => (
        <span className="line-clamp-2 text-gray-500">{record.excerpt ?? "—"}</span>
      ),
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 120,
      render: (_: unknown, record: Announcement) =>
        record.status === "published" ? (
          <Tag color="green" size="small">
            已发布
          </Tag>
        ) : (
          <Tag color="orange" size="small">
            草稿
          </Tag>
        ),
    },
    {
      title: "创建人",
      dataIndex: "createdByName",
      width: 160,
      render: (_: unknown, record: Announcement) => record.createdByName ?? "—",
    },
    {
      title: "更新时间",
      dataIndex: "updatedAt",
      width: 160,
      render: (_: unknown, record: Announcement) => record.updatedAt.slice(0, 16).replace("T", " "),
    },
    {
      title: "操作",
      width: 200,
      fixed: "right" as const,
      render: (_: unknown, record: Announcement) => (
        <Space>
          <Button
            type="text"
            size="small"
            icon={<IconEye />}
            onClick={() => navigate(`/talent/announcements/${record.id}/preview`)}
          >
            预览
          </Button>
          <Can permission="talent:announcement:update">
            <Button
              type="text"
              size="small"
              icon={<IconEdit />}
              onClick={() => navigate(`/talent/announcements/${record.id}/edit`)}
            >
              编辑
            </Button>
          </Can>
          {record.status === "draft" ? (
            <Can permission="talent:announcement:publish">
              <Button
                type="text"
                size="small"
                status="warning"
                loading={publishingId === record.id}
                onClick={() => void handlePublish(record.id)}
              >
                发布
              </Button>
            </Can>
          ) : (
            <Can permission="talent:announcement:update">
              <Button type="text" size="small" onClick={() => void handleUnpublish(record.id)}>
                撤回
              </Button>
            </Can>
          )}
          <Can permission="talent:announcement:delete">
            <Popconfirm title="确认删除该公告？" onOk={() => void handleDelete(record.id)}>
              <Button type="text" size="small" status="danger" icon={<IconDelete />}>
                删除
              </Button>
            </Popconfirm>
          </Can>
        </Space>
      ),
    },
  ];

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-gray-800">行政公告</h2>
        <Can permission="talent:announcement:create">
          <Button type="primary" icon={<IconPlus />} onClick={() => navigate("/talent/announcements/new")}>
            新建公告
          </Button>
        </Can>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="搜索通知标题"
          value={inputValue}
          onChange={setInputValue}
          onPressEnter={handleSearch}
          style={{ width: 240 }}
          prefix={<IconSearch />}
        />
        <Select
          placeholder="全部状态"
          value={statusFilter || undefined}
          onChange={(value) => {
            setStatusFilter((value as "" | "draft" | "published") ?? "");
            setPage(1);
          }}
          style={{ width: 140 }}
          allowClear
        >
          <Select.Option value="draft">草稿</Select.Option>
          <Select.Option value="published">已发布</Select.Option>
        </Select>
        <Button type="primary" onClick={handleSearch}>
          查询
        </Button>
        <Button onClick={handleReset} icon={<IconRefresh />}>
          重置
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-lg bg-white p-3">
        <Spin loading={loading} className="block">
          <Table
            rowKey="id"
            columns={columns}
            data={data}
            border={{ cell: true }}
            scroll={{ x: TABLE_SCROLL_X }}
            pagination={false}
            noDataElement={<div className="py-8 text-center text-gray-400">暂无公告</div>}
          />
        </Spin>
      </div>

      <div className="flex justify-end">
        <Pagination
          current={page}
          pageSize={pageSize}
          total={total}
          showTotal
          showJumper
          sizeOptions={PAGE_SIZE_OPTIONS}
          onChange={(p, size) => {
            setPage(p);
            if (size !== pageSize) setPageSize(size);
          }}
        />
      </div>
    </div>
  );
}
