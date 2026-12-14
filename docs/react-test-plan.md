# React 后台测试体系方案

> 现行方案 · 2026-12-09。范围：`crm-admin`（React 19 + Vite 6 + TypeScript +
> TanStack Query v5）。本文回答「测什么、在哪测、怎么补」。运行事实以
> `vitest.config.ts` / `package.json` / `docs/TEST-CONVENTIONS.md §1`
> 为准，每批判卷以本批 `scripts/verify-<batch>.json`
> 为准；本文不复制判据，也不重复纪律全文。相关文档：[功能漂移清单](./react-feature-drift-analysis.md)、[迁移缺口清单](./react-migration-gap-analysis.md)、
> [ADR-001 SPA vs RuoYi](./react-vs-ruoyi-adr.md)、`AGENTS.md`、
> `docs/REACT-TEST-INFRA-CHECKLIST.md`、`docs/TASK-CARD-TEMPLATE.md`。
> **引用纪律**：文档之间互相引用一律用「节号 + 内容锚点」，不写会漂移的行号；不写会随代码增长的计数常量，用例数、调用点数等一律以现场扫描与判据 JSON 为准。

## 1. 现状（运行事实）

| 项       | 现行                                                                                                                               |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 测试框架 | vitest 4，双 project：`unit`（`*.test.ts` → node）、`dom`（`*.test.tsx` → jsdom）                                                  |
| 用例位置 | 就近放在 `src/` 内；全部纳入 `scripts/verify-style.json` 的 `newTestFiles` 与 `forbiddenScanFiles`                                 |
| 统一入口 | `src/test/setup.ts`、`src/test/msw/server.ts`、`src/test/utils/render.tsx`（`renderWithProviders`）                                |
| 契约层   | `src/test/contract/{admin-paths.json, allowlist.ts, endpoints.test.ts}`；快照由 `scripts/gen-api-contract.mjs` 从 atlas 生成后入库 |
| 判卷     | `node scripts/verify-test-batch.mjs --config scripts/verify-<batch>.json`；全量门禁为 `scripts/verify-style.json`                  |
| 端到端   | 外置 `crm-e2e`，本仓不留 Playwright 代码（§11）                                                                                    |
| 提交闸门 | `.husky/pre-commit`：`npx lint-staged` + `npx tsc --noEmit`；钩子会改写暂存文件，提交后须复跑判卷                                  |
| CI       | 当前无 CI（§7.8）                                                                                                                  |

## 2. 为什么需要测试

这是一个**有标准答案的影子重写**：旧版 release 提供业务事实与候选边界，React 只是换了实现。从既有漂移清单归纳，实际发生的缺陷几乎全部落在四类边界上：

1. **契约边界**：请求 path / 参数名拼错或漏传（如 `channelIds`
   多选、`emailOrPhone`、`params.walletCurrency`）。
2. **省略与空值**：旧版该发空串 / 该省 key，我们发了 `0`
   或补了默认值（QuickCreate 的 `accountStart/accountEnd`、Sirix 报表字段）。
3. **换算与精度**：`/100` 与 `/10000` 归一化、`factWithdrawScale`
   截断方向、汇率重算覆盖手动金额。
4. **默认值与状态分支**：近 5 天默认时间、开关驱动的必填（Google 验证码、余额调整）、活动删除后只读。

这四类都不是「算法难」，而是**人肉比对旧模板才发现的差异**——正是自动化测试性价比最高的地方。反过来说，UI 布局、列顺序、文案这些规格仍在变的部分，现在铺测试只会变成负担。

**oracle 口径**：旧版 release 与 KB 功能卡只用来发现「该测什么」；断言依据一律是**当前实现的可观测输出**（`docs/TEST-CONVENTIONS.md §2`
/ `TASK-CARD-TEMPLATE.md §1`），不把旧模板、产品口径或 KB 描述层当断言 oracle。

## 3. 目标与非目标

**目标**

- 契约回归：前端发出的 path / 参数名与 atlas 快照一致，拼错立刻失败。
- 换算与 payload 回归：金额精度、归一化、省略规则有可执行断言。
- 公共组件护栏：`RrhSelect` / `FormInput`
  / 表格 / 导出这类被上百页复用的基础件改动时，有回归网。
