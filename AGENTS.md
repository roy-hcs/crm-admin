# AGENTS.md — crm-admin（React 后台）Agent 操作手册

> ## 唯一真源声明（防漂移，先读这段）
>
> **本文件是 crm-admin 全部 agent 规则的唯一全文真源。**
>
> - `CLAUDE.md` **只允许包含一行
>   `@AGENTS.md`**，禁止在其中写任何规则、补充说明或架构描述。 `@` 导入是 Claude
>   Code 专有语法，其他 agent 不认识，所以方向不可逆：只能是「AGENTS.md 全文 →
>   CLAUDE.md 纯指针」，不能反过来。
> - 生效内容一致性：Claude Code 读 `CLAUDE.md` → `@AGENTS.md`
>   展开为本文件全文；Codex / Copilot / Cursor /
>   ZCode 等直接读本文件。**所有 agent 拿到的是同一套规则。**
> - 规则要改就改本文件**一处**。往 `CLAUDE.md`
>   里加内容 = 制造漂移，禁止。复核命令见 §0，每次改入口文件或提交前跑一次。
> - **仓内 skill 双副本纪律**：改任一 `.agents/skills/<name>/SKILL.md` 主本，
>   **必须同步** `.claude/skills/<name>/SKILL.md`
>   逐字副本并校验 md5 一致；只改一处 = 内容漂移。纪律全文在
>   `.agents/skills/README.md`「目录约定」， **引用不复制**。
> - 本文件是**入口全文 + 下游指针**：下游规范以引用方式接入，**引用不复制**——
>   `docs/REACT-TEST-INFRA-CHECKLIST.md`（十三条红线 / A–D 裁定 / 门禁原则）、
>   `docs/TASK-CARD-TEMPLATE.md`（分工 / 12 行指令 / JSON 差值）、
>   `scripts/verify-style.json`（**唯一入库共享全量判据**）、
>   `docs/VERIFY-BATCH-TEMPLATE.json`（新批次起点 / 字段说明）、
>   `docs/DECISION-VERIFY-OPTIONAL-FIELDS.md`（B1 拍板单 / 回归卡）、
>   `.claude/rules/component-construction.md`（组件构造）。冲突以清单 + 共享判据为准。
> - ⭐
>   **默认门禁零配置**：`node scripts/verify-test-batch.mjs --config scripts/verify-style.json`。该文件**已入库、不含本机字段**（方案 B，拍板单 B1），clone 后直接可跑，提交不再使其过期。其余
>   `scripts/verify-<batch>.json` 是**本机临时产物**：本机 HEAD / pnpm 版本 /
>   `git status` 快照为**可选**字段，已被 `.gitignore` 忽略，不入库、不要
>   `git add -f` 强提；只有开新批次才从 `docs/VERIFY-BATCH-TEMPLATE.json`
>   复制改差值。已 tracked 的 `scripts/verify-p1|p2|p3b.json`
>   是历史归档，不受该规则影响。
> - 本仓是本地 git 工作区，用 Read / Grep / Glob /
>   Bash 直接操作文件，不依赖远程仓库检索工具。

## 0. 入口一致性校验（可复跑）

在 **crm-admin 仓根**执行（相对路径，任何机器通用）：

```bash
node -e "const fs=require('fs');const t=fs.readFileSync('CLAUDE.md','utf8').replace(/\r\n/g,'\n').trim();console.log('CLAUDE.md:',t==='@AGENTS.md'?'ENTRY_OK':'ENTRY_DRIFT '+JSON.stringify(t.slice(0,100)));console.log('component-construction.md:',fs.existsSync('.claude/rules/component-construction.md')?'OK':'MISSING')"
```

两项都应为 `ENTRY_OK` / `OK`。出现 `ENTRY_DRIFT` 说明有人往 `CLAUDE.md`
写了内容，把内容搬回本文件后重新削成纯指针；出现 `MISSING`
说明 §4 的组件规范指针已断。每次改入口文件、每批提交前各跑一次；将来接入 CI 时直接复用这条命令。

## 1. 仓的定位与边界

- Haame CRM 后台的 React 19 + Vite 6 +
  TypeScript 重写；旧版 RuoYi/Thymeleaf 页面是**规格基线**，不在本仓。
- 本仓是知识库（crm-knowledge）的**外挂消费者**：KB 每轮经 kb-sync 单向追加
  `docs/react-feature-drift-analysis.md`
  等漂移文档，**只改文件不提交**，由本仓维护者自行提交。
