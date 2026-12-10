#!/bin/bash
# =============================================================================
# 编辑时架构快检（Claude Code PostToolUse Hook，ADR 017）
# 每次 Edit/Write 后对「刚改的单文件」跑轻量检查，让违规在写入时反馈，
# 而不是等到 commit 才批量爆。
#
# 硬违规（跨模块内部导入 / DDD 反向依赖 / domain 含框架装饰器）→ stderr + exit 2
#   （Claude Code 对 exit 2 会把 stderr 注入对话并阻断，模型当场修复）
# 软警告（文件 >1000 行 / any / console.log）→ stdout + exit 0（仅提示，不阻断）
# 豁免：命中 scripts/ARCHITECTURE_ALLOWLIST.json 的条目直接跳过（ADR 017）。
#
# 输入：PostToolUse 事件 JSON（stdin），file_path 取 tool_input.file_path；
# 手动调试可传 $1 或环境变量 TOOL_INPUT_FILE_PATH。
# 仅 Claude Code 通道生效；其他 agent 读不到 hook，零副作用。
# =============================================================================
set -uo pipefail

INPUT=$(cat 2>/dev/null || true)
FILE_PATH="$(printf '%s' "$INPUT" \
  | grep -o '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 \
  | sed 's/.*"file_path"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/')"
FILE_PATH="${FILE_PATH:-${TOOL_INPUT_FILE_PATH:-${1:-}}}"
[ -z "$FILE_PATH" ] && exit 0

case "$FILE_PATH" in
  *.ts|*.tsx) ;;
  *) exit 0 ;;
esac
case "$FILE_PATH" in
  *node_modules*|*/dist/*|*.d.ts|*/generated/*|*/build/*) exit 0 ;;
esac

PROJECT_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
case "$FILE_PATH" in
  /*) REL_PATH="${FILE_PATH#$PROJECT_ROOT/}" ;;
  *) REL_PATH="$FILE_PATH" ;;
esac
ABS_PATH="$PROJECT_ROOT/$REL_PATH"
[ -f "$ABS_PATH" ] || exit 0

# 跨模块内部路径：../../{module}/{layer}/...（与 check-architecture.sh 同一正则）
CROSS_MODULE_INTERNAL='(\.\./){2,}[a-z0-9-]+/(domain|application|infrastructure|presentation)/'

is_exempt() {
  local rule="$1" target="$2"
  command -v node >/dev/null 2>&1 || return 1
  local hit
  hit="$(node scripts/lib/allowlist.mjs find-exemption "$rule" "$REL_PATH" "$target" 2>/dev/null || true)"
  [ -n "$hit" ]
}

HARD=""
SOFT=""

# 1) 跨模块内部导入（硬）
if ! is_exempt "cross-module-import" "$REL_PATH"; then
  while IFS= read -r path; do
    [ -z "$path" ] && continue
    if printf '%s' "$path" | grep -qE "$CROSS_MODULE_INTERNAL"; then
      HARD="${HARD}[硬违规] 跨模块内部路径导入: $path
  → 修复: 只 import 对方模块根/index.ts，经 Module Provider 注入（AGENTS.md 第三节）
"
    fi
  done < <(grep -oE "from [\"'][^\"']+[\"']" "$ABS_PATH" 2>/dev/null | sed -E "s/^from [\"']//; s/[\"']$//")
fi

# 2) DDD 层依赖方向 / domain 含框架装饰器（硬）
case "$REL_PATH" in
  */domain/*)
    if ! is_exempt "ddd-direction" "$REL_PATH"; then
      while IFS= read -r path; do
        [ -z "$path" ] && continue
        if printf '%s' "$path" | grep -qE "(infrastructure|application|presentation)/"; then
          HARD="${HARD}[硬违规] domain 层依赖上层: $path
  → 修复: domain 保持零依赖，仓储/框架能力经方法参数传入（AGENTS.md 第三节）
"
        fi
      done < <(grep -oE "from [\"'][^\"']+[\"']" "$ABS_PATH" 2>/dev/null | sed -E "s/^from [\"']//; s/[\"']$//" | grep -E "infrastructure|application|presentation")
      if grep -qE '@(Injectable|Inject|Module)\(' "$ABS_PATH" 2>/dev/null; then
        HARD="${HARD}[硬违规] domain 层出现 NestJS 装饰器
  → 修复: @Injectable/@Inject 移到 application 层（AGENTS.md 第三节）
"
      fi
    fi
    ;;
esac

# 3) 文件行数（软，>1000 提醒，>1500 commit 时会阻断）
if ! is_exempt "file-size" "$REL_PATH"; then
  LINES=$(wc -l < "$ABS_PATH" 2>/dev/null || echo 0)
  if [ "$LINES" -gt 1000 ]; then
    SOFT="${SOFT}[警告] 文件 $LINES 行（>1000 提醒拆分；>1500 将阻断提交）
"
  fi
fi

# 4) any 泄漏（软，commit 时由 scan-ai-residue 阻断）
if ! is_exempt "residue-any" "$REL_PATH"; then
  if grep -qE ': *any\b|\bas any\b|<any>' "$ABS_PATH" 2>/dev/null; then
    SOFT="${SOFT}[警告] 存在 any（commit 将被 scan-ai-residue 阻断）→ 用 interface/unknown+类型守卫
"
  fi
fi

# 5) console.log（软，commit 时阻断）
if ! is_exempt "residue-console-log" "$REL_PATH"; then
  if grep -qE 'console\.log' "$ABS_PATH" 2>/dev/null; then
    SOFT="${SOFT}[警告] 存在 console.log（入口 main.ts/seed.ts 除外，commit 将被阻断）
"
  fi
fi

if [ -n "$HARD" ]; then
  {
    echo ""
    echo "═══ 编辑时架构快检 — 阻断（硬违规）: $REL_PATH ═══"
    printf '%s' "$HARD"
    echo "══════════════════════════════════════════"
  } >&2
  exit 2
fi

if [ -n "$SOFT" ]; then
  echo ""
  echo "═══ 编辑时架构快检（软警告，不阻断）: $REL_PATH ═══"
  printf '%s' "$SOFT"
  echo "════════════════════════════════════════"
fi
exit 0