- 本地一键可跑、离线可跑（不依赖测试环境）、不拖慢现有提交流程。

**非目标**

- 不设覆盖率门槛、不做覆盖率门禁。
- 不做视觉回归、不做整页快照。
- 不做全量页面 E2E（真跨端只留少量纵切，见 §11）。
- 不做后端集成测试（后端不在本仓）。

端到端测试由外置 `crm-e2e` 承担，本仓不留 Playwright 代码。

## 4. 分层设计

| 层  | 名称      | 落点 / 环境                          | 工具                | 测什么                                  | 何时跑                      |
| --- | --------- | ------------------------------------ | ------------------- | --------------------------------------- | --------------------------- |
| L1  | 单元      | `*.test.ts` / `unit` (node)          | vitest              | 纯函数、格式化、zod schema              | 日常 `pnpm test`            |
| L2  | 契约      | `src/test/contract/` / `unit` (node) | vitest + atlas 快照 | 调用点 path/method 存在性、快照来源结构 | 日常 + `pnpm test:contract` |
| L3  | 组件集成  | `*.test.tsx` / `dom` (jsdom)         | RTL + MSW v2 + RWP  | 表单提交体、回显、开关分支、决策表组合  | 日常 `pnpm test`            |
| L4  | 端到端    | `crm-e2e` 的 `react-admin` project   | Playwright          | 少量真跨端纵切                          | 单独开测窗口（§11）         |
| L5  | 视觉/快照 | 不做                                 | —                   | —                                       | —                           |

KB `case.md` 的 `target`
三分只作语义标签，落点映射到现有双 project：`unit → *.test.ts / unit`；`component + integration → *.test.tsx / dom`。不改变文件后缀、不重排存量用例（`docs/TASK-CARD-TEMPLATE.md §6`）。分层的长期定位与取舍依据见 §16。

## 5. 技术选型与理由

| 选择                         | 理由                                                                        |
| ---------------------------- | --------------------------------------------------------------------------- |
| **vitest 4**                 | 复用 `vite.config.ts` 的 react 插件与 `@` alias；ESM 原生，与 Vite 6 同栈   |
| **jsdom**                    | 作为 `dom` project 的环境，为 RTL 提供浏览器 API；纯函数与契约用例走 `node` |
| **MSW v2**                   | 拦 `fetch`，保留 `client.ts` 的 flatten / 401 / redirect 真实逻辑           |
| **@testing-library/react**   | 按用户行为断言，不绑实现；配 `jest-dom` 匹配器与 `user-event`               |
| **atlas 快照（生成物入库）** | atlas 在仓库外，运行期读绝对路径不可移植；生成快照提交入库最稳              |
| **Playwright（仅外置仓）**   | 多浏览器、trace、`storageState` 便于复用登录态（本系统是 session cookie）   |

不直接 mock
`fetch`（会绕过被测逻辑），不 mock 业务 hook（会让测试失去意义）；不引入 enzyme 类浅渲染。实际依赖版本见
`package.json`。

## 6. 目录与命名约定

```text
src/
  test/
    setup.ts                 # 全局 setup：jest-dom、浏览器 API 桩、i18n 固定中文、MSW 生命周期
    msw/
      server.ts              # setupServer(...)；handler 由各用例就地 server.use(...) 注册
    utils/render.tsx         # renderWithProviders（QueryClient / Router / i18n / Auth 桩）
    contract/
      admin-paths.json       # 由 scripts/gen-api-contract.mjs 生成的 atlas 快照（生成物，提交入库）
      allowlist.ts           # 契约白名单（逐条写原因）
      endpoints.test.ts      # 扫描 src 的调用点做存在性断言与快照结构断言
  **/*.test.ts               # node / unit：纯函数、契约
  **/*.test.tsx              # jsdom / dom：RTL 组件集成
scripts/
  gen-api-contract.mjs       # 从 atlas 生成契约快照
  verify-test-batch.mjs      # 批次判卷脚本（判据在各 verify-<batch>.json）
  verify-*.json              # 各批判卷基线
```

- 用例文件放在 `src/` 内，天然被 `pnpm typecheck` 与 `pnpm lint`
  覆盖（类型 / 规则与业务代码一致）。
- 不启用 vitest `globals`，一律
  `import { describe, it, expect } from 'vitest'`。