- **CRM 后端源仓（`D:/projects/CRM`）只读**：不 commit、不改工作区、不 push；本地与远程有差异一律以远程为准。
- 默认**不自动 commit / push**；写完只报 `git status`。husky
  `pre-commit`（lint-staged + `tsc --noEmit`）会改写暂存文件 ⇒
  **提交后须复跑判卷**。

## 2. 命令

| 命令                                                                      | 用途                                                                             |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `pnpm dev`                                                                | 启动 dev server (Vite)                                                           |
| `pnpm build`                                                              | `tsc -b` + Vite 生产构建                                                         |
| `pnpm lint` / `pnpm typecheck`                                            | ESLint / 仅 TypeScript 检查（`tsc --noEmit`）                                    |
| `pnpm format:fix` / `pnpm format:check`                                   | Prettier + ESLint 自动修复 / 格式检查                                            |
| `pnpm test` / `pnpm test:watch`                                           | vitest 全量 / 日常监听                                                           |
| `pnpm test:coverage`                                                      | 覆盖率报告（**不设门槛、不做门禁**）                                             |
| `pnpm test:contract`                                                      | 契约层：`src/test/contract/endpoints.test.ts`                                    |
| `pnpm gen:api-contract`                                                   | 从 atlas 生成 `src/test/contract/admin-paths.json`（**生成物，不改生成物换绿**） |
| `node scripts/verify-test-batch.mjs --config scripts/verify-<batch>.json` | 批次判卷唯一权威                                                                 |

## 3. 技术栈与架构

- React + TypeScript + Vite；TanStack Query 管服务端状态，React Router
  DOM 管路由。
- Radix UI + Tailwind CSS + shadcn/ui（见 `components.json`）；React Hook Form +
  Zod 管表单；i18next 管 i18n（en/zh，locales 在 `src/locales/`）。
- `src/api/client.ts` — `fetchWithAuth` wrapper；base URL 是
  `/api`（由 Vite 代理）。
- `src/api/hooks/` — React Query hooks，按域组织；`src/pages/`
  — 页面组件，按域组织。
- `src/routes/` — 按域拆分的路由定义，在 `index.tsx` 汇总；`src/components/`
  — 共享 UI 组件；`src/lib/utils.ts` — `cn()` 等工具。

## 4. 编码约定与组件构造（所有 agent 必读）

- 认证用 session cookie，不是 token（忽略 localStorage 里的
  `authToken`，那是遗留）。
- 所有 i18n 文案走 i18next key（如
  `t('common.enable')`），禁止硬编码文字；注释用中文。
- 用 `src/lib/utils.ts` 的 `cn()` 合并 className；新 API hook 放
  `src/api/hooks/<domain>/`。
- ⭐ **组件构造规范的唯一权威是
  `.claude/rules/component-construction.md`（约 270 行）**：表单（Zod +
  RrhForm + `src/components/form/` 封装组件）、表格（`useColumnVisibility` +
  `DataTable` + `TableContentWrapper`）、页面布局、弹窗/抽屉（RrhDialog /
  RrhDrawer / RrhDropdown）、路由跳转与分页约定都在里面。
  **任何 agent 在构造页面、表单、表格、弹窗前必须先读取该文件全文。** 目录名带
  `.claude` 只表示 Claude
  Code 会**自动**加载它，不代表其他 agent 可以跳过——非 Claude agent 不会自动加载
  `.claude/rules/`，必须按本条主动读。
  **不把它的内容复制进本文件**（引用不复制，双副本必然漂移）。

## 5. 测试基建（运行事实，以配置和代码为准）

- `vitest.config.ts` 双 project：**`.test.ts` → node（unit
  / 契约）**、**`.test.tsx` →
  jsdom（RTL 组件集成）**；根级不设 include，环境归属完全由 projects 决定。
  `docs/react-test-plan.md`
  是**现行测试体系方案**（分层 / 落点 / 覆盖推进 / 方法论），不是判卷依据；运行事实冲突时**以
  `vitest.config.ts` + `package.json` 为准**，批次判卷以本批
  `scripts/verify-<batch>.json` 为准。
- 统一入口：`src/test/setup.ts`、`src/test/msw/server.ts`、`src/test/utils/render.tsx`（`renderWithProviders`）。
- 离线口径：**测试里不打真实网络**；用 MSW v2 拦 `fetch`，不直接 mock
  `fetch`（会绕过 `client.ts` 的 flatten / 401 / redirect 逻辑）。
- 契约层：`endpoints.test.ts` + `allowlist.ts` + `admin-paths.json`，oracle =
  atlas 快照。白名单到期只允许**收口删条目或人审延期**，不改断言 / 调用点换绿（C5）；skip 项不静默丢弃、不可被白名单吞。
