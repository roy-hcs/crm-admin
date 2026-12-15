# TEST-CONVENTIONS — crm-admin 测试规范（唯一真源）

> 本文件是测试基建运行事实与「写用例 / 改判据」纪律的**唯一全文真源**（2026-12-14 自 AGENTS.md 旧 §5
> / §6 / §7 迁入）。 `AGENTS.md`
> 只挂指针，不复制本文正文；历史裁定与订正记录归档
> `docs/DECISION-LOG.md`（非现行规则，需要溯源时查阅）。
> **节号稳定承诺**：本文 §1 / §2 /
> §3 节号与 §2 条目 1–7 编号供下游文档与判据注释引用（仿 `react-test-plan.md`
> 先例），后续整理不要重排。新增用例的操作分流 SOP 在
> `docs/ADDING-TEST-CASES.md`（本文立纪律，不重复流程）。

## 1. 测试基建（运行事实，以配置和代码为准）

- `vitest.config.ts` 双 project：**`.test.ts` → node（unit
  / 契约）**、**`.test.tsx` →
  jsdom（RTL 组件集成）**；根级不设 include，环境归属完全由 projects 决定。
  `docs/react-test-plan.md`
  是**现行测试体系方案**（分层 / 落点 / 覆盖推进 / 方法论），不是判卷依据；运行事实冲突时**以
  `vitest.config.ts` + `package.json` 为准**，批次判卷以本批
  `scripts/verify-<batch>.json` 为准。react-test-plan 的 **§3 /
  §8（含 #1–#10 编号）/ §16 节号与内容锚点保持稳定**，供
  `vitest.config.ts`、`src/test/**`
  及用例头注引用，后续整理不要重排节号（这些代码文件在 `verify-style.json` 的
  `mustNotChange` 里，改注释会判红）。
- 统一入口：`src/test/setup.ts`、`src/test/msw/server.ts`、`src/test/utils/render.tsx`（`renderWithProviders`）。
- 离线口径：**测试里不打真实网络**；用 MSW v2 拦 `fetch`，不直接 mock
  `fetch`（会绕过 `client.ts` 的 flatten / 401 / redirect 逻辑）。
- 契约层：`endpoints.test.ts` + `allowlist.ts` + `admin-paths.json`，oracle =
  atlas 快照。白名单到期只允许**收口删条目或人审延期**，不改断言 / 调用点换绿（C5）；skip 项不静默丢弃、不可被白名单吞。
- 非目标（`react-test-plan.md §3`）：不做全量页面 E2E、不做视觉 / 整页快照、不做后端集成测试、不设覆盖率门槛。
- **GOLDEN 参照物**：以下三份是 few-shot 标准件，头注带
  `GOLDEN-REF`，写新用例前先照它们的形状，不要另创写法（纪律仍以 §2 为准，此处不复制）：
  `src/lib/validators.test.ts`（unit / node 纯函数）、
  `src/pages/setting/promotion/spread-links/SpreadLinksPage.test.tsx`（dom /
  integration，MSW + RWP）、
  `src/pages/setting/promotion/perm-package/PermPackageDialog.test.tsx`（复杂 dom
  / integration，请求计数 + 负向行为）。对账判据
  `scripts/verify-golden.json`（V10 追溯 + 3 组变异，实跑 14/14 PASS；其
  `baselineStatus` 随工作区状态人审刷新，**判据值不随之改动**）。三份的 `kb_ref`
  /
  caseId 尚未回填（C1=A 已定通道，正式补引用须按 §3 走 dry-run + 正式编号），**不得自行编 ID 补引用**。
- **全量门禁**：`scripts/verify-style.json` 从 golden 派生，`newTestFiles` /
  `forbiddenScanFiles` 覆盖全部存量用例（判据脚本一字未改）。`requiredSnippets`
  分层：只给确认走 `renderWithProviders` 的 `.tsx` 要求统一入口，5 个 `.ts`
  属 node project 不渲染。方案 B 后该 JSON **已入库为共享判据**（删掉本机 HEAD /
  pnpm / 状态行 / lint 告警数，判据值一字未动）：默认命令
  `--config scripts/verify-style.json`
  零配置可跑；只有开新批次才照 §2 第 1 条复制改差值，**本机无上批时**从
  `docs/VERIFY-BATCH-TEMPLATE.json`
  起步（本机产物口径见 AGENTS.md 唯一真源声明，裁定与回归卡见
  `docs/DECISION-VERIFY-OPTIONAL-FIELDS.md`）。