- MSW handler 就地 `server.use(...)` 注册是任务卡裁定，不另设 `msw/handlers/` 或
  `fixtures/` 目录；响应样本按用例需要就地构造。
- 本仓不设 `e2e/` 目录；E2E 用 `*.spec.ts` 且只在 `crm-e2e` 的对应 `testDir`
  下。

## 7. 配置与命令（逐文件）

### 7.1 `package.json`

实际 scripts（以文件为准，对照表见 `AGENTS.md §2`）：`test` / `test:watch` /
`test:coverage` / `test:contract` / `gen:api-contract` / `typecheck` / `lint` /
`format:check` / `format:fix` / `build`。`test:coverage`
只用于找盲区，不进闸门。

### 7.2 `vitest.config.ts`

复用 `vite.config.ts` 的 react 插件与 `@` alias，只叠加 `test` 段：`setupFiles`
指向
`src/test/setup.ts`；**根级不设 include**（否则与各 project 的 include 取并集，同一用例会在两个环境各跑一次）；环境归属完全由
`projects` 决定（`unit` → node + `*.test.ts`，`dom` → jsdom +
`*.test.tsx`）。coverage 用 v8 provider，只排 `src/locales/**` 与
`src/test/**`，不排被测组件目录。

### 7.3 `src/test/setup.ts` 与 MSW 生命周期

1. `import '@testing-library/jest-dom/vitest'`。
2. DOM 分支内：缺失时才打桩的 `matchMedia` / `ResizeObserver` /
   `IntersectionObserver` / `scrollTo` / `setPointerCapture` /
   `localStorage`；i18n 用动态导入固定
   `zh`，测试中只断言 key 或结构，不断言文案。
3. MSW 三段生命周期（`listen` / `resetHandlers` /
   `close`）**无条件执行**，node 与 dom 两个 project 均生效；`onUnhandledRequest: 'error'`
   是刻意的：任何未声明的请求都让用例失败，避免「打了真接口还以为绿了」。
4. `afterEach` 显式 `cleanup()` 与
   `localStorage.clear?.()`，避免上一用例的 DOM 泄入下一用例。

### 7.4 `tsconfig.app.json`

`include: ["src"]` 已覆盖测试文件，无需为测试单独改 tsconfig；不启用
`globals`，所以不需要 `vitest/globals` 类型。`tsBuildInfoFile` 落在
`node_modules/.tmp/`，不污染工作区。

### 7.5 `eslint.config.js`

`ignores` 已含 `dist` 与 `coverage`；测试文件沿用与业务代码相同的规则，没有针对
`*.test.ts(x)` 的专门放宽。测试产物目录不要加进 lint 范围。

### 7.6 提交闸门

只有 `.husky/pre-commit`：`npx lint-staged`（prettier + eslint --fix + tsc-files
--noEmit）与 `npx tsc --noEmit`。不另设 `pre-push`
闸门，测试不进 pre-commit（会明显拖慢提交）。钩子会改写暂存文件 ⇒
**提交后须复跑判卷**。

### 7.7 `.gitignore`

`coverage/` 与 `.vitest/` 已忽略；运行 `test:coverage`
后按需清理产物，不新增忽略项。

### 7.8 CI

当前无 CI。接入时最小 job 为
`pnpm install --frozen-lockfile → typecheck → lint → test`，另复用
`AGENTS.md §0` 的入口一致性校验；不跑 E2E、不设覆盖率门槛。

## 8. 首批覆盖目标