- 非目标（`react-test-plan.md §3`）：不做全量页面 E2E、不做视觉 / 整页快照、不做后端集成测试、不设覆盖率门槛。
- ⭐ **GOLDEN 参照物（2026-12-09
  / 整理 #4）**：以下三份是 few-shot 标准件，头注带
  `GOLDEN-REF`，写新用例前先照它们的形状，不要另创写法（纪律仍以 §6 为准，此处不复制）：
  `src/lib/validators.test.ts`（unit / node 纯函数）、
  `src/pages/setting/promotion/spread-links/SpreadLinksPage.test.tsx`（dom /
  integration，MSW + RWP）、
  `src/pages/setting/promotion/perm-package/PermPackageDialog.test.tsx`（复杂 dom
  / integration，请求计数 + 负向行为）。对账判据
  `scripts/verify-golden.json`（V10 追溯 + 3 组变异，实跑 14/14 PASS）。三份的
  `kb_ref` /
  caseId 尚未回填（C1=A 已定通道，正式补引用须按 §7 走 dry-run + 正式编号），
  **不得自行编 ID 补引用**。
- ⭐ **全量门禁（2026-12-09 / 整理 #6）**：`scripts/verify-style.json`
  从 golden 派生， `newTestFiles` / `forbiddenScanFiles`
  覆盖**全部 15 个**存量用例（判据脚本一字未改）。 `requiredSnippets`
  分层：只给 8 个确认走 `renderWithProviders` 的 `.tsx` 要求统一入口；
  `client.flatten.test.tsx`、`useHasPerm.test.tsx` 是刻意例外，5 个 `.ts`
  属 node
  project 不渲染——**禁止一刀切把合规用例「修」成红，也禁止后来者删掉例外**。⭐ 方案 B 后该 JSON
  **已入库为共享判据**（删掉本机 HEAD / pnpm / 状态行 /
  lint 告警数，判据值一字未动）：默认命令 `--config scripts/verify-style.json`
  零配置可跑；只有开新批次才照 §6 第 1 条复制改差值， **本机无上批时**从
  `docs/VERIFY-BATCH-TEMPLATE.json` 起步（§0 有本机产物口径，裁定与回归卡见
  `docs/DECISION-VERIFY-OPTIONAL-FIELDS.md`）。
- ⭐
  **新增用例的入口 SOP（2026-12-09）**：`docs/ADDING-TEST-CASES.md`（一套主干 + 有卡 / 无卡两入口）、
  `docs/NO-CARD-CASE-LEDGER.md`（无卡用例台账）。**存量用例全部无 `kb_ref` /
  caseId，是合规默认态，不是欠账**；流程正文以手册为准，本文件只挂指针（§0 引用不复制）。

## 6. 写用例 / 改判据的不可协商纪律

> **新增用例分流（引用不复制，全文见
> `docs/ADDING-TEST-CASES.md`）**：开工先判该模块有没有落在
> `crm-e2e/test-cases-vitest/<module>/` 的**正式描述层卡**（`status` 非 draft /
> blocked、真 C-ID；隔离草案不算）。有卡走路径 A（验真 + 只取「测什么」+ 单向对账），无卡走路径 B（边界来源白名单 + 证据必填），
> **两条共用下面同一套主干与同一门禁，标准不因无卡而降低**。⭐ **`kb_ref` /
> caseId 是非阻断项**（与 `testid`
> 同级）：不填不停机、不自编 ID、不给 admin 门禁加「必须有
> `kb_ref`」规则；无卡用例不回流 KB（`docs/ADDING-TEST-CASES.md §5` 裁定 A）。
>
> ⭐ **项目级编排 skill（2026-12-09，使用者口径：agent 无关、随项目流转）**：
> `.agents/skills/admin-add-testcase/SKILL.md`
> 是**主本**（跨 agent 通用位置、随仓库分发）， `.claude/skills/` 下是给 Claude
> Code 的**逐字副本**（它只扫描该路径，两者 md5 须一致）。
> **不建用户级副本**——它随人走且只对单一工具生效。skill 只是快捷方式、**不是新真源**：不扫描 skill 目录的 agent 按本手册执行即等效触发；改 skill 时同步双副本。

> ⭐ **测试准入判据（2026-12-10 使用者拍板，全文
> `docs/ADDING-TEST-CASES.md §1.0`）**：
> **「测 / 不测」是开工第一道显式拍板项，先于有卡 / 无卡分流**；禁止按仓内用例文化氛围推断——本手册没有任何一行要求功能修复必须配用例。**必测**：新增 / 修改逻辑分支、跨系统契约（字典 key
> / 端点载荷 / 权限标识）、有缺陷前科的行为、复杂函数首次覆盖；**轻量（1~2 条）**：必测点极小且无分支，只锁风险最高一个锚点；
> **默认不测**：纯 i18n 条目、纯样式、无逻辑的展示映射补条目（漂移复核轮兜底）。
> **对称性不是理由**：同改 N 页只测 1 个锚点，其余写「同构不另测」。裁定「不测」即收工并在回执登记依据；裁定要测才走下方分流。断言级新增（零实现分支改动）可走门禁快档
> `--skip-mutations`，红→绿证明义务不减（细则见 §1.0 同文件 §2）。

