import { useState, useEffect } from "react";
import { Notification } from "@arco-design/web-react";
import {
  IconSettings,
  IconDesktop,
  IconClockCircle,
  IconApps,
  IconHeart,
  IconMessage,
  IconNotification,
} from "@arco-design/web-react/icon";
import { useNavigate } from "react-router-dom";
import { ProfileCard } from "../components/ProfileCard";
import { APP_ROUTES, hasAppAccess } from "@owl/permission";
import { useAuthStore } from "../store/auth";
import { get } from "../api/client";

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
  admin: <IconSettings className="text-[28px]" />,
  owl: <IconDesktop className="text-[28px]" />,
  cron: <IconClockCircle className="text-[28px]" />,
};

const APP_COLORS: Record<string, { bg: string; icon: string }> = {
  admin: { bg: "bg-blue-50", icon: "text-blue-500" },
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
  id: string;
  badge: string;
  title: string;
  content: string;
  likes: number;
  comments: number;
  isLiked: boolean;
  createdAt: string;
}

const MOCK_RECOGNITIONS: RecognitionItem[] = [
  {
    id: "1",
    badge: "https://via.placeholder.com/80",
    title: "优秀团队协作",
    content: "在本次项目中展现了卓越的团队协作能力，帮助新成员快速融入，主动承担困难任务。",
    likes: 12,
    comments: 3,
    isLiked: false,
    createdAt: "2024-01-15",
  },
  {
    id: "2",
    badge: "https://via.placeholder.com/80",
    title: "创新解决方案",
    content: "提出了创新的技术方案，解决了长期存在的性能问题，系统响应速度提升50%。",
    likes: 28,
    comments: 7,
    isLiked: true,
    createdAt: "2024-01-14",
  },
  {
    id: "3",
    badge: "https://via.placeholder.com/80",
    title: "客户满意度提升",
    content: "通过细致的沟通和高效的问题解决，客户满意度从85%提升到95%。",
    likes: 45,
    comments: 12,
    isLiked: false,
    createdAt: "2024-01-13",
  },
  {
    id: "4",
    badge: "https://via.placeholder.com/80",
    title: "代码质量标兵",
    content: "坚持编写高质量代码，Code Review 中多次发现潜在问题，代码覆盖率保持在90%以上。",
    likes: 19,
    comments: 5,
    isLiked: false,
    createdAt: "2024-01-12",
  },
  {
    id: "5",
    badge: "https://via.placeholder.com/80",
    title: "知识分享达人",
    content: "主动组织技术分享会，编写详细的技术文档，帮助团队成员共同成长。",
    likes: 33,
    comments: 8,
    isLiked: true,
    createdAt: "2024-01-11",
  },
  {
    id: "6",
    badge: "https://via.placeholder.com/80",
    title: "高效项目交付",
    content: "项目提前两周交付，质量超出预期，获得客户高度认可。",
    likes: 42,
    comments: 10,
    isLiked: false,
    createdAt: "2024-01-10",
  },
  {
    id: "7",
    badge: "https://via.placeholder.com/80",
    title: "流程优化专家",
    content: "优化了部门工作流程，效率提升30%，节省大量人力成本。",
    likes: 56,
    comments: 15,
    isLiked: true,
    createdAt: "2024-01-09",
  },
  {
    id: "8",
    badge: "https://via.placeholder.com/80",
    title: "新人成长之星",
    content: "入职三个月快速成长，独立完成核心模块开发，表现优秀。",
    likes: 23,
    comments: 6,
    isLiked: false,
    createdAt: "2024-01-08",
  },
  {
    id: "9",
    badge: "https://via.placeholder.com/80",
    title: "技术难题攻克",
    content: "攻克了困扰团队数月的技术难题，展现了扎实的技术功底。",
    likes: 67,
    comments: 20,
    isLiked: false,
    createdAt: "2024-01-07",
  },
  {
    id: "10",
    badge: "https://via.placeholder.com/80",
    title: "跨部门协作典范",
    content: "主动协调多个部门资源，推动项目顺利落地，体现卓越的协作精神。",
    likes: 38,
    comments: 9,
    isLiked: true,
    createdAt: "2024-01-06",
  },
];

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

function RecognitionCard({ item, onLike }: { item: RecognitionItem; onLike: (id: string) => void }) {
  const [imgError, setImgError] = useState(false);
  const fallbackSrc =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Crect fill='%23e5e7eb' width='80' height='80'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%239ca3af' font-size='14'%3E徽章%3C/text%3E%3C/svg%3E";

  return (
    <div className="rounded-xl bg-gray-50 p-4">
      <div className="flex gap-3">
        <img
          src={imgError ? fallbackSrc : item.badge}
          alt="徽章"
          className="h-14 w-14 flex-shrink-0 rounded-lg object-cover"
          onError={() => setImgError(true)}
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-gray-800">{item.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-gray-600">{item.content}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-4 border-t border-gray-200 pt-3">
        <button
          className={`flex items-center gap-1 text-sm ${item.isLiked ? "text-red-500" : "text-gray-500 hover:text-red-400"}`}
          onClick={() => onLike(item.id)}
        >
          <IconHeart />
          <span>{item.likes}</span>
        </button>
        <button className="flex items-center gap-1 text-sm text-gray-500">
          <IconMessage />
          <span>{item.comments}</span>
        </button>
        <span className="ml-auto text-xs text-gray-400">{item.createdAt}</span>
      </div>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const permissions = useAuthStore((s) => s.user?.permissions);
  const [recognitions, setRecognitions] = useState(MOCK_RECOGNITIONS);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [selectedNotice, setSelectedNotice] = useState<NoticeItem | null>(null);
  const [noticeLoading, setNoticeLoading] = useState(true);
  const [loading, setLoading] = useState(true);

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

  if (loading) {
    return <HomePageSkeleton />;
  }

  const handleLike = (id: string) => {
    setRecognitions((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          if (item.isLiked) {
            Notification.info({ title: "提示", content: "已取消点赞" });
            return { ...item, likes: item.likes - 1, isLiked: false };
          }
          Notification.success({ title: "操作成功", content: "点赞成功" });
          return { ...item, likes: item.likes + 1, isLiked: true };
        }
        return item;
      })
    );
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
              {APP_ROUTES.map((app) => {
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
                      if (allowed) navigate(`/${app.app}`);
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
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={`placeholder-${i}`}
                  className="h-[90px] w-[90px] rounded-xl border border-dashed border-gray-200"
                />
              ))}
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
          <h2
            className="mb-2 flex flex-shrink-0 items-center text-sm font-bold text-gray-500"
            style={{ borderLeft: "3px solid #3370ff", paddingLeft: 10 }}
          >
            认可动态
          </h2>
          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto">
            {recognitions.map((item) => (
              <RecognitionCard key={item.id} item={item} onLike={handleLike} />
            ))}
          </div>
        </div>
      </div>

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