| #   | 目标文件                                                                    | 被测点                                                          | 断言要点                                                                                                                                           | 实现约定                                                                                                            |
| --- | --------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 1   | `src/api/client.ts`                                                         | `flattenParams`（模块私有）                                     | 嵌套对象→`a[b]`；对象数组→`arr[0].prop`；原始数组→重复 key；`undefined` 跳过；`null`→空串；`typeNameList[0][language]` 原样透传；中文/特殊字符编码 | 不导出该函数；用测试专用假路径经 `apiFormPost` 发出，由 MSW 捕获 POST body 间接断言（见 `client.flatten.test.tsx`） |
| 2   | `src/lib/utils.ts`                                                          | `transformTotalList`                                            | 按币种聚合、空数组、数值字符串                                                                                                                     | 按当前实现的可观测输出写断言                                                                                        |
| 3   | `src/lib/utils.ts`                                                          | `formatMoneyNumber` / `formatCurrencyAmount`                    | 2 位精度、超长小数、0/负数                                                                                                                         | 同上                                                                                                                |
| 4   | `src/lib/utils.ts`                                                          | `normalizeTimeByPrecision` / `formatDate`                       | `minute`/`second` 精度、23:59 边界、空值直通                                                                                                       | 同上                                                                                                                |
| 5   | `src/lib/utils.ts`                                                          | `normalizePercentageInput` / `formatFileSize` / `stripHtmlTags` | 百分比边界、文件大小进位、HTML 实体                                                                                                                | 同上                                                                                                                |
| 6   | `src/lib/validators.ts`                                                     | `passwordSchema`                                                | 必填/选填 (`optional`)、min/max、缺小写/大写/数字各自失败                                                                                          | 同上                                                                                                                |
| 7   | `src/pages/reports/trading/position-order/PositionOrderPage.tsx`            | 表尾交易量归一化                                                | MT5 `/10000`、XForce/XOH 原值、其余 `/100`、保留 2 位                                                                                              | 抽纯函数只是可选手段；先按现有实现的可观测输出写断言，不预先改生产代码                                              |
| 8   | `src/pages/setting/trading-platform/quick-create/components/ServerStep.tsx` | `accountStart/accountEnd` 省略规则                              | serviceType 3/5 与 XForce `generateType=2` 时发空串；其余发数值                                                                                    | 同上                                                                                                                |
| 9   | 报表页默认时间（分散）                                                      | 近 5 天 00:00 → 今天 23:59                                      | 边界日、跨月、重置恢复默认                                                                                                                         | 同上                                                                                                                |
| 10  | —                                                                           | 各项 URL 模板拼接                                               | 归入 L2 契约测试，不单测                                                                                                                           | —                                                                                                                   |

覆盖顺序按 §12 的推进方式执行，边界只增不减。

## 9. 契约测试（L2）

1. **生成快照**：`scripts/gen-api-contract.mjs` 读取 atlas 的
   `openapi.admin.json`，输出 `src/test/contract/admin-paths.json`，文件头带
   `generatedFrom`（`atlasVersion` / `sourceCommits` /
   `generatedAt`）。快照是**生成物，不改生成物换绿**。
2. **扫描调用点**：`endpoints.test.ts` 遍历 `src/**/*.ts(x)`，提取
   `apiFormPost / apiFormPostCustom / apiGetCustom / apiPost / apiPut / apiDelete`
   调用的字面量 URL；数量由本文件现场扫描，不写固定值。
3. **归一化**：去掉 query、`${...}` → `{param}`、去掉 `/api`
   前缀；动态拼接无法静态判定的调用计入「跳过」并计数，避免静默漏测。
4. **断言**：归一化后的 path/method 必须存在于快照，否则失败并打印「代码调用点 → 最近候选 path」；另有「快照结构完整」用例校验
   `sourceCommits` 含 `knowledgeBase@` 与 `crmAdminReact@`、`generatedAt`
   可解析。
5. **白名单**
   `allowlist.ts`：只收口 atlas 版本差与结构性缺口，逐条写明原因；到期只允许收口删条目或人审延期，不改断言 / 调用点换绿。
6. **只做存在性断言，不做 schema 断言**：atlas 与联调环境可能有版本差，schema 校验会大面积误报。
7. **保鲜期分工**：本仓只验来源字段齐全与时间戳可解析；`stale` / `ageDays` /
   `thresholdDays` 归 KB 侧
   `scripts/atlas-check.mjs`。快照过期回 KB 走周更并重生快照，不在本仓判 stale。

## 10. 组件集成（L3）范围与基建

覆盖两类高价值行为，按 KB 功能卡与漂移清单逐模块推进：

1. **提交体正确**：表单提交时 path
   / 参数名 / 省略规则 / 开关分支（审核表单、两步表单、余额调整、QuickCreate 等）。
2. **回显正确**：筛选面板 → 列表与合计接口同时携带同一参数（旧版长期存在「列表带了合计没带」的漂移）。

基础设施：