1. **每批流程**：读 `REACT-TEST-INFRA-CHECKLIST.md §0/§3` +
   `TASK-CARD-TEMPLATE.md` + 本批 `verify-<batch>.json` + 覆盖表，按模板 §1.3 的
   **12 行指令**执行；**门禁直接跑入库共享判据
   `scripts/verify-style.json`（零本机配置）**，只有开新批次才 = 复制上批 JSON 改差值，**不写新执行单**。分工：人定契约 / 机器判卷 / 执行者写用例 / 回执只填机器判不了的三样；人不逐格复核回执，只看 exit
   code + 裁定披露。
   **新增用例一律走本流程**；绕过任务卡直接补缺陷代码，是存量漂移的头号来源（见 §9 盘点结论）。
2. **oracle
   = 当前实现的可观测输出**（`TASK-CARD-TEMPLATE.md:41`），不是旧版模板 / 产品口径；回执写「输入 → 期望 → 实现文件:行号」，**禁止编**（R-8）。
3. 每个 `test` 带 `// assert:`
   追溯注释（判卷脚本会扫）；断言必须**可证伪**，不许写「值变了 / 响应 != 旧值」这类恒真式。
   **追溯完整性以 `scripts/verify-style.json`
   门禁的 V10 为准**（逐 expect 扫全部存量用例），只读扫描只作预检、不代替 exit
   code；判卷范围见该 JSON 的 `newTestFiles` / `forbiddenScanFiles`。
4. **绿必须能被改红**：变异走「改实现 → 红 → 还原 → 绿 → `git diff`
   为空」闭环；判据变更须「单独放行 + 回归卡 + 变异红→绿」。
5. **边界只增不减**；不为成本削边界、不重命名存量 ID、不批量重写存量用例、不改断言 / 调用点换绿；撞到环境或口径问题**停机回报**，不自裁事实、不猜业务口径。
6. `testid` **从不是阻断项**：先有用例再补 testid（见
   `docs/testids.md`）；动态列表用 `getAllByTestId` / `within(row)`。
7. 存量 15 个用例来自 P0/P1/P2/P3b/P3c 多批及 CAP-32154 缺陷补齐、风格未统一；治理口径 =
   **新增从严、存量按模块增量收敛**。

## 7. 与 KB / crm-e2e 的关系（已裁定口径 + 仍停机项，别自行对齐）

- KB 是**上游事实源，不是运行时依赖**：边界 / 配置 key / `kb_ref`
  只能以**生成物快照**进本仓（仿 `gen-api-contract.mjs` 模式），带
  `generatedFrom`；**不许在测试里读 KB 绝对路径**。
- **保鲜期分工（2026-12-09
  / 整理 #7 裁定 A）**：`src/test/contract/admin-paths.json` 的 `generatedFrom`
  已有 `atlasVersion` / `sourceCommits`（含 `knowledgeBase@` +
  `crmAdminReact@`）/ `generatedAt`。本仓 `endpoints.test.ts`
  **只验来源字段齐全 + 时间戳可解析**（P2 契约断言 `快照结构完整` 内），
  **不复制天数阈值、不判 stale**；`stale` / `ageDays` / `thresholdDays` 归 KB 侧
  `scripts/atlas-check.mjs`（KB 红线 1：每次 KB 更新同步、最少一周一次，周更后重生快照并人审差异）。理由：§7「两边不互相判卷、跨层套用 = 假红」；且天数阈值会让本仓日常
  `pnpm test`
  随日历自动变红，把「上游该周更」误报成「本仓代码坏了」。**快照过期 = 回 KB 走周更，不许改
  `admin-paths.json` 换绿**（C5）。
- `kb_ref`
  单向指向 KB 功能卡。KB 管业务口径与事实层，本仓管实现规格与执行层形状；**两边不互相判卷**——KB 侧 E/F/X/R 门禁按 target 分流，跨层套用 = 假红。