- **运行分层（什么时候跑哪些，2026-12-14 定）**：日常开发 = `pnpm test:watch`
  定向文件，或
  `pnpm test:related <改动的源文件>`（vitest 按导入关系反查受影响用例，不用记哪个测试覆盖哪个文件）；提交前 =
  husky pre-commit（lint-staged + tsc）+ 提交人自跑
  `pnpm test:related`；**批次收口 = 全量门禁**（`--config scripts/verify-style.json`，含 3 组变异，唯一重场景；断言级新增可走快档
  `--skip-mutations`）；上游变更后 = kb-sync 周更 → `pnpm gen:api-contract` →
  `pnpm test:contract`。另有单层命令 `pnpm test:unit` /
  `pnpm test:dom`。**不要求始终全量跑**；分层只影响「跑多少」，不影响「判多严」——批次收口全量门禁的exit
  code 仍是唯一验收口径。
- **刻意例外（伪漂移订正，别照旧盘点动手）**：① MSW handler 就地 `server.use`
  是 P3b 任务卡 §0 的裁定，`react-test-plan.md §6` 的现行目录约定也不设
  `msw/handlers/`，**不做归位**；② `useHasPerm.test.tsx` 用原生 `render`
  是刻意选择（纯 hook，不需要 QueryClient / Router / i18n）；③
  `client.flatten.test.tsx` 用 `.tsx` 是 P1 拍板 B 需要 jsdom 提供 base
  URL。**禁止一刀切把合规用例「修」成红，也禁止后来者删掉例外。**
- **工具链与交付边界（原执行清单红线 R-10 / R-11 /
  §6 第 7 条，2026-12-14 吸收）**：不改 pnpm 全局配置、不用
  `--no-frozen-lockfile`、不手动删 `node_modules`、不 `CI=true` 重建、不改
  `pnpm-lock.yaml`；`packageManager`
  一次性写入授权已用掉（A6 闭环）。工具链异常 = **停机回报**，不把 `pnpm`
  包装层 exit
  1 当「基线本来是红的」。**L1~L3 绿 ≠ 浏览器可用**：浏览器验收被 A1（测试环境 / 种子数据，挂账见
  `docs/DECISION-LOG.md`）阻塞时，交付说明必须如实标注「未在浏览器验证」，不得声称已通过。
- **新增用例的入口 SOP**：`docs/ADDING-TEST-CASES.md`（一套主干 + 有卡 / 无卡两入口）、`docs/NO-CARD-CASE-LEDGER.md`（无卡用例台账）。**存量用例全部无
  `kb_ref` /
  caseId，是合规默认态，不是欠账**；流程正文以手册为准，本节只挂指针。

## 2. 写用例 / 改判据的不可协商纪律

> **新增用例分流（引用不复制，全文见
> `docs/ADDING-TEST-CASES.md`）**：开工先判该模块有没有落在
> `crm-e2e/test-cases-vitest/<module>/` 的**正式描述层卡**（`status` 非 draft /
> blocked、真 C-ID；隔离草案不算）。有卡走路径 A（验真 + 只取「测什么」+ 单向对账），无卡走路径 B（边界来源白名单 + 证据必填），**两条共用下面同一套主干与同一门禁，标准不因无卡而降低**。**`kb_ref`
> / caseId 是非阻断项**（与 `testid`
> 同级）：不填不停机、不自编 ID、不给 admin 门禁加「必须有
> `kb_ref`」规则；无卡用例不回流 KB（`docs/ADDING-TEST-CASES.md §5` 裁定 A）。
>
> **项目级编排 skill（使用者口径：agent 无关、随项目流转）**：`.agents/skills/admin-add-testcase/SKILL.md`
> 是**主本**（跨 agent 通用位置、随仓库分发），`.claude/skills/` 下是给 Claude
> Code 的**逐字副本**（它只扫描该路径，两者 md5 须一致）。**不建用户级副本**——它随人走且只对单一工具生效。skill 只是快捷方式、**不是新真源**：不扫描 skill 目录的 agent 按本节纪律执行即等效触发；改 skill 时同步双副本。
>
> **测试准入判据（全文
> `docs/ADDING-TEST-CASES.md §1.0`）**：**「测 / 不测」是开工第一道显式拍板项，先于有卡 / 无卡分流**；禁止按仓内用例文化氛围推断——现行规范没有任何一行要求功能修复必须配用例。**必测**：新增 / 修改逻辑分支、跨系统契约（字典 key
> / 端点载荷 / 权限标识）、有缺陷前科的行为、复杂函数首次覆盖；**轻量（1~2 条）**：必测点极小且无分支，只锁风险最高一个锚点；**默认不测**：纯 i18n 条目、纯样式、无逻辑的展示映射补条目（漂移复核轮兜底）。**对称性不是理由**：同改 N 页只测 1 个锚点，其余写「同构不另测」。裁定「不测」即收工并在回执登记依据；裁定要测才走下方分流。断言级新增（零实现分支改动）可走门禁快档
> `--skip-mutations`，红→绿证明义务不减（细则见 `docs/ADDING-TEST-CASES.md §1.0`
> 与 §2）。

