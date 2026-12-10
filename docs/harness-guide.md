# Harness 指南（三层防线）

> 面向 agent 与开发者：**检查怎么跑、为什么拦、被拦了怎么修**。
> 规则本体以 `AGENTS.md` 为准，本文只讲执行层；阈值与检查项以脚本为唯一事实源（不在本文另设数值）。
> 决策出处：`docs/decisions/017-harness-quality-upgrades.md`。

## 一、三层防线总览

| 防线   | 时机                 | 做什么                                       | 谁执行                                                   |
| ------ | -------------------- | -------------------------------------------- | -------------------------------------------------------- |
| 编辑时 | 每次 Edit/Write 之后 | 对刚改的单文件跑快检，硬违规当场注入对话阻断 | Claude Code PostToolUse hook（非 CC 通道无感，零副作用） |
| 提交时 | `git commit` 触发    | 暂存文件全量门禁，违规阻断提交               | husky `pre-commit`                                       |
| 验证时 | 手动 / pre-push / CI | 全仓 15 项统一验证管道                       | `pnpm verify:quick`（`scripts/verify.sh`）               |

违规反馈的时序设计：编辑时拦「形态错误」（写错层、跨模块直连），提交时拦「完整性」（文档没同步、Docker 清单漏了），验证时拦「全局回归」（全仓 typecheck/测试）。

## 二、编辑时防线（Claude Code hook）

- 配置：`.claude/settings.json` → `PostToolUse`（matcher `Edit|Write`）→ `scripts/hooks/post-edit-arch-check.sh`。
- **硬违规**（exit 2，stderr 注入对话，模型当场修）：跨模块内部导入、DDD 反向依赖、domain 含 `@Injectable/@Inject/@Module`。
- **软警告**（exit 0，仅提示）：文件 >1000 行、`any` 泄漏、`console.log`——这些在 commit 时由正式门禁阻断，编辑时只做提前量。
- 支持 `scripts/ARCHITECTURE_ALLOWLIST.json` 豁免（与提交时同一份清单）。
- 手动调试：`echo '{"tool_input":{"file_path":"<abs path>"}}' | bash scripts/hooks/post-edit-arch-check.sh`。

## 三、提交时防线（pre-commit 12 步）

入口 `.husky/pre-commit`（有暂存文件才执行）；任一步失败即阻断。pre-commit **不跑** lint/test，二者由 pre-push 的 `verify:quick` 全量执行。

| #   | 步骤                             | 拦什么                                     | 被拦了怎么办                                                 |
| --- | -------------------------------- | ------------------------------------------ | ------------------------------------------------------------ |
| 1   | `update-state.sh`                | （自动）PROJECT_STATE 重生成失败           | 看脚本报错，修复后重试                                       |
| 2   | `prettier --check` 暂存文件      | 格式                                       | `npx prettier --write <file>` 后重新 `git add`               |
| 3   | `check-staged-typecheck.sh`      | 暂存文件类型错误                           | 按 TS 报错修类型                                             |
| 4   | `scan-ai-residue.sh --staged`    | AI 残渣 10 类（any/魔法数字/console.log…） | 见第六节；豁免走 allowlist                                   |
| 5   | `check-doc-freshness.sh`         | 源码改了但 PROJECT_STATE 没同步            | `pnpm state:update` 后重新 add                               |
| 6   | `check-doc-links.mjs`            | 文档死链                                   | 修正引用路径或补齐目标文件                                   |
| 7   | `check-business-freshness.sh`    | 计划/ADR 改了但业务快照没同步              | `pnpm business:update "摘要"` 同 commit 提交                 |
| 8   | `check-staged-feature-rules.sh`  | 业务特征规则（success 在 vo 判断等）       | 按报错把判断移到正确层                                       |
| 9   | `check-docker-coverage.sh`       | Docker 构建清单漏 COPY workspace 包        | 按报错补 Dockerfile / cd.yml 的 COPY（改 cd.yml 须用户同意） |
| 10  | `check-frontend-rules.sh`        | 前端 UI 规则（详见 AGENTS.md 第十二节）    | 按 `docs/frontend-rules.md` 修                               |
| 11  | `check-backend-rules.sh`         | 后端规范（详见 AGENTS.md 第十三节）        | 按 `docs/backend-rules.md` 修                                |
| 12  | `check-stats-instrumentation.sh` | UsageTracker 挂载 / 路由登记漏项           | 按报错补 `routes.ts` 登记行                                  |

绕过提示：`--no-verify` 只是绕过 pre-commit；pre-push 会跑全量 `verify:quick`，push 到远端前仍会拦住。

## 四、验证时防线（verify 管道）

- 清单唯一来源：`scripts/verify.sh`（`package.json` 的 `verify:*` 只转发）。
- `pnpm verify:quick` = 15 项：typecheck → lint → format → architecture → docker → doc-freshness → doc-links → business-freshness → ai-residue → feature → frontend → backend → stats → allowlist-expiry → test。
- `pnpm verify:full` = quick + smoke；`pnpm verify:json` = 同 quick、输出机器可读 JSON（`{"ok","pass","fail","checks":[{name,status,message}]}`，agent 直接解析）。
- **ERROR 与 WARN 均阻断**（历史 WARN 漏放已对齐，见 `check-architecture.sh` 汇总段注释）。

