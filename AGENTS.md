# AGENTS.md — crm-admin（React 后台）Agent 操作手册

> ## 唯一真源声明（防漂移，先读这段）
>
> **本文件是 crm-admin 全部 agent 规则的唯一全文真源。**
>
> - `CLAUDE.md` **只允许包含一行
>   `@AGENTS.md`**，禁止在其中写任何规则、补充说明或架构描述。`@` 导入是 Claude
>   Code 专有语法，其他 agent 不认识，方向不可逆：只能是「AGENTS.md 全文 →
>   CLAUDE.md 纯指针」，不能反过来。Claude Code 读 `CLAUDE.md`
>   展开为本文件全文，Codex / Copilot / Cursor /
>   ZCode 等直接读本文件，**所有 agent 拿到同一套规则**。往 `CLAUDE.md`
>   里加内容 = 制造漂移，禁止；规则只改本文件一处。复核命令见 §0，每次改入口文件或提交前跑一次。
> - 下游规范以引用接入，**引用不复制**，冲突以清单 + 共享判据为准：
>   `docs/TEST-CONVENTIONS.md`（**测试规范唯一真源**：运行事实 / 写用例纪律 /
>   KB-crm-e2e 跨仓边界）、
>   `.claude/rules/component-construction.md`（组件构造）、
>   `docs/COMMENT-CONVENTIONS.md`（注释规范）、
>   `docs/REACT-TEST-INFRA-CHECKLIST.md`（十三条红线 / A–D 裁定 / 门禁原则）、
>   `docs/TASK-CARD-TEMPLATE.md`（分工 / 12 行指令 / JSON 差值）、
>   `docs/VERIFY-BATCH-TEMPLATE.json`（新批次起点 / 字段说明）、
>   `docs/DECISION-VERIFY-OPTIONAL-FIELDS.md`（B1 拍板单 / 回归卡）。
> - **历史裁定 / 挂账 / 订正不进本文件**：统一归档
>   `docs/DECISION-LOG.md`（需要溯源或查挂账时挂载查阅，非现行规则；仍挂账项以该文件为追踪处）。
> - **仓内 skill 双副本纪律**：改任一 `.agents/skills/<name>/SKILL.md`
>   主本，**必须同步** `.claude/skills/<name>/SKILL.md`
>   逐字副本并校验 md5 一致；只改一处 = 内容漂移。纪律全文在
>   `.agents/skills/README.md`「目录约定」，引用不复制。
> - **默认门禁零配置**：`node scripts/verify-test-batch.mjs --config scripts/verify-style.json`。该文件是**唯一入库的共享全量判据**（方案 B，不含本机字段，clone 后直接可跑，提交不再使其过期）。其余
>   `scripts/verify-<batch>.json` 是**本机临时产物**（已被 `.gitignore`
>   忽略，不入库、不要 `git add -f` 强提），只有开新批次才从
>   `docs/VERIFY-BATCH-TEMPLATE.json` 复制改差值；已 tracked 的
>   `scripts/verify-p1|p2|p3b.json` 是历史归档，不受该规则影响。
> - 本仓是本地 git 工作区，用 Read / Grep / Glob /
>   Bash 直接操作文件，不依赖远程仓库检索工具。
> - **节号迁移表**（2026-12-14 整理；历史叙事中「AGENTS.md §x」按此解析）：旧 §5
>   → `TEST-CONVENTIONS.md §1`；旧 §6 →
>   `TEST-CONVENTIONS.md §2`（条目 1–7 编号未变，「§6 第 4 条」即变异条款）；旧 §7
>   → `TEST-CONVENTIONS.md §3`；旧 §8（夜间协议）已删除；旧 §9 →
>   `docs/DECISION-LOG.md`。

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
  等漂移文档，**只改文件不提交**，由本仓维护者自行提交。与 KB /
  crm-e2e 的边界细则见 `docs/TEST-CONVENTIONS.md §3`。
- **CRM 后端源仓（仓外目录，路径因机器而异，不写死在本文件）只读**：不 commit、不改工作区、不 push；本地与远程有差异一律以远程为准。
- e2e 唯一消费方是外置 `crm-e2e`（Playwright），本仓不留 Playwright 代码。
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

## 3. 技术栈与架构（地图）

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

## 4. 编码约定与下游规范指针（所有 agent 必读）

- 认证用 session cookie。API 调用一律走 `src/api/client.ts` 的
  `fetchWithAuth`，禁止裸 fetch；测试层同理——用 MSW 拦 `fetch`，不直接 mock
  `fetch`（会绕过 flatten / 401 / redirect 逻辑）。
- 所有 i18n 文案走 i18next key（如
  `t('common.enable')`），禁止硬编码文字；注释用中文。
- 用 `src/lib/utils.ts` 的 `cn()` 合并 className。
- **组件构造规范的唯一权威是
  `.claude/rules/component-construction.md`**：表单（Zod + RrhForm +
  `src/components/form/` 封装组件）、表格（`useColumnVisibility` + `DataTable` +
  `TableContentWrapper`）、页面布局、弹窗/抽屉（RrhDialog / RrhDrawer /
  RrhDropdown）、路由跳转与分页约定。**任何 agent 在构造页面、表单、表格、弹窗前必须先读取该文件全文。**
  目录名带 `.claude` 只表示 Claude Code 会**自动**加载它，非 Claude
  agent 不会自动加载
  `.claude/rules/`，必须按本条主动读。不把它的内容复制进本文件（引用不复制，双副本必然漂移）。
- **注释规范的唯一权威是
  `docs/COMMENT-CONVENTIONS.md`**：单号归属（本仓变更/批次单号归 commit；跨仓事实溯源单号与缺陷回归头注单号例外）、引用只指不漂移源（禁止引用任务卡 / 批次计划 /
  analysis 等过程产物）、瞬态事实不进注释（兼容 shim 就地注释当前理由）、hooks 中文单行 JSDoc 显式豁免、跨仓边界文件的「事实来源头注」标准件（索引 + 固定口径，禁状态断言）。**任何 agent 写注释或文件头注前必须先读该文件。**
  不把它的内容复制进本文件（引用不复制）。
- **测试规范的唯一权威是
  `docs/TEST-CONVENTIONS.md`**：测试基建运行事实（双 project / MSW / 契约层 /
  GOLDEN 标准件 / 全量门禁与共享判据 / 刻意例外）、写用例与改判据的不可协商纪律、测试准入判据（必测 / 轻量 / 默认不测三档）、KB
  /
  crm-e2e 跨仓边界。**任何 agent 在写测试、改判据、动契约快照前必须先读全文**；新增用例的开工分流 SOP 另见
  `docs/ADDING-TEST-CASES.md`。不把它的内容复制进本文件（引用不复制）。