- ✅ **已裁定并接通（2026-12-09，C1 / C2 / C3 全 A）**：裁定记录与执行回执见
  `D:/projects/crm-knowledge/docs/DECISION-REQUEST-REACT-ADMIN.md`。
  - **C1=A · 通道形状**：KB **只推描述层 `case.md` + 边界清单**（真实
    `kb_ref`、`target` 语义标签、业务口径 / 配置 key
    / 端点 / 字段 / 状态分支），**不写断言、不写 oracle、不写执行层 spec**；执行层由本仓按 §6 任务卡 +
    `verify-<batch>.json` 自产。这是 Q-A/B「推成品」在 React 后台语境的
    **限定解释**，不是推翻（KB `kb-testcase/SKILL.md` 末节「React 后台例外」）。
  - **C2=A · 不扩判据**：KB 侧 `ROUTING.md §3`
    只追加例外行与映射说明，**F1–F5 不扩**、本仓不新增跨仓判据；两边不互相判卷，跨层套用 = 假红。将来纳管 F 组须**另拍**
    「单独放行 + 回归卡 + 变异红→绿」。
  - **C3=A · target 映射**：`case.md`
    三分作语义标签，落点映射到现有双 project（见 §5 与
    `docs/TASK-CARD-TEMPLATE.md §6`）：`unit → *.test.ts / unit (node)`；
    `component + integration → *.test.tsx / dom (jsdom)`。差异只在 oracle 与 MSW 用法，
    **不改文件名后缀、不重排 15 个存量用例、不改 `vitest.config.ts`**。
  - **对账**：caseId / `kb_ref` ↔ 本仓用例头注**单向引用**；`kb_ref`
    必须来自 KB 真实功能卡 id， **不得自编 caseId 或虚构
    `C-M<n>-<nn>`**；正式编号按 `ID-CONTRACT.md §3` 从未占用槽位递增。
  - ⚠️ **仍停机**：描述层卡正式落 crm-e2e `test-cases-vitest/<module>/`
    属**跨库写入**，须先出 dry-run 清单经人确认并单独放行；本条**不构成跨库写入授权**，也不允许在测试里读 KB 绝对路径。首个试点留痕（KB
    `sources/testcases/react-admin-spread-links-2026-12-09/`）是**隔离草案，归档 ≠ 放行**。
- e2e 唯一消费方是外置
  `crm-e2e`（Playwright），本仓不留 Playwright 代码。后台配置改动类实跑须按 KB 红线 9：**接口自动化 + 进用例前读一次的运行时快照还原、不许人值守**，且须单独开测窗口放行，不得提前改配置 / 发写请求。

## 8. 无人值守 / 夜间任务协议

长时间任务（尤其夜间免费时段）执行时必须遵守：

1. 断点落盘：每完成一个可验证的步骤，更新
   `TASK_STATE.md`（当前状态/断点/下一步）并 git commit（小步快提交）。
2. 心跳：执行期间把当前时间写入
   `.zcode/night/LOCK`（每完成一个主要步骤至少一次），供定时班车判断是否有活跃运行。
3. 禁用子代理（Agent/Task 工具）：夜间供应商限流，并行请求会高频触发「系统繁忙」。
4. 遇到「系统繁忙，请切换模型」等报错属供应商临时故障：不要改变计划、不要空转重试；Stop 钩子会自动退避续跑；若最终仍被中断，下一班定时任务会从
   `TASK_STATE.md` 接续。
5. 全部完成时：把 `TASK_STATE.md` 的当前状态改为
   `MISSION_COMPLETE`，并创建空文件 `.zcode/night/MISSION_DONE`。
6. 夜间无人在场：不要向用户提问。如必须人工决策，写入 `TASK_STATE.md`
   的「待人工决策」一节，然后继续能做的部分。

## 9. 已知漂移与挂账（别当权威）

- `docs/react-test-plan.md`（2026-12-09 整理）已是现行方案，分层 / 选型 / 目录 / 配置与命令均按运行事实写。**§3
  / §8（含 #1–#10 编号）/ §16 的节号与内容锚点保持稳定**，供
  `vitest.config.ts`、`src/test/**`
  及用例头注引用；后续整理**不要重排节号**（这些代码文件在 `verify-style.json`
  的 `mustNotChange` 里，改注释会判红）。
- **存量用例盘点结论（2026-12-09，已订正）**：
  - #3 按「文件里有没有 `// assert:`」盘点得 12 有 /
    3 无，3 个无追溯的全部是绕过 P 批次任务卡、由 CAP-32154 缺陷补齐直接产出的。结论仍成立：**漂移来自「有没有走任务卡 / 门禁」，不是谁写的**。
  - ⚠️ **#5 逐 expect 追溯扫描订正**：断链实为 **4 个文件**——除上述 3 个外，
    `CrmUserSpreadPage.test.tsx` 还有两处 `waitFor` 前置守卫缺
    `// assert:`（该文件本身有 7 条 assert，文件级盘点看不出来）。⇒ 判定追溯完整性必须**按 expect 逐条扫**，不能只看文件有没有注释。
  - ✅ **#5 已补齐**：15 个文件 / 231 个 expect 全部可追溯（142 条
    `// assert:`）；只加注释，断言语义 / 边界 / 存量 ID 全未动。
