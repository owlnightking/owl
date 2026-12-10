import { useState, useEffect, useCallback } from "react";
import { Form, Input, Modal, Notification, Select } from "@arco-design/web-react";
import {
  IconSettings,
  IconDesktop,
  IconClockCircle,
  IconApps,
  IconHeart,
  IconHome,
  IconNotification,
  IconPlus,
} from "@arco-design/web-react/icon";
import { useNavigate } from "react-router-dom";
import { ProfileCard } from "../components/ProfileCard";
import { APP_ROUTES, hasAppAccess } from "@owl/permission";
import { useAuthStore } from "../store/auth";
import { get, post } from "../api/client";

function SkeletonBlock({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-gray-200 ${className ?? ""}`} />;
}

function HomePageSkeleton() {
  return (
    <div className="flex h-full gap-4 bg-gray-50 p-4">
      <div className="flex min-w-0 flex-[2] flex-col gap-3">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-white px-4 pb-3 pt-4">
          <SkeletonBlock className="mb-2 h-4 w-20" />
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-start gap-3 rounded-lg border border-gray-100 p-3">
                <SkeletonBlock className="h-8 w-8 rounded" />
                <div className="flex-1 space-y-2">
                  <SkeletonBlock className="h-4 w-32" />
                  <SkeletonBlock className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-white px-4 pb-4 pt-4">
          <SkeletonBlock className="mb-3 h-4 w-20" />
          <div className="grid grid-cols-5 gap-x-3 gap-y-14">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
              <div
                key={i}
                className="flex h-[90px] w-[90px] flex-col items-center justify-center gap-2 rounded-xl border border-gray-100"
              >
                <SkeletonBlock className="h-7 w-7 rounded" />
                <SkeletonBlock className="h-3 w-12" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex min-w-0 flex-[1] min-h-0 flex-col overflow-hidden rounded-lg bg-white px-4 pb-3 pt-4">
        <SkeletonBlock className="mb-2 h-4 w-20" />
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl bg-gray-50 p-4">
              <div className="flex gap-3">
                <SkeletonBlock className="h-14 w-14 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <SkeletonBlock className="h-4 w-24" />
                  <SkeletonBlock className="h-3 w-full" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const APP_ICONS: Record<string, React.ReactNode> = {
  home: <IconHome className="text-[28px]" />,
  admin: <IconSettings className="text-[28px]" />,
  mid: <IconApps className="text-[28px]" />,
  owl: <IconDesktop className="text-[28px]" />,
  cron: <IconClockCircle className="text-[28px]" />,
};

const APP_COLORS: Record<string, { bg: string; icon: string }> = {
  home: { bg: "bg-teal-50", icon: "text-teal-500" },
  admin: { bg: "bg-blue-50", icon: "text-blue-500" },
  mid: { bg: "bg-orange-50", icon: "text-orange-500" },
  owl: { bg: "bg-green-50", icon: "text-green-500" },
  cron: { bg: "bg-purple-50", icon: "text-purple-500" },
};

interface NoticeItem {
  id: number;
  title: string;
  excerpt: string | null;
  content: string;
  publishedAt: string | null;
  createdAt: string;
}

interface AnnouncementPage {
  list: NoticeItem[];
  pageNum: number;
  pageSize: number;
  total: number;
}

interface RecognitionItem {
  id: number;
  senderId: number;
  senderName?: string;
  senderAvatar?: string | null;
  receiverId: number;
  receiverName?: string;
  receiverAvatar?: string | null;
  badgeId: number | null;
  badgeName?: string;
  badgeIcon?: string | null;
  message: string;
  likeCount: number;
  likedByMe?: boolean;
  createdAt: string;
}

interface RecognitionFeedPage {
  list: RecognitionItem[];
  pageNum: number;
  pageSize: number;
  total: number;
}

interface UserOption {
  id: number;
  name: string;
  nickname?: string | null;
  avatarUrl?: string | null;
}

interface BadgeOption {
  id: number;
  name: string;
  icon?: string | null;
}

function NoticeCard({ item, onClick }: { item: NoticeItem; onClick?: (item: NoticeItem) => void }) {
  return (
    <button
      type="button"
      className="flex w-full items-start gap-3 rounded-lg border border-gray-100 p-3 text-left transition-colors hover:bg-gray-50"
      onClick={() => onClick?.(item)}
    >
      <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded bg-blue-50 text-blue-500">
        <IconNotification />
      </span>
      <div className="min-w-0 flex-1">
        <h4 className="text-sm font-medium text-gray-800">{item.title}</h4>
        <p className="mt-1 line-clamp-2 text-xs text-gray-500">{item.excerpt ?? item.content}</p>
      </div>
      <span className="flex-shrink-0 text-xs text-gray-400">{(item.publishedAt ?? item.createdAt).slice(0, 10)}</span>
    </button>
  );
}

function RecognitionCard({ item, onLike }: { item: RecognitionItem; onLike: (id: number) => void }) {
  const [imgError, setImgError] = useState(false);
  const fallbackSrc =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Crect fill='%23e5e7eb' width='80' height='80'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%239ca3af' font-size='14'%3E徽章%3C/text%3E%3C/svg%3E";
  const badgeSrc = item.badgeIcon || fallbackSrc;
  const date = item.createdAt?.slice(0, 10);

  return (
    <div className="rounded-xl bg-gray-50 p-4">
      <div className="flex gap-3">
        <img
          src={imgError ? fallbackSrc : badgeSrc}
          alt="徽章"
          className="h-14 w-14 flex-shrink-0 rounded-lg object-cover"
          onError={() => setImgError(true)}
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-gray-600">
            <span className="font-medium text-gray-800">{item.senderName || "同事"}</span>
            <span className="mx-1 text-gray-400">认可了</span>
            <span className="font-medium text-gray-800">{item.receiverName || "同事"}</span>
          </p>
          {item.badgeName && <p className="mt-1 text-xs text-blue-500">徽章：{item.badgeName}</p>}
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-gray-600">{item.message}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-4 border-t border-gray-200 pt-3">
        <button
          type="button"
          className={`flex items-center gap-1 text-sm ${item.likedByMe ? "text-red-500" : "text-gray-500 hover:text-red-400"}`}
          onClick={() => onLike(item.id)}
        >
          <IconHeart />
          <span>{item.likeCount}</span>
        </button>
        <span className="ml-auto text-xs text-gray-400">{date}</span>
      </div>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const permissions = useAuthStore((s) => s.user?.permissions);
  const [recognitions, setRecognitions] = useState<RecognitionItem[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [selectedNotice, setSelectedNotice] = useState<NoticeItem | null>(null);
  const [noticeLoading, setNoticeLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [receiverId, setReceiverId] = useState<number | undefined>();
  const [badgeId, setBadgeId] = useState<number | undefined>();
  const [message, setMessage] = useState("");
  const [userOptions, setUserOptions] = useState<UserOption[]>([]);
  const [badgeOptions, setBadgeOptions] = useState<BadgeOption[]>([]);

  const loadFeed = useCallback(async () => {
    setFeedLoading(true);
    try {
      const res = await get<RecognitionFeedPage>("/recognition/feed", { page: 1, pageSize: 20 });
      setRecognitions(res.list);
    } catch {
      Notification.error({ title: "提示", content: "认可动态加载失败" });
    } finally {
      setFeedLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setNoticeLoading(true);
    get<AnnouncementPage>("/announcements/published", { page: 1, pageSize: 10 })
      .then((res) => {
        if (!cancelled) setNotices(res.list);
      })
      .catch(() => {
        if (!cancelled) {
          Notification.error({ title: "提示", content: "企业通知加载失败" });
        }
      })
      .finally(() => {
        if (!cancelled) setNoticeLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  if (loading) {
    return <HomePageSkeleton />;
  }

  const openCreate = async () => {
    setCreateOpen(true);
    if (userOptions.length === 0 || badgeOptions.length === 0) {
      try {
        const [users, badges] = await Promise.all([
          get<UserOption[]>("/users/options"),
          get<BadgeOption[]>("/recognition/badges/options"),
        ]);
        setUserOptions(users);
        setBadgeOptions(badges);
      } catch {
        Notification.error({ title: "提示", content: "发起认可表单加载失败" });
      }
    }
  };

  const handleLike = async (id: number) => {
    try {
      await post(`/recognition/${id}/like`);
      setRecognitions((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const liked = Boolean(item.likedByMe);
          return {
            ...item,
            likedByMe: !liked,
            likeCount: liked ? item.likeCount - 1 : item.likeCount + 1,
          };
        })
      );
    } catch {
      Notification.error({ title: "提示", content: "点赞失败" });
    }
  };

  const handleCreate = async () => {
    if (!receiverId) {
      Notification.warning({ title: "提示", content: "请选择认可对象" });
      return;
    }
    if (!message.trim()) {
      Notification.warning({ title: "提示", content: "请填写认可留言" });
      return;
    }
    setCreateSubmitting(true);
    try {
      await post("/recognition", {
        receiverId,
        badgeId: badgeId ?? undefined,
        message: message.trim(),
      });
      Notification.success({ title: "操作成功", content: "认可已发送，审批通过后将出现在动态中" });
      setCreateOpen(false);
      setReceiverId(undefined);
      setBadgeId(undefined);
      setMessage("");
      await loadFeed();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "发送失败";
      Notification.error({ title: "提示", content: msg });
    } finally {
      setCreateSubmitting(false);
    }
  };

  return (
    <div className="flex h-full gap-4 bg-gray-50 p-4">
      {/* 左侧 2/3：上下布局 5:5 */}
      <div className="flex min-w-0 flex-[2] flex-col gap-3">
        {/* 上：通知 */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-white px-4 pb-3 pt-4">
          <h2 className="mb-2 flex flex-shrink-0 items-center border-l-[3px] border-blue-500 pl-2.5 text-sm font-bold text-gray-500">
            企业通知
          </h2>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
            {noticeLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <SkeletonBlock key={i} className="h-16 w-full rounded-lg" />
                ))}
              </div>
            ) : notices.length > 0 ? (
              notices.map((item) => <NoticeCard key={item.id} item={item} onClick={setSelectedNotice} />)
            ) : (
              <div className="py-8 text-center text-sm text-gray-400">暂无企业通知</div>
            )}
          </div>
        </div>

        {/* 下：应用 —— 无权限置灰不可点，有权限正常入口 */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-white px-4 pb-4 pt-4">
          <h2 className="mb-3 flex flex-shrink-0 items-center border-l-[3px] border-blue-500 pl-2.5 text-sm font-bold text-gray-500">
            系统模块
          </h2>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="grid grid-cols-5 gap-x-3 gap-y-14">
              {APP_ROUTES.filter((app) => app.app !== "home").map((app) => {
                const allowed = hasAppAccess(permissions, app.app);
                const colors = APP_COLORS[app.app] ?? { bg: "bg-gray-50", icon: "text-gray-500" };
                return (
                  <button
                    key={app.app}
                    type="button"
                    disabled={!allowed}
                    aria-disabled={!allowed}
                    title={allowed ? undefined : "暂无该模块权限，请联系管理员分配"}
                    onClick={() => {
                      if (!allowed) return;
                      // 首页是门户根路由 `/`，不是 `/home`
                      navigate(app.app === "home" ? "/" : `/${app.app}`);
                    }}
                    className={`flex h-[90px] w-[90px] flex-col items-center justify-center gap-2 rounded-xl border border-gray-100 transition-all ${
                      allowed ? `${colors.bg} hover:shadow-md` : "cursor-not-allowed bg-gray-50 opacity-40 grayscale"
                    }`}
                  >
                    <span className={allowed ? colors.icon : "text-gray-400"}>
                      {APP_ICONS[app.app] ?? <IconApps className="text-[28px]" />}
                    </span>
                    <span className={`text-xs font-medium ${allowed ? "text-gray-700" : "text-gray-400"}`}>
                      {app.name}
                    </span>
                  </button>
                );
              })}
              {/* 五个一级模块正好铺满 grid-cols-5 一行，无需占位 */}
            </div>
          </div>
        </div>
      </div>

      {/* 右侧 1/3：上「个人信息」（与左侧企业通知同排、等高），下「认可动态」 */}
      <div className="flex min-w-0 flex-[1] min-h-0 flex-col gap-3">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-white px-4 pb-3 pt-4">
          <h2 className="mb-2 flex flex-shrink-0 items-center border-l-[3px] border-blue-500 pl-2.5 text-sm font-bold text-gray-500">
            个人信息
          </h2>
          <ProfileCard />
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-white px-4 pb-3 pt-4">
          <div className="mb-2 flex flex-shrink-0 items-center justify-between">
            <h2
              className="flex items-center text-sm font-bold text-gray-500"
              style={{ borderLeft: "3px solid #3370ff", paddingLeft: 10 }}
            >
              认可动态
            </h2>
            <button
              type="button"
              className="flex items-center gap-1 rounded-md bg-blue-500 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-600"
              onClick={() => void openCreate()}
            >
              <IconPlus />
              发起认可
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto">
            {feedLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="rounded-xl bg-gray-50 p-4">
                    <div className="flex gap-3">
                      <SkeletonBlock className="h-14 w-14 rounded-lg" />
                      <div className="flex-1 space-y-2">
                        <SkeletonBlock className="h-4 w-32" />
                        <SkeletonBlock className="h-3 w-full" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : recognitions.length > 0 ? (
              recognitions.map((item) => <RecognitionCard key={item.id} item={item} onLike={handleLike} />)
            ) : (
              <div className="py-8 text-center text-sm text-gray-400">暂无认可动态</div>
            )}
          </div>
        </div>
      </div>

      <Modal
        title="发起认可"
        visible={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => void handleCreate()}
        confirmLoading={createSubmitting}
        okText="发送认可"
        cancelText="取消"
        autoFocus={false}
        focusLock
      >
        <Form layout="vertical" className="pt-2">
          <Form.Item label="认可对象" required>
            <Select
              placeholder="搜索并选择同事"
              showSearch
              filterOption={(input, option) => {
                const label = String((option as { props?: { children?: unknown } })?.props?.children ?? "");
                return label.toLowerCase().includes(input.toLowerCase());
              }}
              value={receiverId}
              onChange={(value) => setReceiverId(value === undefined || value === null ? undefined : Number(value))}
              allowClear
            >
              {userOptions.map((user) => (
                <Select.Option key={user.id} value={user.id}>
                  {user.nickname && user.nickname !== user.name ? `${user.name}（${user.nickname}）` : user.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item label="徽章（可选）">
            <Select
              placeholder="选择徽章"
              value={badgeId}
              onChange={(value) => setBadgeId(value === undefined || value === null ? undefined : Number(value))}
              allowClear
            >
              {badgeOptions.map((badge) => (
                <Select.Option key={badge.id} value={badge.id}>
                  {badge.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item label="认可留言" required>
            <Input.TextArea
              placeholder="写下你对 ta 的认可..."
              value={message}
              onChange={(value) => setMessage(value)}
              maxLength={500}
              autoSize={{ minRows: 4, maxRows: 6 }}
              showWordLimit
            />
          </Form.Item>
        </Form>
      </Modal>

      {selectedNotice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSelectedNotice(null)}
          role="presentation"
        >
          <div
            className="max-h-[80vh] w-full max-w-lg overflow-auto rounded-xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="notice-detail-title"
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <h3 id="notice-detail-title" className="text-base font-semibold text-gray-800">
                {selectedNotice.title}
              </h3>
              <button
                type="button"
                className="text-sm text-gray-400 hover:text-gray-600"
                onClick={() => setSelectedNotice(null)}
              >
                关闭
              </button>
            </div>
            <p className="mb-2 text-xs text-gray-400">
              {(selectedNotice.publishedAt ?? selectedNotice.createdAt).slice(0, 10)}
            </p>
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700">{selectedNotice.content}</div>
          </div>
        </div>
      )}
    </div>
  );
}
