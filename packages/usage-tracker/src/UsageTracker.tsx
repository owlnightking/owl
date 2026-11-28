import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { resolveUsageRoute } from "./resolve";
import { sendUsageEvent, setUsageContext, trackUsageAction } from "./reporter";
import type { UsageTrackerProps } from "./types";

interface PageSession {
  module: string;
  page: string;
  /** 已确认停留时长（毫秒），切后台时结算进来的部分 */
  accumulatedMs: number;
  /** 当前前台计时段起点；null 表示已切后台暂停 */
  segmentStart: number | null;
}

/** 可点击元素选择器：兜底采集高频操作（按钮 / 链接 / Arco 菜单与按钮） */
const CLICKABLE_SELECTOR = "button, a, [role='button'], .arco-btn, .arco-menu-item, .arco-dropdown-option";

const ACTION_LABEL_MAX_LENGTH = 24;

function elapsedMs(session: PageSession, now: number): number {
  const running = session.segmentStart === null ? 0 : now - session.segmentStart;
  return session.accumulatedMs + running;
}

/**
 * 使用统计埋点组件：挂载在各应用路由树内，自动上报
 * - pageview（离开页面时结算停留时长，切后台暂停、切回恢复）
 * - action（点击可采集元素的兜底上报 + trackUsageAction 显式上报）
 */
export function UsageTracker({ app, routes }: UsageTrackerProps) {
  const location = useLocation();
  const sessionRef = useRef<PageSession | null>(null);

  useEffect(() => {
    const previous = sessionRef.current;
    if (previous) {
      sendUsageEvent({
        app,
        module: previous.module,
        page: previous.page,
        eventType: "pageview",
        durationMs: elapsedMs(previous, Date.now()),
      });
      sessionRef.current = null;
    }

    // 根路径只是重定向中转（/ → 首页），不产生页面停留
    if (location.pathname === "/" || location.pathname === "") {
      setUsageContext(null);
      return;
    }

    const resolved = resolveUsageRoute(routes, location.pathname);
    setUsageContext({ app, ...resolved });
    sessionRef.current = {
      module: resolved.module,
      page: resolved.page,
      accumulatedMs: 0,
      segmentStart: Date.now(),
    };
  }, [app, routes, location.pathname]);

  useEffect(() => {
    const flush = () => {
      const session = sessionRef.current;
      if (!session) return;
      sendUsageEvent({
        app,
        module: session.module,
        page: session.page,
        eventType: "pageview",
        durationMs: elapsedMs(session, Date.now()),
      });
      sessionRef.current = null;
      setUsageContext(null);
    };

    const handleVisibility = () => {
      const session = sessionRef.current;
      if (!session) return;
      if (document.visibilityState === "hidden") {
        if (session.segmentStart !== null) {
          session.accumulatedMs += Date.now() - session.segmentStart;
          session.segmentStart = null;
        }
      } else if (session.segmentStart === null) {
        session.segmentStart = Date.now();
      }
    };

    // 关闭 / 刷新时补发当前页停留，visibilitychange 只负责暂停恢复避免重复计数
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", handleVisibility);
      flush();
    };
  }, [app]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement | null)?.closest(CLICKABLE_SELECTOR);
      if (!target) return;
      const label = (target.textContent ?? "").trim().slice(0, ACTION_LABEL_MAX_LENGTH);
      if (!label) return;
      trackUsageAction(label);
    };
    document.addEventListener("click", handleClick, { capture: true });
    return () => document.removeEventListener("click", handleClick, { capture: true });
  }, []);

  return null;
}
