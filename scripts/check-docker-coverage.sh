#!/usr/bin/env bash
# check-docker-coverage.sh — Docker 构建的 workspace 依赖清单一致性检查
#
# 背景：所有 Docker 构建（cd.yml 的 verify 容器 + 各 app Dockerfile）都在 `pnpm install` 前
#   逐个 COPY 各 workspace 包的 package.json。新增/声明的包若漏 COPY，容器里该包要么不装依赖
#   （typecheck 报 Cannot find module 'react'），要么包目录缺失 —— 而本地装过依赖全绿，
#   提交/推送检查拦不住，直到 CD 发版才爆（usage-tracker 曾因此两次发版失败）。
#
# 规则：
#   1. cd.yml 内联 Dockerfile.verify：必须 COPY 全部 workspace 包（apps/* + packages/*）的 package.json。
#   2. 各 app Dockerfile：必须 COPY 其 package.json 中声明的每个 @owl/* workspace 依赖的 package.json；
#      该依赖若声明了 `build` 脚本，还必须有对应的 `RUN pnpm --filter <pkg> build` 构建步骤。
#
# 所有问题均为 ERROR 级别，存在即 exit 1（阻断提交/推送与 CD）。

set -u
export LC_ALL=C

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

ERROR_COUNT=0
error() { printf "[ERROR] %s - %s\n" "$1" "$2"; ERROR_COUNT=$((ERROR_COUNT + 1)); }

# npm 包名（@owl/x）→ 目录（apps/x 或 packages/x）
pkg_dir_of() {
  local name="$1" f
  for f in apps/*/package.json packages/*/package.json; do
    [ -f "$f" ] || continue
    if grep -qE "\"name\"[[:space:]]*:[[:space:]]*\"$name\"" "$f"; then
      printf '%s' "${f%/package.json}"
      return 0
    fi
  done
  return 1
}

# 1) cd.yml verify 容器：覆盖全部 workspace 包
CD_FILE=".github/workflows/cd.yml"
if [ ! -f "$CD_FILE" ]; then
  error "$CD_FILE" "文件不存在，无法校验 verify 容器的安装清单"
else
  for f in apps/*/package.json packages/*/package.json; do
    [ -f "$f" ] || continue
    dir="${f%/package.json}"
    if ! grep -qF "COPY $dir/package.json" "$CD_FILE"; then
      error "$CD_FILE" "Dockerfile.verify 缺少 COPY $dir/package.json $dir/package.json（干净容器不装该包依赖，verify 必失败）"
    fi
  done
fi

# 2) 各 app Dockerfile：安装并构建其声明的 @owl/* workspace 依赖
for f in apps/*/package.json; do
  app_dir="${f%/package.json}"
  df="$app_dir/Dockerfile"
  [ -f "$df" ] || continue

  deps="$(grep -oE '"@owl/[a-z0-9-]+"[[:space:]]*:[[:space:]]*"workspace:[^"]*"' "$f" \
    | sed -E 's/^"(@owl\/[a-z0-9-]+)".*/\1/' | sort -u)"
  for dep in $deps; do
    if ! dir="$(pkg_dir_of "$dep")"; then
      error "$df" "声明依赖 $dep，但全仓找不到对应 package.json"
      continue
    fi
    if ! grep -qF "COPY $dir/package.json" "$df"; then
      error "$df" "缺少 COPY $dir/package.json $dir/package.json（声明依赖 $dep 未进入安装集，容器内 typecheck/构建缺依赖）"
    fi
    if grep -qE '"build"[[:space:]]*:' "$dir/package.json" && ! grep -qF "pnpm --filter $dep build" "$df"; then
      error "$df" "缺少构建步骤: RUN pnpm --filter $dep build（$dep 声明了 build 脚本）"
    fi
  done
done

echo "check-docker-coverage: ERROR=$ERROR_COUNT"
[ "$ERROR_COUNT" -eq 0 ] || exit 1
