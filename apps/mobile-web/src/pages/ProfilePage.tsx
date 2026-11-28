/**
 * 我的 —— 职级会员卡 + 经验进度条 + 晋升申请入口。
 *
 * 数据源 GET /talent/my-grade 与 web 端个人中心同一套规则：经验上限随职级逐级翻倍，
 * 经验唯一来源是人才中心的年度发放（认可币只在商城兑换，不折算经验）。
 * 经验达标后卡片出现「升级」按钮，点开底部面板选 G 专业线 / M 管理线，选完即提交晋升申请。
 */
import { useCallback, useEffect, useState } from "react";
import { Toast, NavBar, Cell, Progress, Grid, ActionSheet, Button } from "@arco-design/mobile-react";
import type { ActionSheetItemOptions } from "@arco-design/mobile-react/esm/action-sheet";
import { IconUser, IconSetting, IconQuestionCircle, IconNotice } from "@arco-design/mobile-react/esm/icon";
import { PROMOTION_STATUS_LABELS, type PromotionStatus } from "@owl/shared";
import { createRoot } from "react-dom/client";
import { get, post } from "../api/client";

interface MeData {
  name: string;
  avatarUrl: string | null;
}
interface CoinAccount {
  balance: number;
}
interface StaminaAccount {
  current: number;
  max: number;
}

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

const APP_VERSION = "0.1.0";

/**
 * React 19 把 createRoot 移到了 react-dom/client，Arco 内部从 react-dom 取不到，
 * 命令式 API（Toast / ActionSheet.open）会渲染成空节点，必须把 createRoot 作为 context 传入。
 */
const ARCO_CONTEXT = { createRoot };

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

const quickAccessItems = [
  { icon: <IconUser />, label: "个人信息" },
  { icon: <IconNotice />, label: "认可记录" },
  { icon: <IconSetting />, label: "系统设置" },
  { icon: <IconQuestionCircle />, label: "问题反馈" },
];

