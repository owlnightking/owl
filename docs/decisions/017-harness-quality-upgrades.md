# 017: 吸收 one 项目 harness 的质量门禁升级

- 日期：2026-12-10
- 背景：
  - 与 one 项目（跨境电商运营系统）的项目级 harness 对比后确认：owl 的门禁覆盖面（pre-commit 12 项、文档/业务新鲜度、docker/stats 检查）与文档防漂移强于 one；但 one 有四项 owl 完全缺失的机制——(1) 开发行为铁律（验证在先、疑问先问等约束 agent 过程的规则）；(2) 规则豁免/存量债 allowlist（owner/reason/expires_at 强制字段，让新检查能对存量代码棘轮式收紧）；(3) `verify --json` 机器可读验证输出（agent 无法可靠解析人读文本）；(4) 编辑时即时检查（违规在写入时反馈，而非等到 commit）。
  - `scripts/verify.sh` 与 `package.json` 的 `verify:quick` 各自维护一份检查清单且已经漂移（verify.sh 缺 docker/business/feature/frontend/backend/stats 六项）——违反「同一规则只允许一处实现」。
- 决策：
  1. **行为铁律入 `AGENTS.md` 第十四节**：验证在先声明在后 / 疑问先问 / 最小可跑优先 / 先翻已有依赖 / 不留向后兼容（限定过时实现，不改软删除与迁移规则）/ 童子军规则。门禁拦「形态」，铁律拦「过程」。
  2. **建立豁免清单机制**：`scripts/ARCHITECTURE_ALLOWLIST.json`（+ schema + `scripts/lib/allowlist.mjs` 读取器）。每条豁免必须含 `id/rule/owner/reason/expires_at`；过期条目自动失效（不再豁免）且 `check-expired` 阻断 `verify`；`check-architecture.sh` 与 `scan-ai-residue.sh` 判 ERROR/WARN 前先查清单。不改各检查入口命令。
  3. **`verify.sh` 收归为检查清单唯一来源**：`package.json` 的 `verify:quick` / `verify:full` 改为调用 `verify.sh --quick` / `--full`，新增 `verify:json`。清单顺序以 AGENTS.md 第一节为准。CI 经 `pnpm verify:quick` 自动生效，不改 `cd.yml`。
  4. **分三批落地**（P0 本条 1–3；P1 编辑时 hook + harness 指南文档 + 知识沉淀工作流；P2 前端 console 红线 + 临时文件规则强化）。暂缓：项目级 skills、架构适应度 Jest 基线测试（与 allowlist 机制功能重叠，视效果再定）。
- 后果：
  - 正面：新检查可带豁免上线，存量债可登记且到期自动回收；agent 获得结构化验证输出；行为规则有明确出处可引用。
  - 负面：allowlist 是逃生口，必须靠强制 owner/reason/expires_at 与过期阻断防止滥用；`verify.sh` 改造后所有调用方（pre-push、CI）行为须保持与原 `verify:quick` 一致。
  - 豁免机制的基线棘轮（违规计数只降不增）暂未实现，若 allowlist 滥用再开更高编号 ADR 补充。
- 关联：`AGENTS.md`（第一节、第四节、第十四节）、`scripts/verify.sh`、`scripts/check-architecture.sh`、`scripts/scan-ai-residue.sh`、`scripts/ARCHITECTURE_ALLOWLIST.json`、`docs/decisions/001-doc-harness.md`。
