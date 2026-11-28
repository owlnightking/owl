import type { UsageEventPayload } from "./types";

const USAGE_EVENT_ENDPOINT = "/api/usage-events";

/** 当前页面上下文，由 UsageTracker 在路由切换时写入，供操作上报读取 */
let currentContext: { app: string; module: string; page: string } | null = null;

export function setUsageContext(context: { app: string; module: string; page: string } | null): void {
  currentContext = context;
}

export function getUsageContext(): { app: string; module: string; page: string } | null {
  return currentContext;
}

/**
 * 上报一条事件。埋点失败不影响业务（静默丢弃），用 keepalive 保证页面卸载时仍可发出。
 */
export function sendUsageEvent(payload: UsageEventPayload): void {
  void fetch(USAGE_EVENT_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    keepalive: true,
    body: JSON.stringify(payload),
  }).catch(() => undefined);
}

/**
 * 上报一次高频操作（按钮 / 菜单等）。
 * 页面代码可在关键操作处显式调用；未显式调用时 UsageTracker 会兜底采集点击。
 */
export function trackUsageAction(action: string): void {
  if (!currentContext || !action.trim()) return;
  sendUsageEvent({ ...currentContext, eventType: "action", action: action.trim() });
}