- **三处「伪漂移」订正（别照 #3 旧盘点动手）**：① MSW handler 就地 `server.use`
  是 P3b 任务卡 §0 的裁定，`react-test-plan.md §6` 的现行目录约定也不设
  `msw/handlers/`， **不做归位**。② `useHasPerm.test.tsx` 用原生 `render`
  是刻意选择（纯 hook，不需要 QueryClient / Router / i18n）。③
  `client.flatten.test.tsx` 用 `.tsx` 是 P1 拍板 B 需要 jsdom 提供 base URL。
- **GOLDEN 标准件**见 §5，判据 `scripts/verify-golden.json`（实跑 14/14
  PASS、3 组变异红→绿）；其 `baselineStatus`
  随工作区状态人审刷新，**判据值不随之改动**。
- ✅ **#6 全量纳管（2026-12-09）**：`scripts/verify-style.json` 实跑 14/14
  PASS；判据自身回归卡「删 1 条 `// assert:` → V10 判红且整门 exit=1
  → 还原 → 绿」同一 shell 内 md5 + `git diff`
  双校验零残留。⇒ 追溯完整性此后**靠 exit code**，不靠人跑只读扫描。
- ✅ **#7 收窄版（2026-12-09，裁定 A）**：原 todo 的 `case.md ↔ spec`
  完整性**在 admin 仓无对象** （零 `case.md` / 零覆盖率文档；判据实为
  `crm-e2e/scripts/check-completeness.mjs`），且依赖 §7 未接通的 KB 消费通道 ⇒
  **移到 #8 之后**，不在本仓造空判据。本轮只补 `endpoints.test.ts`
  快照来源断言（3 expect / 2 条 `// assert:`）； **判据 JSON 零改动**——#6 已把
  `endpoints.test.ts` 全量纳入 `newTestFiles` /
  `forbiddenScanFiles`，新断言自动落在 V10 追溯扫描内，这正是全量纳管的收益，无需再复制一份 JSON 改差值。
- ✅ **#8 三项跨仓裁定（2026-12-09，C1 / C2 /
  C3 全 A）**：C1 只推描述层（Q-A/B 限定解释）、C2 只写映射规则不扩 F 组、C3 三分标签映射到现有双 project。KB 侧
  `kb-testcase/SKILL.md` 与 `ROUTING.md` 的 `.agents/` / `.claude/`
  双副本已同步（md5 一致）；本仓 §7 删停机项、任务卡模板 §6 加映射表、三份 golden 头注订正「待拍板」措辞。
  **判据脚本与 `verify-*.json` 零改动**；正式跨库补卡仍须 dry-run 确认。裁定记录
  `D:/projects/crm-knowledge/docs/DECISION-REQUEST-REACT-ADMIN.md`，试点留痕 KB
  `sources/testcases/react-admin-spread-links-2026-12-09/`（归档 ≠ 放行）。
- **spec
  coding（规范驱动开发）已决定延后**：动机登记为「旧版 RuoYi 代码对前端不友好，需要人可读的查阅物」；将来以「旧版代码导航索引 / 只读派生物」满足，**不做规格源、不造第二份 oracle**。
- 团队协作口径：规范只对新增生效，存量按「重构到哪个模块收哪个模块」推进；开放多人前先确保门禁能独立判卷 + 仓内入口已挂指针（见 §0）。
- ✅ **新增用例 SOP 落地（2026-12-09）**：`docs/ADDING-TEST-CASES.md` +
  `docs/NO-CARD-CASE-LEDGER.md`。四项裁定：**一套主干 + 两个入口**（不做两套 SOP）、**`kb_ref`
  / caseId 非阻断项**（无卡是默认态）、
  **反向同步默认不回流**（选项 A：仓内台账；回流事实增量须显式立项走
  `/kb-correction`）、 **卡级 / 全限定 `kb_ref`
  适用域定死**（卡级只进 admin 头注与 KB 隔离草案，正式 case.md 须全限定键，否则 F6 假红）。
  **判据规则零改动**：`verify-style.json` 只按状态行刷新先例更新
  `allowedNewStatus` + `_comment`， `expected` / `assertMaxDistance` /
  `forbiddenPatterns` / `mutations` / `requiredSnippets` / `mustNotChange`
  一字未动； `CLAUDE.md` 未动、KB 侧只加一句回流口径。
