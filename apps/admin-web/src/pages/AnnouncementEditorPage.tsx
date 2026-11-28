/**
 * 行政公告编辑页 —— 复用文档中心 Vditor；一级标题（# 通知标题）即公告标题。
 */
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button, Notification, Space, Badge, Skeleton } from "@arco-design/web-react";
import { IconSave, IconLeft } from "@arco-design/web-react/icon";
import { VditorEditor } from "../components/VditorEditor";
import { get, post, put } from "../api/client";

interface AnnouncementDetail {
  id: number;
  title: string;
  content: string;
  status: "draft" | "published";
}

const NEW_CONTENT_TEMPLATE = "# 通知标题\n\n请在此撰写公告正文…";

export function AnnouncementEditorPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isNew = !id || id === "new";
  const [content, setContent] = useState(NEW_CONTENT_TEMPLATE);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (isNew) return;
    setLoading(true);
    get<AnnouncementDetail>(`/announcements/${id}`)
      .then((item) => {
        setContent(item.content);
        setDirty(false);
      })
      .catch(() => Notification.error({ content: "加载失败" }))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const handleChange = useCallback((val: string) => {
    setContent(val);
    setDirty(true);
  }, []);

  const extractTitle = (text: string): string => {
    for (const line of text.split("\n")) {
      const match = line.match(/^#\s+(.+)$/);
      if (match?.[1]) return match[1].trim();
    }
    const first = text
      .split("\n")
      .map((line) => line.replace(/^#+\s*/, "").trim())
      .find((line) => line.length > 0);
    return first || "行政公告";
  };

  const handleSave = async () => {
    const title = extractTitle(content);
    if (!title || title === "行政公告") {
      Notification.warning({ content: "请先用一级标题填写通知标题（# 通知标题）" });
      return;
    }
    setSaving(true);
    try {
      if (isNew) {
        const res = await post<{ id: number }>("/announcements", { title, content });
        Notification.success({ content: "草稿已创建" });
        navigate(`/talent/announcements/${res.id}/edit`, { replace: true });
      } else {
        await put(`/announcements/${id}`, { title, content });
        Notification.success({ content: "已保存" });
        setDirty(false);
      }
    } catch (error) {
      Notification.error({ content: error instanceof Error ? error.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => navigate("/talent/announcements");

  if (loading) {
    return (
      <div className="flex h-64 flex-col gap-4">
        <Skeleton text={{ rows: 3 }} />
        <Skeleton text={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-center justify-between border-b border-gray-100 pb-3">
        <Space>
          <Button icon={<IconLeft />} onClick={handleBack}>
            返回
          </Button>
          <span className="text-sm text-gray-500">
            {isNew ? "新建行政公告" : "编辑行政公告"}
            <span className="ml-2 text-xs text-gray-400">一级标题即通知标题</span>
          </span>
        </Space>
        <Space>
          <Badge status={dirty ? "error" : "success"} text={dirty ? "未保存" : "已保存"} />
          <Button type="primary" icon={<IconSave />} loading={saving} onClick={() => void handleSave()}>
            保存草稿
          </Button>
        </Space>
      </div>
      <div className="flex-1 overflow-hidden">
        <VditorEditor value={content} onChange={handleChange} placeholder="# 通知标题\n\n正文…" />
      </div>
    </div>
  );
}