- `renderWithProviders`：每个用例新建
  `QueryClient`（`retry: false`、`gcTime: 0`）、`MemoryRouter`、i18n 固定
  `zh`、`AuthContext` 桩、可选 `Toaster`。纯 hook 用例可走原生
  `render`，不必强行套统一入口。
- MSW handler 由各用例就地 `server.use(...)` 注册；未声明请求一律判错（§7.3）。
- `// assert:` 逐 expect 可证伪追溯，完整性以 `scripts/verify-style.json`
  的 V10 门禁为准。

不测：列顺序、样式类名、i18n 文案、图表渲染。

## 11. 端到端测试（外置 `crm-e2e`）

- 唯一消费方是 `crm-e2e`；已为其配置独立的 `react-admin` project（独立
  `testDir`、独立 `baseURL`，由 `E2E_REACT_ADMIN_BASE_URL` 提供；dev
  server 在别的仓，不配 `webServer`）。本仓不留 Playwright 代码。
- 用途只放真跨端纵切：登录态、配置改动后的跨页生效、跨端数据链路。
- 当前尚无后台 e2e 用例；**不放占位恒真断言、不用 `test.skip`
  换绿**。交付说明须如实标注「未在浏览器验证」，不得声称已通过。
- 前置与边界：后台 testid /
  PO 同步链、baseURL 实际值与凭据来源、`E2E_NO_PROXY`、审阅页移交说明尚待补齐；A1 种子数据与 A4 通道仍停机。
- 后台配置改动类实跑须按 KB 红线 9：**接口自动化 + 进用例前读一次的运行时快照还原、不许人值守**，且须单独开测窗口放行，不得提前改配置 / 发写请求。

## 12. 推进方式

三个维度分开：

- **组织维度**：页面 / 模块只作进度台账与覆盖率视角，不作断言主维度。
- **语义维度**：功能卡 + `kb_ref` + `target`
  分层，决定「测什么、哪些边界」；KB 只推描述层 `case.md`
  与边界清单，不写断言 oracle。
- **执行维度**：L1–L3 落本仓双 project，L4 落 `crm-e2e`（§4）。

每批固定流程：

1. 读
   `docs/TEST-CONVENTIONS.md §2`、`REACT-TEST-INFRA-CHECKLIST.md §0/§3`、`TASK-CARD-TEMPLATE.md`、本批
   `verify-<batch>.json` 与覆盖表。
2. 出「覆盖表 + JSON 差值 +
   12 行指令」；新批次 = 复制上批 JSON 改差值，不另写执行单。
3. 按任务卡写用例，回执只填机器判不了的三项。
4. 跑全量门禁（判据脚本 + 本批 JSON），以 exit code 判定，不靠人逐格复核回执。
5. 变异闭环「改实现 → 红 → 还原 → 绿 → `git diff`
   为空」；判据变更还须「单独放行 + 回归卡 + 变异红→绿」。
6. 写入回执；**回执落盘不等于放行**，正式跨库补卡另走 dry-run 确认。

顺序原则：先契约与换算类纯函数，再组件提交体 / 回显，最后少量真跨端 e2e；**新增从严、存量按模块增量收敛**；边界只增不减，不批量重写存量用例；不设覆盖率门槛，`test:coverage`
只用于找盲区。

## 13. 规范与流程

- **引用纪律**：文档与代码注释互相引用用「节号 + 内容锚点」，不写行号；不写会增长的计数常量。
- 每补一个漂移项至少 1 个回归用例（L1 纯函数或 L3 提交断言）；修 bug 先补失败用例，再改代码。
- 用例命名写业务语义（`it('旧版行为：MT5 交易量按 10000 归一化')`），不写实现细节；测试必须离线可跑，不依赖测试环境或真实网络。
- 每个 `test` 的断言带可证伪的 `// assert:`
  追溯注释；「值变了 / 响应 != 旧值」这类恒真式禁止。
- GOLDEN 参照物：`src/lib/validators.test.ts`、`SpreadLinksPage.test.tsx`、`PermPackageDialog.test.tsx`（头注带
  `GOLDEN-REF`），写新用例前先照其形状。
- 全量门禁 `scripts/verify-style.json` 覆盖全部存量用例；`requiredSnippets`
  分层（只给确认走 `renderWithProviders` 的 `.tsx`
  要求统一入口），刻意例外不许一刀切「修」成红，也不许删除例外。
