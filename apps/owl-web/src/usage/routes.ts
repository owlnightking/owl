import type { UsageRouteRule } from "@owl/usage-tracker";

// 业务前台（owl-web）页面埋点登记表：新增 / 修改路由必须同步这里，
// 否则 scripts/check-stats-instrumentation.sh 会阻断提交。
export const USAGE_ROUTES: UsageRouteRule[] = [
  { pattern: "/workbench", module: "工作台", page: "工作台首页" },
  { pattern: "/cid", module: "CID", page: "商业投资决策" },
  { pattern: "/ipd", module: "IPD", page: "产品线列表" },
  { pattern: "/ipd/product-lines/:id", module: "IPD", page: "产品线详情" },
  { pattern: "/gtm", module: "GTM", page: "GTM 管理" },
  { pattern: "/isc", module: "ISC", page: "ISC 管理" },
  { pattern: "/voc", module: "VOC", page: "VOC 管理" },
];
