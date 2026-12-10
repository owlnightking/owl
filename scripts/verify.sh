#!/usr/bin/env bash
# verify.sh — 统一验证管道（检查清单唯一来源，ADR 017）
# 用法:
#   bash scripts/verify.sh              # 快速全量检查（= pnpm verify:quick）
#   bash scripts/verify.sh --full       # 快速 + smoke（= pnpm verify:full）
#   bash scripts/verify.sh --quick      # 显式快速模式（同默认）
#   bash scripts/verify.sh --quick --json   # 机器可读结果（= pnpm verify:json）
# 清单顺序与 AGENTS.md 第一节一致；package.json 的 verify:* 只转发到本脚本。
set -uo pipefail

cd "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

FULL=false
JSON=false
for arg in "$@"; do
  case "$arg" in
    --full) FULL=true ;;
    --quick) ;;
    --json) JSON=true ;;
    *)
      echo "verify.sh: unknown flag: $arg" >&2
      exit 2
      ;;
  esac
done

NAMES=()
STATUSES=()
MESSAGES=()

# 运行一步：流式输出（人读）或捕获（JSON），结果记入数组。
# 用法: run_step <name> <command>
run_step() {
  local name="$1"
  local cmd="$2"
  local tmp rc output status message
  tmp="$(mktemp)"
  if [ "$JSON" = true ]; then
    printf '▶ %s\n' "$name" >&2
  else
    printf '\n=== %s ===\n' "$name"
  fi
  eval "$cmd" 2>&1 | tee "$tmp"
  rc=${PIPESTATUS[0]}
  output="$(cat "$tmp")"
  rm -f "$tmp"
  if [ "$rc" -eq 0 ]; then
    status="pass"
    message="$(printf '%s\n' "$output" | grep -oE 'ERROR=[0-9]+ WARN=[0-9]+( EXEMPT=[0-9]+)?' | tail -1)"
    [ -z "$message" ] && message="ok"
  else
    status="fail"
    message="$(printf '%s\n' "$output" | tail -n 3 | tr '\n' ' ' | sed 's/["\\]//g' | cut -c1-200)"
    [ -z "$message" ] && message="exit $rc"
  fi
  NAMES+=("$name")
  STATUSES+=("$status")
  MESSAGES+=("$message")
}

run_step "typecheck" "pnpm typecheck"
run_step "lint" "pnpm lint"
run_step "format" "pnpm format:check"
run_step "architecture" "pnpm arch:check"
run_step "docker" "pnpm docker:check"
run_step "doc-freshness" "pnpm doc:check"
run_step "doc-links" "pnpm doc:links"
run_step "business-freshness" "pnpm business:check"
run_step "ai-residue" "bash scripts/scan-ai-residue.sh"
run_step "feature" "pnpm feature:check"
run_step "frontend" "pnpm frontend:check"
run_step "backend" "pnpm backend:check"
run_step "stats" "pnpm stats:check"
run_step "allowlist-expiry" "node scripts/lib/allowlist.mjs check-expired"
run_step "test" "pnpm test"

if [ "$FULL" = true ]; then
  run_step "smoke" "pnpm smoke"
fi

PASS_COUNT=0
FAIL_COUNT=0
for status in "${STATUSES[@]}"; do
  if [ "$status" = "pass" ]; then
    PASS_COUNT=$((PASS_COUNT + 1))
  else
    FAIL_COUNT=$((FAIL_COUNT + 1))
  fi
done

if [ "$JSON" = true ]; then
  # shellcheck disable=SC2016
  printf '{"ok":%s,"pass":%d,"fail":%d,"checks":[' \
    "$([ "$FAIL_COUNT" -eq 0 ] && echo true || echo false)" "$PASS_COUNT" "$FAIL_COUNT"
  first=1
  i=0
  while [ "$i" -lt "${#NAMES[@]}" ]; do
    [ "$first" -eq 0 ] && printf ','
    printf '{"name":"%s","status":"%s","message":"%s"}' \
      "${NAMES[$i]}" "${STATUSES[$i]}" "${MESSAGES[$i]}"
    first=0
    i=$((i + 1))
  done
  printf ']}\n'
else
  echo ""
  if [ "$FAIL_COUNT" -eq 0 ]; then
    echo "verify.sh: ALL PASSED ($PASS_COUNT checks)"
  else
    echo "verify.sh: $FAIL_COUNT/$((PASS_COUNT + FAIL_COUNT)) FAILED"
    i=0
    while [ "$i" -lt "${#NAMES[@]}" ]; do
      if [ "${STATUSES[$i]}" = "fail" ]; then
        echo "  [FAIL] ${NAMES[$i]}: ${MESSAGES[$i]}"
      fi
      i=$((i + 1))
    done
  fi
fi

[ "$FAIL_COUNT" -eq 0 ] || exit 1
exit 0