- 不可协商纪律以 `docs/TEST-CONVENTIONS.md §2`
  为准（引用不复制）：oracle 口径、变异闭环、判据变更闭环、`testid`
  非阻断项、边界只增不减、撞到口径问题停机回报。

## 14. 风险与对策

| 风险                                     | 对策                                                                |
| ---------------------------------------- | ------------------------------------------------------------------- |
| 规格仍在变，测试成为负担                 | 只测契约 / 换算 / 提交体，不测布局与文案；不设覆盖率门槛            |
| 组件强依赖 Auth / Router / i18n 导致难测 | 统一 `renderWithProviders` + `AuthContext` 桩                       |
| TanStack Query 缓存串味导致用例互相污染  | 每用例新建 `QueryClient`（`retry: false`），`afterEach` 清理        |
| node / jsdom 双环境 setup 冲突           | DOM 专属桩包在 `typeof window` 分支；MSW 生命周期无条件执行         |
| atlas 过期，契约测试误报                 | 快照记录来源与时间；只做存在性断言；白名单收敛并挂账；保鲜判定归 KB |
| 无 CI，测试容易被绕过                    | 本批判卷靠 `verify-<batch>.json` exit code；CI 待平台确认后补       |
| 测试拖慢提交                             | pre-commit 不动，测试不进提交钩子                                   |
| 有测试反而误以为验收完成                 | 明确 L1–L3 不代表浏览器可用；E2E 未就绪时交付说明如实标注「未验证」 |

## 15. 边界与待办

- KB 描述层卡正式落 `crm-e2e`
  审阅范围属跨库写入，须先出 dry-run 清单经人确认并单独放行；已裁定的通道只定义形状，不构成写入授权。
- 三份 GOLDEN 的 `kb_ref` / caseId 尚未回填；正式编号按 `ID-CONTRACT.md §3`
  从未占用槽位递增，**不得自编 ID**。
- 后台 testid / PO 同步链未建；`crm-e2e` 的 `react-admin`
  project 当前 0 用例；baseURL 实际值、凭据来源、`E2E_NO_PROXY`、审阅页移交说明待补。
- 配置改动类实跑须 KB 红线 9 + 单独开测窗口；A1 种子数据、A4 通道仍停机。
- CI 平台未定（§7.8）；覆盖率门禁不在计划内。
- spec
  coding（规范驱动开发）已决定延后：将来以「旧版代码导航索引 / 只读派生物」满足查阅需要，**不做规格源、不造第二份 oracle**。

## 16. 后台系统的测试取舍：不变量 / round-trip / 决策表

> 本节回答两件事：后台系统的测试重心放哪，以及**组合配置爆炸怎么办**。它同时决定 §4 各层的长期定位。

### 16.1 测试重心（后台视角）

单一功能复杂度低、需求明确，所以「功能是否正确」的测试价值低（人工点两下即可确认）。真正的缺陷集中在下面几类，而它们大多不在需求文档里：

| 重心            | 典型缺陷形态                                         | 归属层       | 说明                                             |
| --------------- | ---------------------------------------------------- | ------------ | ------------------------------------------------ |
| 计算与聚合      | 列表带了参数合计没带、换算比例用错、精度截断方向反了 | L1           | 本仓最高价值；已发生的漂移多属此类               |
| 隐式语义        | 空 vs 0、禁用 vs 隐藏、软删 vs 硬删、时区、数据范围  | L1 + L3      | 需求文档不写，旧版与 KB 功能卡提供候选边界       |
| 契约            | path/参数名拼错、枚举值不一致、分页与合计同参        | L2           | 拆分后新增的缺陷类别，只能靠契约层兜             |
| 授权与状态机    | 越权读、按钮该禁未禁、状态迁移缺守卫                 | L3 + 后端    | 前端测试只能证明「表现」，真正的守卫必须在后端   |
| 配置 round-trip | 保存后读不回、重复保存不幂等、新增项缺默认值         | L1 + L3      | 组合正确性的基础，见 16.2                        |
| 组合配置        | 仅对少数高风险轴做决策表                             | L3（表驱动） | 不枚举全组合，见 16.2                            |
| 交互路径        | 跳转、页签、面包屑                                   | L4（少量）   | 规格变则全红，只保留「配置一次、跨页生效」的纵切 |