- ✅ **项目级 skill
  `admin-add-testcase`（2026-12-09，使用者纠正落地位置）**：使用者口径「agent 无关、能随项目流转，不应该绑死在某个 agent 上，所有 agent 都能读到和使用」⇒
  **否决用户级 `~/.workbuddy/skills/`**（随人走、只对单一工具生效）。主本落本仓
  `.agents/skills/admin-add-testcase/SKILL.md`（跨 agent 通用位置、随 git 分发），逐字副本落
  `.claude/skills/`（Claude Code 只扫描该路径），md5 一致；
  `.agents/skills/README.md`
  记录双副本纪律与「skill 只是快捷方式、完整流程以仓内文档为准」。
  **SKILL.md 只写编排 + 指针 + 硬停机清单**，流程全文仍在
  `docs/ADDING-TEST-CASES.md`（唯一真源），不新增真源、不改判据规则。⚠️
  **代价如实登记**：WorkBuddy 侧不会自动触发该 skill，靠 `AGENTS.md §6`
  指针主动读取；若将来要自动触发，须另加 `.workbuddy/skills/`
  的指针壳（派生物，本轮不做，不新增第三份副本）。V8 新增 `??|.agents/` /
  `??|.claude/skills/` 两条状态行，按状态行刷新先例更新 `allowedNewStatus`。
- ✅ **单仓可用口径 +
  skill 双副本纪律显式化（2026-12-09）**：使用者问「第 0 步分流引用外部库，是否意味着必须持有 crm-e2e 仓」⇒ 核对判定为**软探测依赖**：`verify-test-batch.mjs`
  / `verify-style.json` **零跨仓路径**，执行期素材（三份 GOLDEN
  / 任务卡模板 / 台账 / 漂移清单 / 契约快照 / 判卷配置）全在本仓；正式卡 9 张全在
  `spread-promotion` 一个模块，15 个存量用例全无 `kb_ref` 仍 14/14 PASS
  ⇒ 仓缺席 ≡ 无正式卡 → 路径 B（默认态），不停机、不降门禁。已在
  `SKILL.md §0 / §2 / §4` 与 `docs/ADDING-TEST-CASES.md §1 / §7` 写明降级口径与
  `REPO_UNAVAILABLE` 回执登记，`sync/repos.env`
  改为「有则解析、无则跳过」。**§0 唯一真源声明新增一条动作纪律**（改 skill 主本必须同步
  `.claude` 副本 + md5，全文在 `.agents/skills/README.md`
  引用不复制）：纪律原已存在三处（§6 引言 / README /
  SKILL.md 头部），故**不复制第四份全文、不重排 §6 条号**（§6 第 4 条被判卷基线引用），只补入口的动作化指针。判据零改动；本轮无新文件 ⇒
  `allowedNewStatus` 无需刷新。
- ✅
  **方案 B：判据环境指纹可选化 + 共享判据入库（2026-12-10，拍板单 B1 已裁定）**：使用者「提交 commit，然后开始方案 b」=
  `§6 第 4 条` 的单独放行。根因 = `verify-test-batch.mjs` 把本机 HEAD /
  pnpm 版本 / `git status` 终态 / lint 告警数当**必填**判据，提交 `26957c1`
  后实测 12/14（V7 `head=26957c1 expected=088482c`、V8 `removed=7`）。裁定
  **B**：四个字段改「填则严格校验、不填则跳过等值、**但保留副作用检测**」；`scripts/verify-style.json`
  删五个本机字段后经 `.gitignore` 例外 `!scripts/verify-style.json`
  **入库共用**，clone 后零配置可跑。V2 / V3 / V4 / V5 的 exit+errors / V9 / V10
  / V11、3 组变异、`head === beforeHead`、V8 `unexpected===0`
  **全部保留**；判据值（`expected` 其余 / `mutations` / `mustNotChange` /
  `newTestFiles` / `requiredSnippets` 等）一字未动，历史 `verify-p1/p2/p3b`
  行为不变。`docs/DECISION-VERIFY-OPTIONAL-FIELDS.md` 存拍板单 +
  R1–R6 回归卡 + 变异闭环 + 复核命令；**归档 ≠ 放行**：B 轮默认不 commit /
  push，`develop` behind 9 未处理。
