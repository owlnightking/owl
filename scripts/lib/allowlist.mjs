#!/usr/bin/env node
// 豁免清单读取器（ADR 017）：check-architecture.sh / scan-ai-residue.sh / verify.sh 共用。
// 命令：
//   list-active               输出有效豁免行（USV \x1f 分隔：rule \x1f paths(逗号分隔) \x1f pattern \x1f id；
//                             用 \x1f 而非 tab——tab 属 IFS 空白，连续 tab 会把空字段折叠错位）
//   find-exemption <rule> <path> <target>   命中输出豁免 JSON，未命中输出空
//   check-expired             存在过期条目 → stderr 列表 + exit 1（verify 用）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ALLOWLIST_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../ARCHITECTURE_ALLOWLIST.json");
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function loadEntries() {
  if (!fs.existsSync(ALLOWLIST_PATH)) return [];
  const raw = JSON.parse(fs.readFileSync(ALLOWLIST_PATH, "utf-8"));
  const entries = Array.isArray(raw.entries) ? raw.entries : [];
  return entries.filter((entry) => {
    const valid =
      entry &&
      typeof entry.id === "string" &&
      typeof entry.rule === "string" &&
      typeof entry.reason === "string" &&
      typeof entry.owner === "string" &&
      (entry.expires_at === "never" || (typeof entry.expires_at === "string" && DATE_RE.test(entry.expires_at)));
    if (!valid) console.error(`[allowlist] 非法条目（缺 id/rule/reason/owner/expires_at）：${JSON.stringify(entry)}`);
    return valid;
  });
}

function isExpired(entry, today = new Date().toISOString().slice(0, 10)) {
  return entry.expires_at !== "never" && entry.expires_at < today;
}

function matches(entry, targetPath, target) {
  const paths = Array.isArray(entry.paths) ? entry.paths : [];
  if (paths.length > 0 && !paths.some((p) => targetPath.includes(p))) return false;
  const pattern = typeof entry.pattern === "string" ? entry.pattern : "";
  if (pattern === "") return true;
  const haystack = `${targetPath} ${target}`.toLowerCase();
  return haystack.includes(pattern.toLowerCase());
}

function findExemption(rule, targetPath, target) {
  return loadEntries().find((e) => !isExpired(e) && e.rule === rule && matches(e, targetPath, target)) ?? null;
}

function cli() {
  const command = process.argv[2];
  if (command === "list-active") {
    for (const e of loadEntries()) {
      if (isExpired(e)) continue;
      const paths = (Array.isArray(e.paths) ? e.paths : []).join(",");
      console.log([e.rule, paths, e.pattern ?? "", e.id].join("\x1f"));
    }
    return;
  }
  if (command === "find-exemption") {
    const rule = process.argv[3];
    const targetPath = process.argv[4];
    const target = process.argv[5];
    if (!rule || targetPath === undefined || target === undefined) {
      console.error("Usage: allowlist.mjs find-exemption <rule> <path> <target>");
      process.exit(2);
    }
    const exemption = findExemption(rule, targetPath, target);
    console.log(exemption ? JSON.stringify(exemption) : "");
    return;
  }
  if (command === "check-expired") {
    const expired = loadEntries().filter((e) => isExpired(e));
    if (expired.length > 0) {
      console.error(`allowlist: ${expired.length} 条豁免已过期（过期即失效，违规重新阻断）：`);
      for (const e of expired) console.error(`  - ${e.id} (rule=${e.rule}, expired=${e.expires_at}, owner=${e.owner})`);
      process.exit(1);
    }
    console.log("allowlist: 无过期条目");
    return;
  }
  console.error(`Unknown command: ${command}`);
  console.error("Commands: list-active | find-exemption <rule> <path> <target> | check-expired");
  process.exit(2);
}

cli();
