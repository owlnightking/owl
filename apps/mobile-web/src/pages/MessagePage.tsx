import { useEffect, useState } from "react";
import { Toast, Textarea, NavBar } from "@arco-design/mobile-react";
import { IconSuccessCircle, IconNotice } from "@arco-design/mobile-react/esm/icon";
import { get, put } from "../api/client";
import { PersonName } from "../components/PersonName";
import { VditorPreview } from "../components/VditorPreview";

interface PendingItem {
  id: string;
  senderName: string;
  senderAvatar: string | null;
  receiverName: string;
  receiverAvatar: string | null;
  badgeName: string | null;
  message: string;
  createdAt: string;
}

interface NotificationItem {
  id: number;
  title: string;
  content: string;
  type: string;
  status: string;
  announcementId: number | null;
  createdAt: string;
}

interface AnnouncementDetail {
  id: number;
  title: string;
  content: string;
}

function ApprovalCard({
  item,
  onApprove,
  onReject,
}: {
  item: PendingItem;
  onApprove: (id: string) => void;
  onReject: (id: string, reason: string) => void;
}) {
  const [showReason, setShowReason] = useState(false);
  const [reason, setReason] = useState("");

  const handleReject = () => {
    onReject(item.id, reason);
    setShowReason(false);
    setReason("");
  };

  return (
    <div className="mb-3 rounded-xl bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100">
          <IconNotice />
        </div>
        <div className="flex-1">
          <p className="flex flex-wrap items-center gap-1 text-sm text-gray-800">
            <PersonName name={item.senderName} avatarUrl={item.senderAvatar} size={18} />
            <span>认可了</span>
            <PersonName name={item.receiverName} avatarUrl={item.receiverAvatar} size={18} />
          </p>
          {item.badgeName && <p className="mt-1 text-xs text-blue-500">徽章：{item.badgeName}</p>}
          <p className="mt-1 text-sm text-gray-600">{item.message}</p>
          <p className="mt-2 text-xs text-gray-400">{item.createdAt?.slice(0, 10)}</p>
        </div>
      </div>

      {showReason && (
        <div className="mt-3 border-t border-gray-100 pt-3">
          <Textarea placeholder="填写驳回原因（可选）" value={reason} onChange={(_e, val) => setReason(val)} rows={2} />
          <div className="mt-2 flex gap-2">
            <button
              className="flex-1 rounded-lg bg-gray-200 py-1.5 text-xs font-medium text-gray-600"
              onClick={() => setShowReason(false)}
            >
              取消
            </button>
            <button
              className="flex-1 rounded-lg bg-red-500 py-1.5 text-xs font-medium text-white"
              onClick={handleReject}
            >
              确认驳回
            </button>
          </div>
        </div>
      )}

      {!showReason && (
        <div className="mt-3 flex gap-2 border-t border-gray-100 pt-3">
          <button
            className="flex-1 rounded-lg bg-green-500 py-1.5 text-xs font-medium text-white active:bg-green-600"
            onClick={() => onApprove(item.id)}
          >
            通过
          </button>
          <button
            className="flex-1 rounded-lg bg-gray-200 py-1.5 text-xs font-medium text-gray-600 active:bg-gray-300"
            onClick={() => setShowReason(true)}
          >
            驳回
          </button>
        </div>
      )}
    </div>
  );
}

function NotificationCard({ item, onOpen }: { item: NotificationItem; onOpen: (item: NotificationItem) => void }) {
  const unread = item.status === "unread";
  const canOpen = item.type === "announcement" && item.announcementId != null;
  return (
    <button
      type="button"
      className={`mb-3 block w-full rounded-xl p-4 text-left shadow-sm ${unread ? "bg-blue-50" : "bg-white"}`}
      onClick={() => {
        if (canOpen) onOpen(item);
      }}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100">
          <IconSuccessCircle />
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-gray-800">{item.title}</h3>
            {unread && <span className="h-2 w-2 rounded-full bg-red-500" />}
          </div>
          <p className="mt-1 text-sm text-gray-600">{item.content}</p>
          <p className="mt-2 text-xs text-gray-400">
            {item.createdAt?.slice(0, 10)}
            {canOpen ? " · 点击查看全文" : ""}
          </p>
        </div>
      </div>
    </button>
  );
}