export function ProfilePage() {
  const [me, setMe] = useState<MeData | null>(null);
  const [coin, setCoin] = useState<CoinAccount>({ balance: 0 });
  const [stamina, setStamina] = useState<StaminaAccount>({ current: 0, max: 500 });
  const [grade, setGrade] = useState<MyGrade | null>(null);

  const load = useCallback(async () => {
    try {
      const [meRes, coinRes, staminaRes, gradeRes] = await Promise.all([
        get<MeData>("/auth/me"),
        get<CoinAccount>("/recognition/exchange/coin-account"),
        get<StaminaAccount>("/recognition/exchange/stamina"),
        get<MyGrade>("/talent/my-grade"),
      ]);
      setMe(meRes);
      setCoin(coinRes);
      setStamina(staminaRes);
      setGrade(gradeRes);
    } catch {
      Toast.info("加载失败", ARCO_CONTEXT);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitUpgrade = async (targetGrade: string) => {
    try {
      await post<void>("/talent/promotions", {
        track: targetGrade.startsWith("M") ? "M" : "G",
        targetGrade,
      });
      Toast.success("晋升申请已提交", ARCO_CONTEXT);
      void load();
    } catch (error) {
      Toast.info(error instanceof Error ? error.message : "申请失败", ARCO_CONTEXT);
    }
  };

  const openUpgradeSheet = () => {
    if (!grade) return;
    const items: ActionSheetItemOptions[] = grade.upgradeTargets.map((target) => ({
      content: target.startsWith("M") ? `M 管理线 → ${target}` : `G 专业线 → ${target}`,
      onClick: () => void submitUpgrade(target),
    }));
    ActionSheet.open(
      {
        title: "选择晋升线路",
        items,
        cancelText: "取消",
      },
      ARCO_CONTEXT
    );
  };

  const canApply = Boolean(grade?.canUpgrade && !grade?.activeApplication);
  const activeApplication = grade?.activeApplication;

  const gridData = [
    ...quickAccessItems.map((item) => ({
      img: (
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100 text-xl text-gray-500">
          {item.icon}
        </div>
      ),
      title: <span className="text-xs text-gray-600">{item.label}</span>,
    })),
    ...Array.from({ length: 2 }, () => ({
      img: (
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-dashed border-gray-300 text-xl text-gray-300">
          +
        </div>
      ),
      title: <span className="text-xs text-gray-300">-</span>,
    })),
  ];

  return (
    <div className="min-h-dvh bg-gray-100">
      <NavBar title="我的" />
      <div className="px-4 pt-4 pb-20">
        {/* 职级会员卡：背景色随职级变化，晋升成功后换色即为升级反馈 */}
        <div
          className={`mb-4 rounded-2xl bg-gradient-to-br p-4 text-white shadow-md ${
            CARD_GRADIENT[grade?.grade ?? ""] ?? DEFAULT_GRADIENT
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="h-14 w-14 overflow-hidden rounded-full bg-white/25 flex items-center justify-center flex-shrink-0">
              {me?.avatarUrl ? (
                <img src={me.avatarUrl} className="h-full w-full object-cover" alt="头像" />
              ) : (
                <span className="text-xl text-white">{me?.name?.charAt(0) || "?"}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold truncate">{me?.name || "加载中"}</h2>
              <p className="mt-0.5 text-xs opacity-80">当前职级</p>
            </div>
            <div className="text-3xl font-bold leading-none">{grade?.grade ?? "-"}</div>
          </div>

          <div className="mt-4">
            <div className="flex items-end justify-between text-xs">
              <span className="opacity-90">等级经验</span>
              <span className="font-medium">
                {grade?.exp ?? 0} / {grade?.expCap ?? 0}
              </span>
            </div>
            <div className="mt-2">
              <Progress percentage={grade?.progress ?? 0} showPercent={false} />
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] opacity-90">
              <span>{grade?.progress ?? 0}%</span>
              <span>经验由人才中心按职级年度发放</span>
            </div>
          </div>

          {canApply ? (
            <div className="mt-3">
              <Button
                type="ghost"
                size="small"
                shape="round"
                className="w-full !border-white !text-white"
                onClick={openUpgradeSheet}
              >
                经验已达标，发起晋升
              </Button>
            </div>
          ) : null}

          {activeApplication ? (
            <div className="mt-3 rounded-lg bg-white/20 px-3 py-2 text-xs">
              晋升申请{PROMOTION_STATUS_LABELS[activeApplication.status]}，目标职级 {activeApplication.toGrade}
              ，请等待人才中心处理
            </div>
          ) : null}

          {grade && grade.failCount > 0 && !activeApplication ? (
            <div className="mt-2 text-[11px] opacity-80">晋升失败 {grade.failCount} 次，再失败将扣减更多经验</div>
          ) : null}
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white p-3 text-center shadow-sm">
            <p className="text-xl font-bold text-green-500">{stamina.current}</p>
            <p className="mt-1 text-xs text-gray-400">本月体力</p>
          </div>
          <div className="rounded-xl bg-white p-3 text-center shadow-sm">
            <p className="text-xl font-bold text-orange-500">{coin.balance}</p>
            <p className="mt-1 text-xs text-gray-400">认可币</p>
          </div>
        </div>

        <div className="mb-4 rounded-xl bg-white shadow-sm overflow-hidden">
          <Cell icon={<IconUser />} label="个人信息" showArrow />
          <Cell icon={<IconQuestionCircle />} label="问题反馈" showArrow />
          <Cell icon={<IconSetting />} label="系统设置" showArrow />
        </div>

        <div className="mb-4 rounded-xl bg-white shadow-sm overflow-hidden">
          <Grid columns={3} gutter={8} data={gridData} className="p-4" />
        </div>

        <p className="text-center text-xs text-gray-300">OWL v{APP_VERSION}</p>
      </div>
    </div>
  );
}