1. **每批流程**：读 `TASK-CARD-TEMPLATE.md` + 本批
   `verify-<batch>.json` + 覆盖表，按模板 §1.3 的
   **12 行指令**执行；**门禁直接跑入库共享判据
   `scripts/verify-style.json`（零本机配置）**，只有开新批次才 = 复制上批 JSON 改差值，**不写新执行单**。分工：人定契约 / 机器判卷 / 执行者写用例 / 回执只填机器判不了的三样；人不逐格复核回执，只看 exit
   code + 裁定披露。**新增用例一律走本流程**；绕过任务卡直接补缺陷代码，是存量漂移的头号来源（盘点结论见
   `docs/DECISION-LOG.md`）。
2. **oracle
   = 当前实现的可观测输出**（`TASK-CARD-TEMPLATE.md:41`），不是旧版模板 / 产品口径；回执写「输入 → 期望 → 实现文件:行号」，**禁止编**（R-8）。
3. 每个 `test` 带 `// assert:`
   追溯注释（判卷脚本会扫）；断言必须**可证伪**，不许写「值变了 / 响应 != 旧值」这类恒真式。**追溯完整性以
   `scripts/verify-style.json`
   门禁的 V10 为准**（逐 expect 扫全部存量用例），只读扫描只作预检、不代替 exit
   code；判卷范围见该 JSON 的 `newTestFiles` / `forbiddenScanFiles`。
4. **绿必须能被改红**：变异走「改实现 → 红 → 还原 → 绿 → `git diff`
   为空」闭环；判据变更须「单独放行 + 回归卡 + 变异红→绿」。
5. **边界只增不减**；不为成本削边界、不重命名存量 ID、不批量重写存量用例、不改断言 / 调用点换绿；撞到环境或口径问题**停机回报**，不自裁事实、不猜业务口径。
6. `testid` **从不是阻断项**：先有用例再补 testid（见
   `docs/testids.md`）；动态列表用 `getAllByTestId` / `within(row)`。
7. 存量用例来自 P0/P1/P2/P3b/P3c 多批及 CAP-32154 缺陷补齐、风格未统一；治理口径 =
   **新增从严、存量按模块增量收敛**（规范只对新增生效，重构到哪个模块收哪个模块）。
8. **Flaky 规约**：不稳定用例必须修到**确定性**（显式等待 / fake timers
   / 消除时序依赖），**禁止加重试（retry）掩盖**；同一用例连续两次非确定性失败的，进
   `docs/NO-CARD-CASE-LEDGER.md` 挂账修复并在行内标注。
9. **测试与 commit 绑定**：裁定「测」的改动，用例**同 commit 交付**，不允许实现先行、测试欠账；裁定「不测」的，依据一行写进 commit
   body（散修无回执场景）或工单回执。谁改实现谁同步改测试——行为变更时测试是被测物的一部分。
10. **共享 fixture / handler 准入**：MSW handler 就地 `server.use`
    仍是默认；同一 handler / fixture 被第 2 个文件复用时才准入 `src/test/`
    共享区，属「边界只增不减」审批面，不预先抽公共层。
