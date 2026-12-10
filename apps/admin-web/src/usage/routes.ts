import type { UsageRouteRule } from "@owl/usage-tracker";

// 系统管理（admin-web）页面埋点登记表：新增 / 修改路由必须同步这里，
// 否则 scripts/check-stats-instrumentation.sh 会阻断提交。
export const USAGE_ROUTES: UsageRouteRule[] = [
  { pattern: "/mock-login", module: "登录", page: "登录页" },
  { pattern: "/home", module: "概览", page: "系统概览" },
  { pattern: "/sample-list", module: "样板页", page: "样板列表" },
  { pattern: "/users", module: "系统管理", page: "用户管理" },
  { pattern: "/permissions", module: "系统管理", page: "权限配置" },
  { pattern: "/field-config", module: "系统管理", page: "字段配置" },
  { pattern: "/system/exchange-rates", module: "系统管理", page: "汇率管理" },
  { pattern: "/audit-logs", module: "日志中心", page: "操作日志" },
  { pattern: "/system-logs", module: "日志中心", page: "系统日志" },
  { pattern: "/recognition/badges", module: "认可中心", page: "徽章管理" },
  { pattern: "/recognition/list", module: "认可中心", page: "认可管理" },
  { pattern: "/recognition/exchange", module: "认可中心", page: "兑换单管理" },
  { pattern: "/recognition/products", module: "认可中心", page: "商品管理" },
  { pattern: "/talent/promotions", module: "人才中心", page: "人员晋升" },
  { pattern: "/talent/employees", module: "人才中心", page: "员工档案" },
  { pattern: "/talent/recruit-requirements", module: "人才中心", page: "招聘需求" },
  { pattern: "/talent/candidates", module: "人才中心", page: "候选人" },
  { pattern: "/talent/attendance", module: "人才中心", page: "考勤" },
  { pattern: "/talent/performance", module: "人才中心", page: "绩效与奖惩" },
  { pattern: "/talent/transfers", module: "人才中心", page: "异动记录" },
  { pattern: "/talent/announcements", module: "人才中心", page: "行政公告" },
  { pattern: "/talent/announcements/new", module: "人才中心", page: "行政公告编辑" },
  { pattern: "/talent/announcements/:id/edit", module: "人才中心", page: "行政公告编辑" },
  { pattern: "/talent/announcements/:id/preview", module: "人才中心", page: "行政公告预览" },
  { pattern: "/md-docs", module: "文档中心", page: "文档列表" },
  { pattern: "/md-docs/new", module: "文档中心", page: "文档编辑" },
  { pattern: "/md-docs/:id/edit", module: "文档中心", page: "文档编辑" },
  { pattern: "/md-docs/:id/preview", module: "文档中心", page: "文档预览" },
];
