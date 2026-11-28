import type { UsageRouteRule } from "./types";

export interface ResolvedUsagePage {
  module: string;
  page: string;
}

/** 未登记路由的兜底归属（正常情况下 harness 会保证全部登记） */
const FALLBACK_MODULE = "未分类";

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

/** 把 React Router 风格的 pattern 编译为正则（:param → 单段通配） */
function patternToRegExp(pattern: string): RegExp {
  const source = pattern
    .split("/")
    .map((segment) => {
      if (segment.startsWith(":")) return "[^/]+";
      return segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  return new RegExp(`^${source}$`);
}

function specificity(rule: UsageRouteRule): number {
  // 静态段越多优先级越高；同级时 pattern 越长越具体
  const paramCount = rule.pattern.split("/").filter((seg) => seg.startsWith(":")).length;
  return -paramCount * 1000 + rule.pattern.length;
}

/**
 * 将当前路径解析为 { module, page }：
 * 匹配全部命中的规则，取最具体（静态段最多）的一条；无命中时兜底为「未分类」。
 */
export function resolveUsageRoute(routes: UsageRouteRule[], pathname: string): ResolvedUsagePage {
  const path = normalizePath(pathname);
  const matched = routes
    .filter((rule) => patternToRegExp(rule.pattern).test(path))
    .sort((a, b) => specificity(b) - specificity(a));
  const best = matched[0];
  if (best) {
    return { module: best.module, page: best.page };
  }
  return { module: FALLBACK_MODULE, page: path };
}
