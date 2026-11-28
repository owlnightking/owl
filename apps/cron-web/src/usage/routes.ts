import type { UsageRouteRule } from "@owl/usage-tracker";

// 定时任务（cron-web）页面埋点登记表：新增 / 修改路由必须同步这里，
// 否则 scripts/check-stats-instrumentation.sh 会阻断提交。
export const USAGE_ROUTES: UsageRouteRule[] = [
  { pattern: "/home", module: "任务中心", page: "数据看板" },
  { pattern: "/tasks", module: "任务中心", page: "任务列表" },
  { pattern: "/logs", module: "任务中心", page: "执行日志" },
];
