// 使用统计埋点公共契约（三端应用共用）

/** 路由登记项：与 React Router 的 path 写法一致，支持 :param 占位 */
export interface UsageRouteRule {
  pattern: string;
  /** 模块名（筛选第二级），如「系统管理」「文档中心」 */
  module: string;
  /** 页面名（筛选第三级），如「用户管理」「文档列表」 */
  page: string;
}

export interface UsageTrackerProps {
  /** 业务模块标识：owl-web / cron-web / admin-web（筛选第一级） */
  app: string;
  /** 本应用全部页面的埋点登记表，新增路由必须同步登记 */
  routes: UsageRouteRule[];
}

export interface UsageEventPayload {
  app: string;
  module: string;
  page: string;
  eventType: "pageview" | "action";
  action?: string;
  durationMs?: number;
}
