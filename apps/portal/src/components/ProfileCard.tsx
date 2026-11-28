/**
 * 个人中心卡片 —— 工作台首页右列顶部模块的内容体。
 *
 * 数据源 GET /talent/my-grade，与移动端「我的」同一套规则：经验上限随职级逐级翻倍，
 * 经验唯一来源是人才中心的年度发放。发起晋升申请只在移动端做，这里只呈现职级、进度与进行中的申请。
 */
import { useCallback, useEffect, useState } from "react";
import { Notification, Spin, Tag } from "@arco-design/web-react";
import { PROMOTION_STATUS_LABELS, type PromotionStatus } from "@owl/shared";
import { get } from "../api/client";
import { useAuthStore } from "../store/auth";

interface ActiveApplication {
  id: number;
  status: PromotionStatus;
  toGrade: string;
  createdAt: string;
}

interface MyGrade {
  grade: string;
  exp: number;
  expCap: number;
  progress: number;
  canUpgrade: boolean;
  upgradeTargets: string[];
  failCount: number;
  activeApplication: ActiveApplication | null;
}

/** 职级 → 卡片渐变；字面量写全，Tailwind 扫描才能收集到这些类名 */
const CARD_GRADIENT: Record<string, string> = {
  G0: "from-slate-500 to-slate-700",
  G1: "from-slate-600 to-slate-800",
  G2: "from-sky-500 to-blue-600",
  G3: "from-blue-500 to-indigo-600",
  G4: "from-indigo-500 to-violet-600",
  G5: "from-violet-500 to-purple-700",
  M0: "from-teal-500 to-emerald-600",
  M1: "from-emerald-500 to-teal-600",
  M2: "from-cyan-500 to-teal-600",
  M3: "from-green-500 to-emerald-700",
  M4: "from-emerald-500 to-green-700",
  M5: "from-amber-500 to-orange-600",
};

const DEFAULT_GRADIENT = "from-slate-500 to-slate-700";

const STATUS_COLOR: Record<PromotionStatus, string> = {
  applied: "orange",
  defending: "arcoblue",
  succeeded: "green",
  failed: "red",
};

export function ProfileCard() {
  const user = useAuthStore((s) => s.user);
  const [grade, setGrade] = useState<MyGrade | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setGrade(await get<MyGrade>("/talent/my-grade"));
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !grade) {
    return (
      <Spin loading dot block>
        <div className="h-28" />
      </Spin>
    );
  }

  if (!grade) return null;

  const activeApplication = grade.activeApplication;
  const hint = activeApplication
    ? null
    : grade.canUpgrade
      ? "经验已达标，可在移动端发起晋升"
      : `距离晋升还差 ${Math.max(0, grade.expCap - grade.exp)} 经验`;

  return (
    <div
      className={`rounded-xl bg-gradient-to-br p-4 text-white shadow-sm ${
        CARD_GRADIENT[grade.grade] ?? DEFAULT_GRADIENT
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/25">
          {user?.avatarUrl ? (
            <img src={user.avatarUrl} className="h-full w-full object-cover" alt="头像" />
          ) : (
            <span className="text-base text-white">{user?.name?.charAt(0) || "?"}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{user?.name || "-"}</p>
          <p className="mt-0.5 text-[11px] opacity-80">当前职级</p>
        </div>
        <div className="text-2xl font-bold leading-none">{grade.grade}</div>
      </div>

      <div className="mt-3">
        <div className="flex items-end justify-between text-[11px]">
          <span className="opacity-90">等级经验</span>
          <span className="font-medium">
            {grade.exp} / {grade.expCap}
          </span>
        </div>
        <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/25">
          <div className="h-full rounded-full bg-white transition-all" style={{ width: `${grade.progress}%` }} />
        </div>
        <div className="mt-1 flex items-center justify-between text-[11px] opacity-90">
          <span>{grade.progress}%</span>
          {hint ? <span className="truncate pl-2">{hint}</span> : null}
        </div>
      </div>

      {activeApplication ? (
        <div className="mt-2 flex items-center gap-2 rounded-md bg-white/20 px-2.5 py-1.5 text-[11px]">
          <Tag color={STATUS_COLOR[activeApplication.status]} className="!bg-transparent">
            {PROMOTION_STATUS_LABELS[activeApplication.status]}
          </Tag>
          <span className="truncate">目标职级 {activeApplication.toGrade}</span>
        </div>
      ) : null}
    </div>
  );
}