### 16.2 组合爆炸的四种归约

把组合当成测试矩阵，任何后台都测不完；把它当成设计问题，规模会掉几个数量级：

1. **归约为不变量，而不是枚举组合**。断言「任一 X，都满足 Y」，成本是 O(规则数) 而非 O(取值^轴数)。本仓可用的不变量示例：
   - 任一渠道的出金：到账 = 金额 × 汇率 − 手续费，并按 `factWithdrawScale`
     截断；
   - 任一风控范围/周期：分子与分母取自同一时间窗与同一账号集合；
   - 任一权限组合：无权时既不发请求，也不渲染可点击入口。
2. **配置 round-trip 把乘法变加法**。每个配置项只测「保存 → 读回 → 生效且重复保存幂等 → 未设置项走默认值」。只要每项单独可信、且写入互不覆盖（`platFormSetting/edit`
   按 `isNotBlank`
   逐字段落库即此形态），组合的正确性由各分量合成得到，不必再对组合覆盖一遍。这是后台测试投入产出比最高的一条。
3. **决策表 +
   pairwise，只留少数轴**。确实要枚举的（方式 × 渠道 × 状态 × 币种）应把规则抽成数据表、实现改为查表，测试直接对表做 table-driven 断言——组合从「代码路径」变成「可评审的数据」。轴多时用 all-pairs 把 N^k 降到 N² 量级，并声明「每轴至少取值一次」而不是「全组合」。
4. **试算/预览即等价覆盖**。出金手续费试算（`calculateWithdrawFeeThird`）、代客入金汇率试算，一次调用就走完整条组合链；把试算接口测透，等价于覆盖了所有渠道配置组合，比在 UI 上排列组合便宜一个数量级。

补充：**缺陷驱动**。每出现一次组合型缺陷，把该组合补进决策表或抽成不变量断言，不再新增一条 E2E。

### 16.3 明确不测（写进评审清单）

- 跨配置的语义交互（例如「促销活动与返佣规则叠加」），除非业务给出规则表；
- 未在决策表里声明的组合（由试算/线上核对兜底，不穷举）；
- 纯样式、文案、列顺序、图表渲染；
- 跨服务事务一致性、并发扣减（属后端边界）。

写清「不测什么」比多写 50 个用例更能防止测试体系失控：评审时可以直接引用本节驳回「这个组合也测一下」的要求。

### 16.4 边界发现与断言的 oracle 分工

| 阶段     | 输入                                | 断言 oracle              | 用例去向                         |
| -------- | ----------------------------------- | ------------------------ | -------------------------------- |
| 发现边界 | 旧版 release / KB 功能卡 / 漂移清单 | 不产出断言               | 形成覆盖表与边界清单             |
| 写用例   | 覆盖表 + 任务卡                     | **当前实现的可观测输出** | 可直接演化为不变量断言           |
| 长期回归 | 存量用例 + 决策表                   | 不变量 + 契约            | 存量用例保留，新增组合只进决策表 |

因此 L2 契约层不是临时措施：既做调用点存在性断言，也承接 atlas 与 KB 周更带来的来源校验（§9），两层用同一套基础设施。

### 16.5 附：与 RuoYi 服务端渲染方案的对比

拆分 SPA 对测试的意义不在框架本身，而在**边界被显式化**：

- RuoYi（Thymeleaf）当然可以测，且最划算的是 Spring
  `MockMvc`（参数绑定、权限、视图模型）与 service 单测；页面行为则只能整页浏览器 E2E，选择器依赖
  `th:each`
  生成的 DOM，脆弱且慢。中间最便宜的一层（纯函数 / 组件）在服务端渲染里没有位置。
- 拆分后：计算与格式化落到可单测的纯函数（L1），接口契约成为一等公民（L2），表单提交体可在组件层断言（L3），E2E 只留纵切（L4）。
- 代价也要认：新增「契约不同步」这一缺陷类别（§2 的四类之一主要由此而来），且服务端不再天然按权限裁剪页面——权限必须由后端接口守卫兜底。
- 完整对比与处置方案见 [ADR-001](./react-vs-ruoyi-adr.md)。