11. **门禁红的责任归属**：谁的 commit 使批次收口门禁变红，谁负责修复或回滚（含对既有红因的归因确认），**不许先合后修、不许把红当基线**（停机口径对齐第 5 条）。

## 3. 跨仓边界（KB / crm-e2e，已裁定口径 + 仍停机项，别自行对齐）

- KB 是**上游事实源，不是运行时依赖**：边界 / 配置 key / `kb_ref`
  只能以**生成物快照**进本仓（仿 `gen-api-contract.mjs` 模式），带
  `generatedFrom`；**不许在测试里读 KB 绝对路径**。
- **保鲜期分工（裁定 A）**：`src/test/contract/admin-paths.json` 的
  `generatedFrom` 已有 `atlasVersion` / `sourceCommits`（含 `knowledgeBase@` +
  `crmAdminReact@`）/ `generatedAt`。本仓 `endpoints.test.ts`
  **只验来源字段齐全 + 时间戳可解析**（P2 契约断言 `快照结构完整`
  内），**不复制天数阈值、不判 stale**；`stale` / `ageDays` / `thresholdDays`
  归 KB 侧
  `scripts/atlas-check.mjs`（KB 红线 1：每次 KB 更新同步、最少一周一次，周更后重生快照并人审差异）。理由：两边不互相判卷、跨层套用 = 假红；且天数阈值会让本仓日常
  `pnpm test`
  随日历自动变红，把「上游该周更」误报成「本仓代码坏了」。**快照过期 = 回 KB 走周更，不许改
  `admin-paths.json` 换绿**（C5）。
- `kb_ref`
  单向指向 KB 功能卡。KB 管业务口径与事实层，本仓管实现规格与执行层形状；**两边不互相判卷**——KB 侧 E/F/X/R 门禁按 target 分流，跨层套用 = 假红。
- **已裁定并接通（C1 / C2 / C3 全 A）**：裁定记录与执行回执见 crm-knowledge 仓的
  `docs/DECISION-REQUEST-REACT-ADMIN.md`。
  - **C1=A · 通道形状**：KB **只推描述层 `case.md` + 边界清单**（真实
    `kb_ref`、`target` 语义标签、业务口径 / 配置 key
    / 端点 / 字段 / 状态分支），**不写断言、不写 oracle、不写执行层 spec**；执行层由本仓按 §2 纪律 + 任务卡模板 +
    `verify-<batch>.json`
    自产（这是 KB「推成品」口径在 React 后台语境的限定解释）。
  - **C2=A · 不扩判据**：KB 侧 `ROUTING.md §3`
    只追加例外行与映射说明，**F1–F5 不扩**、本仓不新增跨仓判据；将来纳管 F 组须**另拍**「单独放行 + 回归卡 + 变异红→绿」。
  - **C3=A · target 映射**：`case.md`
    三分作语义标签，落点映射到现有双 project（见 §1 与
    `docs/TASK-CARD-TEMPLATE.md §6`）：`unit → *.test.ts / unit (node)`；`component + integration → *.test.tsx / dom (jsdom)`。差异只在 oracle 与 MSW 用法，**不改文件名后缀、不重排存量用例、不改
    `vitest.config.ts`**。
  - **对账**：caseId / `kb_ref` ↔ 本仓用例头注**单向引用**；`kb_ref`
    必须来自 KB 真实功能卡 id，**不得自编 caseId 或虚构
    `C-M<n>-<nn>`**；正式编号按 `ID-CONTRACT.md §3` 从未占用槽位递增。
  - ⚠️ **仍停机**：描述层卡正式落 crm-e2e `test-cases-vitest/<module>/`
    属**跨库写入**，须先出 dry-run 清单经人确认并单独放行；本条**不构成跨库写入授权**，也不允许在测试里读 KB 绝对路径。首个试点留痕（KB
    `sources/testcases/react-admin-spread-links-2026-12-09/`）是**隔离草案，归档 ≠ 放行**。
- e2e 唯一消费方是外置
  `crm-e2e`（Playwright），本仓不留 Playwright 代码（仓定位见 AGENTS.md
  §1）。后台配置改动类实跑须按 KB 红线 9：**接口自动化 + 进用例前读一次的运行时快照还原、不许人值守**，且须单独开测窗口放行，不得提前改配置 / 发写请求。