- ⚠️ **V10-01 立案（2026-12-10，口径待裁定）**：使用者裁定方案 ① ⇒
  `git pull --rebase origin develop`
  同步远程 11 提交（40 文件 2819+/280-），本地 4 提交重放为 `4bf601e` /
  `d2d7a30` / `ccd058e` / `e561b1e`； `git push origin develop` =
  `04dae54..e561b1e`，push 后 `0/0`。 **同步后判卷 13/14**：远程 `44cfbac` /
  `93cdc9b` 改动 `CrmUserSpreadPage.test.tsx` 与
  `PermPackageDialog.test.tsx`，新增 26 个无 `// assert:` 追溯的 expect ⇒
  V10-static 判红；其余 13 项全绿（V2
  `files=16/15 tests=130/98`、3 组变异仍红→绿），**判据一字未变**。根因 = 方案 B 只解决本机环境指纹，未解决「固定
  `newTestFiles` 清单被后续批次改动」。证据 / 后续选项 / 边界见
  `docs/DECISION-V10-BASELINE-DRIFT.md`；口径未裁定前
  **不改判据、不改测试文件、不塞白名单**。订正上条：方案 B 的「归档 ≠ 放行 /
  behind 9 未处理」已于本轮消解（B 已 push，develop `0/0`）。⚠️ **2026-12-10
  13:43 订正**：使用者「按照现在的标准，把这些会触发红线的东西修复一下」⇒裁定**不改判据、不减边界**，只给 26 个断链 expect 补
  `// assert:`（2 文件 **16 行纯插入**、零断言 / 调用点改动，12-09
  #5 先例）。全量判卷 **14/14 PASS**、3 组变异红→绿；变异闭环「删 1 条注释 →
  V10 判红 `exit 1` → 备份还原 → `11/11 exit 0`」+ md5 / `git diff`
  双校验零残留 ⇒ 注释被门禁真实看见。
  **补齐只消灭历史断链**：今后新增无注释 expect 仍会判红（现行标准生效），跨批次口径缺口仍挂账（A/B/C 待裁定，D 红线 4 排除）。回执见
  `docs/DECISION-V10-BASELINE-DRIFT.md §十一`。
- ⚠️ **MUT-G1 判据失配已按 ① 放行（2026-12-10）**：远程 `5101e36` 把
  `validators.ts` 字面量换成常量 ⇒ `verify-style.json:125` 的 `find`
  命中 0 次、判卷 13/14，与 `// assert:`
  无关（V10 仍 PASS）。使用者裁定选项 ①「只对齐 G1（推荐）」：`find` / `replace`
  机械对齐到
  `PASSWORD_MAX_LENGTH = 20/21`（保真、不减边界、不改断言 / 实现 / 调用点），回归卡「改坏 find
  → 13/14 判红 → 还原 → 14/14 判绿」+ md5 / `git diff` 零残留，G1 变异仍
  `red=1 failed=1/1 green=0`。同轮按「修远程代码不合规」给 2 个未纳管测试文件补 16 行
  `// assert:`（41 个断链、纯插入），仓外临时判据副本下门禁闭环「删 1 条 →
  V10 判红 10/11 → 还原 11/11」。 **两文件仍未纳入
  `newTestFiles`**（① 口径），V10-01 跨批次口径 A/B/C 仍挂账。回执见
  `docs/DECISION-V10-BASELINE-DRIFT.md §十二 / §十三`。
- ✅
  **测试准入判据 + 门禁快档落地（2026-12-10，CAP-32158 复盘）**：使用者问「简单需求也自动生成用例，投入产出比何在」⇒ 复盘认定「测 / 不测」此前是**隐式决策**（本手册无任何一行强制功能修复配用例，agent 按文档重心 + 同族工单先例涌现推断），且该批 5 条用例中仅字典 key 断言有真实回归向量，用例计算耗时 30 秒而治理固定开销 20 分钟（变异段 = 每组 2 次全量 suite）。拍板三条：①
  **准入判据显式化**（必测 / 轻量 / 默认不测三档，测不测为开工显式拍板项、禁止氛围推断，对称性不是理由）→ 全文落
  `ADDING-TEST-CASES.md §1.0` + 本文件 §6 紧凑版 + 覆盖表说明（`TASK-CARD-TEMPLATE.md §1.1`）；②
  **断言级新增（零实现分支改动）可走快档
  `--skip-mutations`**，红→绿义务以「删 1 条 `// assert:`
  判 V10 红 → 还原绿」回归卡先例履行，锁定新实现行为时变异义务不减（人工 md5 +
  diff 留痕亦可，12-10 订正先例）→ 落 `ADDING-TEST-CASES.md §2`；③
  skill 双副本同步（§2 编排表加步骤 -1 准入行，md5 一致）。**判据脚本与
  `verify-style.json` 零改动**，不改 exit
  code 权威。CAP-32158 已产出的 5 条用例按新判据属「超配但已付价」，**不回删**（台账 #16/#17 留痕即可），下一工单起按新判据执行。
