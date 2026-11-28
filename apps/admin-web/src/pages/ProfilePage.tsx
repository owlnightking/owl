/**
 * 个人中心 —— 职级会员卡 + 经验进度条（只读展示）。
 *
 * 数据源是 GET /talent/my-grade，与移动端「我的」同一套规则：经验上限随职级逐级翻倍，
 * 经验唯一来源是人才中心的年度发放。发起晋升申请只在移动端做，这里只呈现职级、进度与进行中的申请。
 * 本页不是列表页，因此不套列表壳；卡片是内容本体（同 cron 看板的统计卡）。
 */
import { useCallback, useEffect, useState } from "react";
import { Button, Notification, Spin, Tag } from "@arco-design/web-react";
import { IconRefresh } from "@arco-design/web-react/icon";
import { PROMOTION_STATUS_LABELS, type PromotionStatus } from "@owl/shared";
import { get } from "../api/client";
import { PersonName } from "../components/PersonName";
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

export function ProfilePage() {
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

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">个人中心</h1>
        <Button icon={<IconRefresh />} onClick={() => void load()}>
          刷新
        </Button>
      </div>

      <Spin loading={loading} dot block>
        {grade ? (
          <div className="flex flex-col gap-4">
            {/* 职级会员卡：背景色随职级变化，晋升成功后换色即为升级反馈 */}
            <div
              className={`rounded-2xl bg-gradient-to-br p-6 text-white shadow-lg ${
                CARD_GRADIENT[grade.grade] ?? DEFAULT_GRADIENT
              }`}
            >
              <div className="flex items-start justify-between">
                <PersonName name={user?.name ?? ""} avatarUrl={user?.avatarUrl ?? null} size={44} />
                <div className="text-right">
                  <div className="text-3xl font-bold leading-none">{grade.grade}</div>
                  <div className="mt-1 text-xs opacity-80">当前职级</div>
                </div>
              </div>

              <div className="mt-6">
                <div className="flex items-end justify-between">
                  <span className="text-sm opacity-90">等级经验</span>
                  <span className="text-sm font-medium">
                    {grade.exp} / {grade.expCap}
                  </span>
                </div>
                <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full rounded-full bg-white transition-all"
                    style={{ width: `${grade.progress}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs opacity-90">
                  <span>{grade.progress}%</span>
                  <span>
                    {grade.canUpgrade
                      ? "经验已达标，可在移动端发起晋升"
                      : `距离晋升还差 ${Math.max(0, grade.expCap - grade.exp)} 经验`}
                  </span>
                </div>
              </div>
            </div>

            {/* 状态与明细 */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-gray-100 bg-white p-4">
                <div className="text-xs text-gray-400">可申请目标</div>
                <div className="mt-1 text-lg font-semibold text-gray-800">
                  {grade.upgradeTargets.length > 0 ? grade.upgradeTargets.join(" / ") : "-"}
                </div>
              </div>
              <div className="rounded-lg border border-gray-100 bg-white p-4">
                <div className="text-xs text-gray-400">晋升失败次数</div>
                <div className="mt-1 text-lg font-semibold text-gray-800">{grade.failCount}</div>
              </div>
              <div className="rounded-lg border border-gray-100 bg-white p-4">
                <div className="text-xs text-gray-400">进行中的申请</div>
                <div className="mt-1 text-lg font-semibold text-gray-800">
                  {grade.activeApplication ? (
                    <Tag color={STATUS_COLOR[grade.activeApplication.status]}>
                      {PROMOTION_STATUS_LABELS[grade.activeApplication.status]}
                    </Tag>
                  ) : (
                    "-"
                  )}
                </div>
              </div>
            </div>

            {grade.activeApplication ? (
              <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-700">
                目标职级 {grade.activeApplication.toGrade}，申请于{" "}
                {new Date(grade.activeApplication.createdAt).toLocaleString()}，请等待人才中心处理。
              </div>
            ) : null}
          </div>
        ) : null}
      </Spin>
    </div>
  );
}
