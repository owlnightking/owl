#!/usr/bin/env bash
# check-stats-instrumentation.sh — 使用统计埋点接入检查
#
# 规则（三端：admin-web / owl-web / cron-web）：
#   1. App.tsx 必须挂载 <UsageTracker app="..." routes={USAGE_ROUTES} />
#   2. App.tsx 中每个业务路由（path="..."，重定向 / 与通配 * 除外）必须在
#      src/usage/routes.ts 以 pattern: "..." 登记埋点维度（module / page）
#
# 新增功能 / 页面 / 模块后忘记接入统计时，本脚本报 ERROR 并打印要补的那一行。
# 所有问题均为 ERROR 级别，存在即 exit 1（阻断提交）。

set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

TRACKED_APPS="admin-web owl-web cron-web"

ERROR_COUNT=0
error() { printf "[ERROR] %s - %s\n" "$1" "$2"; ERROR_COUNT=$((ERROR_COUNT + 1)); }

check_app() {
  local app="$1"
  local app_file="apps/$app/src/App.tsx"
  local routes_file="apps/$app/src/usage/routes.ts"

  if [ ! -f "$app_file" ]; then
    error "$app_file" "应用入口不存在，无法进行埋点检查"
    return
  fi

  if ! grep -q "<UsageTracker" "$app_file"; then
    error "$app_file" "未挂载使用统计埋点组件，添加: import { UsageTracker } from \"@owl/usage-tracker\"; 并在 AppRoutes 内渲染 <UsageTracker app=\"$app\" routes={USAGE_ROUTES} />"
  fi

  if [ ! -f "$routes_file" ]; then
    error "$routes_file" "缺少埋点路由登记表，创建并导出 USAGE_ROUTES: UsageRouteRule[]（新增路由必须逐条登记）"
    return
  fi

  local paths
  paths="$(grep -oE 'path="[^"]+"' "$app_file" 2>/dev/null | sed -E 's/^path="([^"]+)"$/\1/' | sort -u || true)"
  if [ -z "$paths" ]; then
    error "$app_file" "未解析到任何路由 path，检查路由写法是否为 path=\"...\""
    return
  fi

  while IFS= read -r route_path; do
    [ -z "$route_path" ] && continue
    # 根路径重定向与 404 通配不产生页面停留，无需登记
    [ "$route_path" = "/" ] && continue
    [ "$route_path" = "*" ] && continue
    if ! grep -qF "pattern: \"$route_path\"" "$routes_file"; then
      error "$app_file" "路由 $route_path 未登记埋点 → 在 $routes_file 添加: { pattern: \"$route_path\", module: \"模块名\", page: \"页面名\" },"
    fi
  done <<< "$paths"
}

for app in $TRACKED_APPS; do
  check_app "$app"
done

echo "check-stats-instrumentation.sh: ERROR=$ERROR_COUNT"
if [ "$ERROR_COUNT" -gt 0 ]; then
  exit 1
fi
exit 0
