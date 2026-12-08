import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Toast, NavBar, Tag } from "@arco-design/mobile-react";
import { IconNotice, IconSuccessCircle, IconHeart } from "@arco-design/mobile-react/esm/icon";
import { get, post } from "../api/client";
import { PersonName } from "../components/PersonName";

interface MeData {
  name: string;
  avatarUrl: string | null;
}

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
  id: string;
  title: string;
  content: string;
  type: string;
  createdAt: string;
  read: boolean;
}

interface FeedItem {
  id: string;
  senderName: string;
  senderAvatar: string | null;
  receiverName: string;
  receiverAvatar: string | null;
  badgeName: string | null;
  badgeIcon: string | null;
  message: string;
  likeCount: number;
  likedByMe: boolean;
  createdAt: string;
}

export function HomePage() {
  const navigate = useNavigate();
  const [me, setMe] = useState<MeData | null>(null);
  const [pending, setPending] = useState<PendingItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [feed, setFeed] = useState<FeedItem[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const meRes = await get<MeData>("/auth/me");
        setMe(meRes);
      } catch {
        // silent
      }
      try {
        const pRes = await get<{ list: PendingItem[] }>("/recognition", { status: "pending", pageSize: "50" });
        setPending(pRes.list);
      } catch {
        // silent
      }
      try {
        const nRes = await get<{ list: NotificationItem[] }>("/notifications", { pageSize: "50" });
        setNotifications(nRes.list);
      } catch {
        // silent
      }
      try {
        const fRes = await get<{ list: FeedItem[] }>("/recognition/feed", { pageSize: "20" });
        setFeed(fRes.list);
      } catch {
        // silent
      }
    })();
  }, []);

  const allMessages = [
    ...pending.map((p) => ({
      id: p.id,
      type: "approval" as const,
      title: (
        <span className="inline-flex flex-wrap items-center gap-1">
          <PersonName name={p.senderName} avatarUrl={p.senderAvatar} size={18} />
          <span>认可了</span>
          <PersonName name={p.receiverName} avatarUrl={p.receiverAvatar} size={18} />
        </span>
      ),
      time: p.createdAt,
    })),
    ...notifications.map((n) => ({ id: n.id, type: "system" as const, title: n.title, time: n.createdAt })),
  ];

  const handleLike = async (id: string) => {
    try {
      await post(`/recognition/${id}/like`);
      setFeed((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                likeCount: item.likedByMe ? item.likeCount - 1 : item.likeCount + 1,
                likedByMe: !item.likedByMe,
              }
            : item
        )
      );
    } catch {
      Toast.info("操作失败");
    }
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-gray-100">
      <NavBar title="owl" />
      <div className="flex flex-1 flex-col px-4 pt-4 min-h-0 overflow-hidden">
        <div className="mb-4 rounded-xl bg-white p-4 shadow-sm flex-shrink-0">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-full bg-blue-100 flex items-center justify-center overflow-hidden flex-shrink-0">
              {me?.avatarUrl ? (
                <img src={me.avatarUrl} className="h-full w-full object-cover" />
              ) : (
                <span className="text-xl text-blue-500">{me?.name?.charAt(0) || "?"}</span>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-gray-800 truncate">{me?.name || "加载中"}</h2>
              <p className="text-xs text-gray-400">欢迎使用 OWL</p>
            </div>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-3 min-h-0 overflow-hidden">
          {/* 每条固定 h-15（60px），列表 p-2 + gap-2 让每条四边各有 8px 边距：
              5 条内容 = 5×60 + 4×8 = 332，加列表上下 padding 16 = 348，
              再加头部 32 与卡片内边距 32 = 412，正好默认展示 5 条，更多消息在列表内滚动 */}
          <div className="flex flex-col rounded-xl bg-white p-4 shadow-sm h-[412px] min-h-0 shrink-0">
            <div className="mb-3 flex items-center justify-between flex-shrink-0">
              <h3 className="text-sm font-medium text-gray-700">消息通知</h3>
              <button className="flex items-center gap-0.5 text-xs text-blue-500" onClick={() => navigate("/message")}>
                更多 &gt;
              </button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2">
              {allMessages.length > 0 ? (
                allMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="flex h-15 shrink-0 items-center gap-3 overflow-hidden rounded-lg border border-gray-200 px-2.5"
                  >
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full flex-shrink-0 ${msg.type === "approval" ? "bg-orange-100" : "bg-blue-100"}`}
                    >
                      {msg.type === "approval" ? (
                        <IconNotice className="text-orange-500" />
                      ) : (
                        <IconSuccessCircle className="text-blue-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-gray-700">{msg.title}</p>
                      <p className="text-xs text-gray-400">{msg.time?.slice(0, 10)}</p>
                    </div>
                    <Tag color={msg.type === "approval" ? "orange" : "blue"} size="small">
                      {msg.type === "approval" ? "审批" : "系统"}
                    </Tag>
                  </div>
                ))
              ) : (
                <div className="py-4 text-center text-xs text-gray-400">暂无消息</div>
              )}
            </div>
          </div>

          <div className="flex flex-1 flex-col rounded-xl bg-white p-4 shadow-sm min-h-0">
            <div className="mb-3 flex items-center justify-between flex-shrink-0">
              <h3 className="text-sm font-medium text-gray-700">认可动态</h3>
              <button className="flex items-center gap-0.5 text-xs text-blue-500" onClick={() => navigate("/feed")}>
                更多 &gt;
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {feed.length > 0 ? (
                feed.map((item) => (
                  <div key={item.id} className="mb-2.5 rounded-lg border border-gray-200 p-3 last:mb-0">
                    <div className="flex gap-3">
                      {/* 左侧与徽章等宽：外层与行等高、宽为高的一半（aspect-[1/2]）；
                          徽章为半高正方形垂直居中，图片 absolute 避免固有宽度撑大占位 */}
                      <div className="relative aspect-[1/2] shrink-0 self-stretch">
                        {item.badgeIcon ? (
                          <img
                            src={item.badgeIcon}
                            className="absolute left-0 top-1/2 aspect-square w-full -translate-y-1/2 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="absolute left-0 top-1/2 flex aspect-square w-full -translate-y-1/2 items-center justify-center rounded-lg bg-blue-100">
                            <IconNotice className="text-blue-500" />
                          </div>
                        )}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <p className="text-xs text-gray-500 line-clamp-2">{item.message}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <PersonName name={item.senderName} avatarUrl={item.senderAvatar} size={18} />
                          <span className="text-xs text-gray-400">认可了</span>
                          <PersonName name={item.receiverName} avatarUrl={item.receiverAvatar} size={18} />
                        </div>
                        {/* 点赞与时间贴右侧区域底部 */}
                        <div className="mt-auto flex items-center gap-3 border-t border-gray-50 pt-2">
                          <button
                            className={`flex items-center gap-1 text-xs ${item.likedByMe ? "text-red-500" : "text-gray-400"}`}
                            onClick={() => handleLike(item.id)}
                          >
                            <IconHeart /> {item.likeCount}
                          </button>
                          <span className="text-xs text-gray-400">
                            {item.createdAt?.slice(0, 16).replace("T", " ")}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-4 text-center text-xs text-gray-400">暂无认可</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
