# 批次任务卡模板（P2 起生效）

> 目的：把「每批重写 200+ 行执行单 + 人逐格复核回执」压成「**一份 JSON 差值 + 一张覆盖表**」。适用：本仓
> `crm-admin` 内、能用 `pnpm test` 判卷的批次（P0 起）。
> **跨仓 / 非 vitest 批次不适用本模板的 JSON 差值**：如
> **A0**（扩 atlas 源仓）用独立只读判卷器 `scripts/verify-a0.mjs`，实施卡
> `docs/A0-TASK-CARD.md`；别把跨仓改动塞进
> `verify-<batch>.json`。上位文件：`docs/REACT-TEST-INFRA-CHECKLIST.md`（§0 十三条红线、§3
> A–D 裁定、§6 门禁原则）——
> **不复制、不重写，直接引用**；冲突以清单 + 本批 JSON 配置为准。
> `docs/P1-TASK-ORDER.md` 保留为 P1 历史档案，**不再作为后续批次的模板**。
> `docs/P0-REWORK-ORDER-v2.md` §9 / §11.5 等旧指令永久作废，勿重发。

---

## 0. 分工变更（2026-11-12 起）

| 谁        | 做什么                                                                                                      |
| --------- | ----------------------------------------------------------------------------------------------------------- |
| **人**    | 定契约（本批覆盖表 + JSON 配置）、拍板口径、看门禁 exit code、裁定披露                                      |
| **机器**  | `scripts/verify-test-batch.mjs` 判卷：命令退出码、`// assert:` 追溯、禁用绕法、git 纪律、HEAD、**全部变异** |
| **flash** | 按覆盖表写用例 + 写回执；撞墙停机回报，**人不提前替它排雷**                                                 |
| **回执**  | 只填机器判不了的三样：期望值推导、口径差异披露、停机项 / 挂账                                               |

**一次投入、每批复用**：判据在脚本和 JSON 里，不在散文里。新批次 = 复制上一批 JSON 改差值，
**不写新执行单**。P1 建立门禁时首次实跑结果：**18/18 PASS / exit
0**，6 组变异全部自动完成，失败条数与 flash 回执逐条一致（3/3/2/2/1/1）；期间发现并修掉两处门禁自身判据问题（ANSI 色块导致 dom
marker 空格数不符、工作区检查须在跑命令之前判），均已固化进脚本。

---

## 1. 每批唯一需要人填的东西

### 1.1 覆盖表（发给 flash）

| 组  | 被测函数 / 文件 | 必须覆盖的边界（最低集） | 落盘文件 / project |
| --- | --------------- | ------------------------ | ------------------ |
|     |                 |                          |                    |

> 边界只增不减；oracle =
> **当前实现的可观测输出**，不是旧版模板 / 产品口径（清单 §3 拍板 B）。期望值先读实现推导，回执写「输入 → 期望 → 实现文件:行号」，禁止编（R-8）。
>
> **对称性不是理由（⭐
> 2026-12-10 拍板）**：同一改动落在 N 个页面 / 列 / 表单，默认只测风险最高的**一个**锚点（跨系统契约 > 主目标页主路径 > 其余），其余页在覆盖表显式写「同构不另测」；要铺对称用例须给出实现路径确实不同的理由，无理由的对称用例按无效膨胀对待。准入档位（必测 / 轻量 / 默认不测）见
> `ADDING-TEST-CASES.md §1.0`。

### 1.2 JSON 差值（`scripts/verify-<batch>.json`）

**默认门禁零配置**：`node scripts/verify-test-batch.mjs --config scripts/verify-style.json`
—— 该文件**已入库为共享全量判据**、不含本机字段（方案 B
/ 拍板单 B1），clone 后直接可跑、提交不再使其过期。