function AnnouncementDetailOverlay({ announcementId, onClose }: { announcementId: number; onClose: () => void }) {
  const [detail, setDetail] = useState<AnnouncementDetail | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    get<AnnouncementDetail>(`/announcements/${announcementId}`)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [announcementId]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      <NavBar
        title="公告详情"
        leftContent={
          <button type="button" className="text-sm text-blue-500" onClick={onClose}>
            返回
          </button>
        }
      />
      <div className="flex-1 overflow-auto px-4 pb-8 pt-2">
        {failed ? (
          <div className="py-10 text-center text-sm text-gray-400">加载失败</div>
        ) : detail ? (
          <>
            <h1 className="mb-3 text-lg font-semibold text-gray-800">{detail.title}</h1>
            <VditorPreview content={detail.content} />
          </>
        ) : (
          <div className="py-10 text-center text-sm text-gray-400">加载中…</div>
        )}
      </div>
    </div>
  );
}

export function MessagePage() {
  const [pending, setPending] = useState<PendingItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tab, setTab] = useState<"approval" | "notification">("approval");
  const [openAnnouncementId, setOpenAnnouncementId] = useState<number | null>(null);

  const fetchData = async () => {
    try {
      const [pRes, nRes] = await Promise.all([
        get<{ list: PendingItem[] }>("/recognition", { status: "pending", pageSize: "50" }),
        get<{ list: NotificationItem[] }>("/notifications", { pageSize: "50" }),
      ]);
      setPending(pRes.list);
      setNotifications(nRes.list);
    } catch {
      Toast.info("加载失败");
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleApprove = async (id: string) => {
    try {
      await put(`/recognition/${id}/approve`);
      Toast.success("已通过");
      fetchData();
    } catch {
      Toast.info("操作失败");
    }
  };
  const handleReject = async (id: string, reason: string) => {
    try {
      await put(`/recognition/${id}/reject`, { reason: reason || undefined });
      Toast.success("已驳回");
      fetchData();
    } catch {
      Toast.info("操作失败");
    }
  };

  const openNotification = async (item: NotificationItem) => {
    if (item.announcementId != null) {
      if (item.status === "unread") {
        try {
          await put(`/notifications/${item.id}/read`);
          setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, status: "read" } : n)));
        } catch {
          // 已读失败不阻断查看全文
        }
      }
      setOpenAnnouncementId(item.announcementId);
    }
  };

  return (
    <div className="min-h-dvh bg-gray-100">
      <NavBar title="消息" />
      <div className="px-4 pt-4 pb-6">
        <div className="mb-4 flex gap-2">
          <button
            className={`flex-1 rounded-lg py-2 text-sm font-medium ${tab === "approval" ? "bg-blue-500 text-white" : "bg-white text-gray-600"}`}
            onClick={() => setTab("approval")}
          >
            {"待审批 ("}
            {pending.length}
            {")"}
          </button>
          <button
            className={`flex-1 rounded-lg py-2 text-sm font-medium ${tab === "notification" ? "bg-blue-500 text-white" : "bg-white text-gray-600"}`}
            onClick={() => setTab("notification")}
          >
            系统通知
          </button>
        </div>

        {tab === "approval" ? (
          pending.length > 0 ? (
            pending.map((item) => (
              <ApprovalCard key={item.id} item={item} onApprove={handleApprove} onReject={handleReject} />
            ))
          ) : (
            <div className="py-8 text-center text-gray-400 text-sm">暂无待审批</div>
          )
        ) : notifications.length > 0 ? (
          notifications.map((item) => (
            <NotificationCard key={item.id} item={item} onOpen={(n) => void openNotification(n)} />
          ))
        ) : (
          <div className="py-8 text-center text-gray-400 text-sm">暂无通知</div>
        )}
      </div>

      {openAnnouncementId != null && (
        <AnnouncementDetailOverlay announcementId={openAnnouncementId} onClose={() => setOpenAnnouncementId(null)} />
      )}
    </div>
  );
}
