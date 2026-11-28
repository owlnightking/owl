#!/usr/bin/env bash
# check-cd-verify-coverage.sh — CD verify 容器的依赖安装清单与 workspace 包保持一致
#
# 背景：cd.yml 的 verify job 用内联 Dockerfile.verify 在干净容器里跑 pnpm verify:quick，
#   它在 `pnpm install` 前逐个 COPY 各 workspace 包的 package.json。新增包后若漏加 COPY，
#   容器里该包只有 package.json 没有 node_modules，typecheck 立即失败——而本地因为装过依赖
#   全绿，提交/推送检查拦不住，直到 CD 发版才爆（usage-tracker 曾因此发版失败）。
#
# 规则：pnpm-workspace.yaml 下每个含 package.json 的包（apps/*、packages/*），
#   必须在 .github/workflows/cd.yml 的 Dockerfile.verify 中出现对应 COPY 行。
#
# 所有问题均为 ERROR 级别，存在即 exit 1（阻断提交/推送与 CD）。

set -u
export LC_ALL=C

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

CD_FILE=".github/workflows/cd.yml"
if [ ! -f "$CD_FILE" ]; then
  echo "[ERROR] $CD_FILE 不存在，无法校验 CD verify 容器的安装清单"
  exit 1
fi

ERROR_COUNT=0
MISSING=""

# 只看 pnpm-workspace.yaml 声明的一级包目录，避免硬编码包清单再次漂移
PATTERNS="$(grep -E "^[[:space:]]*-[[:space:]]*['\"]?[A-Za-z0-9_.-]+/" pnpm-workspace.yaml \
  | sed -E "s/^[[:space:]]*-[[:space:]]*['\"]?//; s/[/].*$//" | sort -u)"
if [ -z "$PATTERNS" ]; then
  echo "[ERROR] pnpm-workspace.yaml 未解析出任何 workspace 包目录，检查格式是否变更"
  exit 1
fi

for pattern in $PATTERNS; do
  for dir in "$pattern"/*; do
    [ -d "$dir" ] || continue
    [ -f "$dir/package.json" ] || continue
    if ! grep -qF "COPY $dir/package.json" "$CD_FILE"; then
      MISSING="$MISSING\n  - $dir/package.json"
      ERROR_COUNT=$((ERROR_COUNT + 1))
    fi
  done
done

if [ "$ERROR_COUNT" -gt 0 ]; then
  printf "[ERROR] %s - Dockerfile.verify 缺少 workspace 包的 COPY 行:%b\n" "$CD_FILE" "$MISSING"
  printf "        请在 cd.yml verify job 的 Dockerfile.verify 中、pnpm install 之前补上对应行:\n"
  printf "        COPY <path>/package.json <path>/package.json\n"
  printf "        否则 CD 干净容器不装该包依赖，verify 必失败（本地有 node_modules 拦不住）。\n"
fi

echo "check-cd-verify-coverage: ERROR=$ERROR_COUNT"
[ "$ERROR_COUNT" -eq 0 ] || exit 1