**只有开新批次**才从上批配置复制，只改下面这些键。**本机没有上批时**从
`docs/VERIFY-BATCH-TEMPLATE.json` 起步 —— 它字段齐全，按文件内 `_fillGuide`
逐项替换即可。`scripts/verify-<batch>.json` 已被 `.gitignore`
忽略（`scripts/verify-style.json`
是唯一例外），属本机临时产物、**不入库也不该强提**；已 tracked 的
`scripts/verify-p1|p2|p3b.json` 是历史归档，不受影响（口径见 `AGENTS.md §0`）。

⭐ **本机环境指纹字段为可选**：`expectedHead` / `pnpmVersion` / `baselineStatus`
/ `allowedNewStatus` /
`expected.lintWarnings`。**填则严格等值校验，不填则跳过等值但保留副作用检测**
（判卷期间无新 commit、命令可执行、工作区无意外状态行）；共享与协作场景**一律不填**，历史归档批次填了的行为不变。裁定与回归卡见
`docs/DECISION-VERIFY-OPTIONAL-FIELDS.md`。

| 键                                       | 填什么                                                                                                                                                    |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `batch`                                  | 批次号（共享判据用固定值，不随提交变）                                                                                                                    |
| `expectedHead` / `pnpmVersion`           | **可选本机字段**，默认不填；填则严格校验、提交后须刷新（历史归档批次沿用）                                                                                |
| `expected.{testFiles, tests, domMarker}` | 本批预期文件数 / 用例数 / dom project 归属标记（注意 stripAnsi 后是**两个空格**）                                                                         |
| `expected.{minTestFiles, minTests}`      | 用例数随扫描结果变化、无法写死时改判**下界**（P2 契约扫描即用此项）；与上面精确值二选一                                                                   |
| `extraCommands`                          | 本批附加命令（如 P2 的 `pnpm test:contract`），`[{id, cmd, expectExit}]`，门禁逐条判 exit code                                                            |
| `baselineStatus`                         | **可选**；填则逐行比对上一批 `git status --short` 终态（`XY\|path`）；不填则脚本自动用跑前快照，只抓判卷期间副作用（推荐）                                |
| `allowedNewStatus`                       | 本批允许新增的状态行；人审自己新增的文档 / 脚本也要列进去                                                                                                 |
| `newTestFiles` / `forbiddenScanFiles`    | 前者扫 `// assert:`（含存量用例），后者扫禁用绕法（**只放本批新增**，避免误伤 P0 的 `data-testid` smoke）                                                 |
| `requiredSnippets` / `requiredSuffix`    | 本批的关键实现约定                                                                                                                                        |
| `mutations`                              | **本批核心**：每组至少一条 `{id, file, find, replace, minFailed}`；`find` 必须**全文件唯一命中**，脚本自动做「改实现 → 红 → 还原 → 绿 → `git diff` 为空」 |

`assertMaxDistance`（默认 10）控制连续 `expect` 组共用一条 `// assert:`
的追溯窗口； `build: true` 时脚本自动还原
`tsconfig.tsbuildinfo`（跑前不干净则 SKIP 并 FAIL，按 P0 复议 §10.2 纪律）。

### 1.3 可直接复制的指令（约 12 行）

> 读 `docs/REACT-TEST-INFRA-CHECKLIST.md` §0 /
> §3、`docs/TASK-CARD-TEMPLATE.md`、 `scripts/verify-<batch>.json`
> 与本批覆盖表。**红线十三条以清单为准，本指令不重复**。按覆盖表写用例，只落盘
> `allowedNewStatus`
> 里的文件；实现文件只允许即改即还原的变异。撞到环境 / 口径问题就**停机回报**，带原始输出，不要自行换方案、不要猜业务口径。做完跑
> `node scripts/verify-test-batch.mjs --config scripts/verify-<batch>.json`，把门禁 stdout 贴进回执后停机。**门禁 exit
> != 0 不算交付**。不 commit /
> push、不跑后续批次、不做浏览器验证、不执行夜间协议。

---

## 2. 人审只做三件事

1. 看门禁 `PASS n/n` 与 **exit code** —— 绿即验完，**不再逐格读回执**。
2. 读回执的「期望值推导 / 口径差异披露」，裁定是改草案、记挂账，还是停机问人。
3. 抽查 1~2 处机器判不了的：业务语义是否合理、有没有**为凑绿缩小边界**。