## 五、豁免登记（allowlist）

文件：`scripts/ARCHITECTURE_ALLOWLIST.json`（schema：同名 `.schema.json`，读取器：`scripts/lib/allowlist.mjs`）。

- 每条豁免**必须** `id / rule / owner / reason / expires_at`（`YYYY-MM-DD` 或 `never`）；缺字段的条目视为非法，不生效且 `check-expired` 报错。
- 语义：过期条目**自动失效**——违规重新阻断；`verify` 的 allowlist-expiry 步骤对过期条目直接 FAIL，强制清理或续期。
- `paths` 为文件路径子串（空 = 该规则全局）；`pattern` 为对 `<文件> <报错信息>` 的大小写不敏感子串（空 = 仅按 paths）。
- 流程：确认是存量债而非新违规 → 登记条目（写清 owner 与到期日）→ 到期前解决根因后删除条目。**禁止**用豁免绕过本应修复的新违规。
- 涉及规则 id：`check-architecture.sh` 14 项（`cross-module-import`、`ddd-direction`、`file-size`…）与 `scan-ai-residue.sh` 10 类（`residue-any`、`residue-console-log`…），见各脚本 `CURRENT_RULE` 赋值。

## 六、检查速查与修复对照

### 架构护栏（`pnpm arch:check`，`scripts/check-architecture.sh` 14 项）

| 规则 id                  | 拦什么                                  | 典型修法                                  |
| ------------------------ | --------------------------------------- | ----------------------------------------- |
| cross-module-import      | `../../{module}/{layer}/` 内部路径导入  | 只 import 模块根/index.ts + Provider 注入 |
| ddd-direction            | domain→上层、application→infrastructure | 依赖倒置；框架能力移到 application        |
| mcp-restricted-import    | mcp 直连业务域内部                      | 走 adapter/接口                           |
| shared-purity            | `packages/shared` 引入 IO/框架依赖      | 业务实现下沉到业务包                      |
| file-size                | >1000 行（WARN）/ >1500 行（ERROR）     | 按职责拆文件                              |
| protected-file           | 直接改生成文件                          | 改生成源后重新生成                        |
| deprecated-backup-naming | deprecated/backup/old 前后缀命名        | 重命名；历史例外登记 allowlist            |
| temp-file                | 业务目录里的临时文件                    | 只放根 `tmp/`，用完删除                   |
| schedule-singleton       | `ScheduleModule.forRoot` 多处注册       | 收敛到任务中心单点                        |
| frontend-boundary        | 前端 app 之间互相 import                | 共享代码下沉 `packages/*`                 |
| route-dedup              | 同文件重复路由 path                     | 去重                                      |
| bare-decorator           | 裸 `@Cron/@Interval/@Timeout`           | 走任务中心注册                            |
| menu-route-deadlink      | 路由文件为空                            | 补路由或删除引用                          |
| module-isolation         | api-service 模块间内部路径导入          | 同 cross-module-import                    |

### AI 残渣（`scan-ai-residue.sh` 10 类）

| 规则 id                   | 拦什么                       | 典型修法                                |
| ------------------------- | ---------------------------- | --------------------------------------- |
| residue-any               | `: any` / `as any` / `<any>` | interface / `unknown` + 类型守卫        |
| residue-magic-number      | 疑似硬编码数字               | 具名常量或环境配置（WARN）              |
| residue-comment-quality   | 注释只写「做了什么」         | 改写为解释「为什么」（WARN）            |
| residue-naming            | 占位符命名 a/b/tmp/xxx       | 语义化命名                              |
| residue-todo              | TODO/FIXME 无 @责任人        | 补 `@owner`（WARN）                     |
| residue-duplicate         | 同文件重复行块 ≥4 处         | 抽取共用（WARN）                        |
| residue-console-log       | 生产代码 console.log         | 删除或换 Logger（main.ts/seed.ts 豁免） |
| residue-empty-catch       | 空 catch                     | 记录日志或重新抛出                      |
| residue-unvalidated-input | `@Body()` 未过 DTO           | 定义 DTO + class-validator              |
| residue-emoji             | 源码 emoji/颜文字            | 用 UI 库 Icon 组件                      |

## 七、文件地图

```
.claude/settings.json                    # 编辑时 hook 注册（Claude Code）
scripts/hooks/post-edit-arch-check.sh    # 编辑时快检（硬违规 exit 2）
.husky/pre-commit                        # 提交时 12 步入口
.husky/pre-push                          # pnpm verify:quick（全量兜底，防 --no-verify）
scripts/verify.sh                        # 验证管道清单唯一来源（--quick/--full/--json）
scripts/check-architecture.sh            # 架构护栏 14 项（--staged 增量）
scripts/scan-ai-residue.sh               # AI 残渣 10 类（--staged 增量）
scripts/ARCHITECTURE_ALLOWLIST.json      # 豁免清单（+ .schema.json）
scripts/lib/allowlist.mjs                # 豁免读取器（list-active/find-exemption/check-expired）
```