> 门禁判不了「边界够不够」，只判「写出来的断言能不能红」。所以覆盖表仍由人定，这是唯一不能外包的部分。

---

## 3. 通用停机条件

1. 门禁要求改 `implementationFiles` 最终态 / 配置 / 工具链才能过；
2. 变异不红、还原不绿、`git diff` 非空；
3. 静态扫描命中禁用绕法（`vi.mock('fetch')`、mock 被测模块、导出私有函数等）；
4. 期望值从实现推不出来（缺口径）→ 停机写清卡在哪一行；
5. 任何越界文件、commit / push、后续批次动作、真实接口 / 线上配置写操作。

---

## 4. 回执模板（只填机器判不了的）

| 组  | 期望值推导（输入 → 期望 → 实现:行号） | 口径差异 / 披露 |
| --- | ------------------------------------- | --------------- |

- 门禁 stdout（整段贴）、停机项、未验证项、挂账。
- 不得写「人审侧已验证」「本批已验收通过」——验收由门禁 exit
  code + 人审裁定共同给出。

---

## 5. 每批原样带、不重写的挂账

§3 A 的 **A1 / A2 / A4 / A5**（测试账号 / CI 平台 /
e2e 通道 / 推广域口径）、test-plan §8 的 **7~9** 与三处小重构、**M1/N4
28 条只读素材**（不解挂、不生成 case.md）、Q 口径 / `C-M3-10` / 2 条候选 anchor
/ `login-ta-*` testid 欠账。
**A3 于 11-12 全部裁定并关闭**（atlas 每次 KB 更新同步 / `info.version`
无条件同步 /
React 接口纳入 atlas）；**11-13 用户确认 A0 方向 = 扩 atlas 源仓**，实施卡
`docs/A0-TASK-CARD.md`、判卷
`scripts/verify-a0.mjs`，**不再是挂账项**。批次顺序以 **A0 卡 §5** 为准（A0 → P2
→ P3a → 推分支后再周更 → V7 → 重跑 P2 → P3b），不要每批自行发明顺序。 **P4
/ 浏览器验证未做**，交付说明如实标注「未在浏览器验证」。

---

## 6. React 后台 target 映射（2026-12-09 使用者裁定 C3=A；只映射、不重排）

KB 侧 `case.md` 的 `target` 三分保留作**语义标签**；本仓执行层落点统一映射到
`vitest.config.ts` 现有双 project，**不引入 `.unit/.component/.integration`
后缀、不重排 15 个存量用例、不改 `vitest.config.ts`**：

| case.md `target` | 本仓落盘文件        | vitest project | 环境  | 差异体现在                       |
| ---------------- | ------------------- | -------------- | ----- | -------------------------------- |
| `unit`           | `src/**/*.test.ts`  | `unit`         | node  | 纯函数返回值 / 分类计数；不渲染  |
| `component`      | `src/**/*.test.tsx` | `dom`          | jsdom | 单组件渲染、props 回显；MSW 可选 |
| `integration`    | `src/**/*.test.tsx` | `dom`          | jsdom | 页面级流程 + MSW 捕获请求 body   |

- **执行层事实以 `vitest.config.ts`
  为准**，冲突时订正文档而不是改代码（沿用 #1 单一权威裁定）。
- oracle 仍按 §1.1「当前实现的可观测输出」推导；**KB 描述层卡不是断言 oracle**（C1=A）。
- 覆盖表「落盘文件 / project」列按本表填；`verify-<batch>.json` 的
  `newTestFiles` / `requiredSnippets` 仍按**扩展名分层**（8 个走
  `renderWithProviders`，2 个刻意例外），
  **不按 target 分流**，也不要给存量用例补 target 字段。
- 裁定记录：`D:/projects/crm-knowledge/docs/DECISION-REQUEST-REACT-ADMIN.md`；完整通道口径见本仓
  `docs/TEST-CONVENTIONS.md §3`。
