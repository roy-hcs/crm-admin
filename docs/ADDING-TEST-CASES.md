# 新增测试用例 SOP（crm-admin）

> **适用**：在本仓新增 / 扩展 vitest 用例（`src/**/*.test.ts(x)`），无论有没有 KB 用例卡。
> **不适用**：跨库写入、Playwright e2e（归
> `crm-e2e`）、后端集成测试、覆盖率门槛。
> **上位文件（引用不复制，冲突以其为准）**：`docs/TEST-CONVENTIONS.md §2`（不可协商纪律）、
> `docs/TASK-CARD-TEMPLATE.md`（分工 / 覆盖表 / JSON 差值 /
> 12 行指令 / 停机条件 / 回执）、
> `scripts/verify-<batch>.json`（本批判卷基线）、`docs/react-test-plan.md`（现行体系方案）。
> **裁定依据**：`crm-knowledge/docs/DECISION-REQUEST-REACT-ADMIN.md`（C1/C2/C3 全 A）。

**一句话总原则：一套主干、两个入口。**「有卡 / 无卡」只改变**输入来源、 `kb_ref`
处理、覆盖表证据列**三处；分类、覆盖表、判据、门禁、变异、回执、边界纪律**完全相同**，门禁标准不因无卡而降低。不要维护两份 SOP——两份必然漂移。

---

## 0. 先分清三种「卡」（开工前必读，别停机等卡）

| 层               | 位置                                           | 内容                                                     | 覆盖面                               | 在本 SOP 里的角色                                                          |
| ---------------- | ---------------------------------------------- | -------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------- |
| **KB 功能卡**    | `crm-knowledge/features/**/*.md`               | 业务事实：路径、权限标识、配置 key、端点、字段、状态分支 | 按模块铺开，远多于用例卡             | 只读事实源，**所有路径都可用**；`kb_ref` 指向它                            |
| **KB 大纲卡**    | `crm-knowledge/drafts/*.cases.md`              | 测试同事人工用例（xmind 等）转译的大纲                   | 集中在少数试点模块，且含模板         | 线索 / 背景；属 KB 上游，不是 admin 的执行依据                             |
| **正式描述层卡** | `crm-e2e/test-cases-vitest/<module>/*.case.md` | 带真 C-ID、`kb_ref`、边界清单的可审阅卡                  | 集中在 `spread-promotion` 等个别模块 | **路径 A 的输入**；其 `vitest-cards.json` 多为 `pending / spec_file: null` |

⚠️ 结论：**缺的是 C-ID 级用例卡，不是 KB 事实**。测试同事只给一小部分用例留档，所以「不基于卡」是**常态默认值**，不是二等公民、不是待补卡欠账。本仓全量门禁覆盖的存量用例**全部无
`kb_ref` / caseId**，仍 14/14 PASS—— `verify-style.json` 的 V10 只查
`// assert:` 追溯，**不查 `kb_ref`**。

> 复核现状（不写死会增长的计数，用命令取）：
> `test -d ../crm-e2e && ls ../crm-e2e/test-cases-vitest/*/*.case.md || echo NO_FORMAL_CARD`、
> `ls ../crm-knowledge/drafts/*.cases.md`、
> `grep -rl 'kb_ref' ../crm-knowledge/features/ | wc -l`。仓路径**有**
> `crm-knowledge/sync/repos.env` / OS 环境变量时按其解析，
> **仓缺席则跳过**；不在本文档写死绝对路径。

---

## 1. 入口分流（开工第一件事）

### 1.0 测试准入分流：先判「测 / 不测」，再判有卡 / 无卡（⭐ 2026-12-10 使用者拍板）

> 「有卡 / 无卡」分流的是**怎么测**；本节分流的是**要不要测**。不判准入直接开工，就是「为生成用例而生成用例」的来源（CAP-32158 复盘：简单漂移修复配了 5 条低边际价值用例，用例计算耗时 30 秒，治理固定开销 20 分钟）。

**测 / 不测是显式拍板项**（任务开工时由人定，或 agent 给建议后向人问一句），
**禁止 agent 按「仓里用例文化」氛围自行推断**——现行规范没有任何一行要求功能修复必须配用例；推断不出来的就问，不默认「测」。

| 档                      | 判定（按改动点逐个判，满足任一「必测」情形即该点必测）                                                                                                                                    |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **必测**                | 新增 / 修改逻辑分支（分类器、计算、状态机）；跨系统契约（字典 key、端点载荷形状、权限标识、配置 key）；有缺陷前科的行为（工单 / 漂移清单里 ❌→修复 过的同一行为）；复杂函数首次被用例覆盖 |
| **轻量（默认 1~2 条）** | 必测点本身极小且无分支（如「字典 key + 标签展示」）：只锁风险最高的**一个**锚点（通常 = 跨系统契约，或工单主目标页的一条主路径断言），不铺开                                              |
| **默认不测**            | 纯 i18n 条目补充（文案由漂移复核轮兜底）；纯样式；无逻辑的展示映射「补条目」类；服务端行为的前端透传（与服务端同受保护）                                                                  |

**对称性不是理由**：同一改动落在 N 个页面 / 列 / 表单，默认只测风险最高的**一个**
锚点，其余靠同构推断；不另测的页在覆盖表显式写「同构不另测」，不为对称铺用例。

**改动类型 → 测试动作速查**（配合上表三档使用，2026-12-14 补）：

| 改动类型                        | 层级    | 默认动作                                                                                              |
| ------------------------------- | ------- | ----------------------------------------------------------------------------------------------------- |
| 缺陷修复（有复现路径）          | L1 / L3 | **必测**：先锁回归锚点（修复前变异红 → 修复后绿），锚点注明工单号 + 可观测输出                        |
| 新页面 / 新弹窗                 | L3      | 组件集成：提交体（MSW 捕获请求）+ 回显 + 权限门控；testid 先登记 `docs/testids.md`（命名契约见其 §7） |
| 纯函数新增 / 修改               | L1      | **必测**：分支覆盖 1~2 条，放 `src/lib` 同目录                                                        |
| API hook 新增 / 修改            | L2 + L3 | 契约：调用点进快照或白名单评估（≤10 条，到期机制）；L3 断请求形状                                     |
| 字典 key / 权限标识等跨系统契约 | L2      | **必测**（契约类），落契约层或锚点断言                                                                |
| 纯 i18n / 纯样式 / 无逻辑映射   | —       | 默认不测（漂移复核轮兜底），登记依据                                                                  |
| 判据 / 基建 / 配置改动          | —       | 不属用例范畴：走 `docs/TEST-CONVENTIONS.md §2` 第 4 条判据变更流程（单独放行 + 回归卡 + 变异红→绿）   |

裁定「默认不测」⇒
**本 SOP 到此收工**：不建用例文件、不动判据、台账不加行，工单回执登记一行「测试裁定：不测 + 依据」。裁定「必测 / 轻量」⇒ 继续 §1.1 的有卡 / 无卡分流，后续主干与门禁完全一致、标准不因改动小而降低（见 §2 快档）。

### 1.1 有卡 / 无卡分流（准入判过「测」之后的第二道）

**判据只有一条：该模块有没有「正式描述层卡」**。

- **正式卡** = 落在 `crm-e2e/test-cases-vitest/<module>/`、带真实 C-ID、`id`
  非占位、 `status` 非 `draft` / `blocked` 的 `*.case.md`。
- **不算正式卡**：`crm-knowledge/sources/testcases/**`
  下的隔离草案（`status: draft`、 `CANDIDATE-NOT-ASSIGNED`
  之类占位 id）、`drafts/*.cases.md` 大纲、只在 `vitest-cards.json` 里挂
  `pending` 的条目。**归档 ≠ 放行**（`docs/TEST-CONVENTIONS.md §3` 仍停机项）。
- 判定不了就**按路径 B 走**：`kb_ref` / caseId 是**非阻断项**（与 `testid`
  同级，见 `docs/TEST-CONVENTIONS.md §2`
  第 6 条）。**不停机等卡、不自编 ID、不据此降门禁**。
  **只持有本仓同样适用**：crm-e2e 仓缺席 ≡ 该模块无正式卡 → 路径 B，回执「口径差异披露」可登记一行
  `REPO_UNAVAILABLE`（不是停机项）。缺 crm-e2e 只损失路径 A 的卡边界清单与卡↔用例对账；缺 KB 只损失可选事实源与裁定溯源 —— 分类 / 覆盖表 / 门禁 / 变异 / 台账均在本仓闭环（`verify-test-batch.mjs`
  与本批 JSON 零跨仓路径）。

|              | 路径 A · 有正式卡                  | 路径 B · 无正式卡                                 |
| ------------ | ---------------------------------- | ------------------------------------------------- |
| 输入         | 卡的边界清单 + 当前实现            | 当前实现 + 可核实的一手事实（§4）                 |
| `kb_ref`     | 可填头注作**单向引用**，按 §3 验真 | 不填；不编 caseId；可只读引用 KB 功能卡取业务事实 |
| 覆盖表证据列 | 「来源卡 ID」+ 实现锚点            | 实现锚点 / 清单条目（必填）                       |
| 主干 §2      | **完全相同**                       | **完全相同**                                      |

---

## 2. 共用主干（两条路径逐字相同）

| 步  | 动作                                                                                                                           | 权威 / 验收                                                                                                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | 选模块 → 按 §1 分流                                                                                                            | 本 SOP §1；判不了走 B                                                                                                                                                                                                                                             |
| 1   | **分类先于转译**：三问 + 代码锚点，按 `TASK-CARD-TEMPLATE.md §6` 映射落点                                                      | `crm-knowledge/.agents/skills/kb-testcase/ROUTING.md §2`；**缺省分类不是 e2e**；`unit → *.test.ts / unit (node)`、`component + integration → *.test.tsx / dom (jsdom)`                                                                                            |
| 2   | **人定覆盖表**：边界最低集 + 落盘文件 / project + **证据列**                                                                   | `TASK-CARD-TEMPLATE.md §1.1`；oracle 恒为**当前实现的可观测输出**，期望值先读实现推导；回执写「输入 → 期望 → 实现文件:行号」，禁止编（R-8）                                                                                                                       |
| 3   | **默认直接跑入库共享判据 `scripts/verify-style.json`**；只有开新批次才复制改差值（无上批 → `docs/VERIFY-BATCH-TEMPLATE.json`） | `TASK-CARD-TEMPLATE.md §1.2`；**不写新执行单**；`mutations.find` 全文件唯一；`requiredSnippets` 按扩展名分层，别删刻意例外。其余放行单是本机临时产物、已被 `.gitignore` 忽略，别 `git add -f`；本机环境指纹字段可选，见 `docs/DECISION-VERIFY-OPTIONAL-FIELDS.md` |
| 4   | 按 `TASK-CARD-TEMPLATE.md §1.3` 的 12 行指令写用例                                                                             | 逐 expect 可证伪 `// assert:`、MSW 就地 `server.use`、`renderWithProviders`（两个刻意例外按 `docs/TEST-CONVENTIONS.md §1`）；先照三份 `GOLDEN-REF` 形状                                                                                                           |
| 5   | 跑门禁 + 变异红→绿 + `git diff` 空                                                                                             | `node scripts/verify-test-batch.mjs --config scripts/verify-style.json`（开新批次才换本批 JSON），**以 exit code 为准**，只读扫描只作预检                                                                                                                         |
| 6   | 回执只填三样 + 贴门禁 stdout；**登记台账**                                                                                     | `TASK-CARD-TEMPLATE.md §2 / §4`；人审只看 exit code + 裁定披露 + 抽查边界有无缩水；`docs/NO-CARD-CASE-LEDGER.md` 追加一行                                                                                                                                         |

**人审三件事**（`TASK-CARD-TEMPLATE.md §2`）：看 `PASS n/n` 与 exit
code、读「期望值推导 / 口径差异披露」、抽查业务语义与「有没有为凑绿缩小边界」。门禁判不了边界够不够，覆盖表仍由人定。

**门禁快档 `--skip-mutations`（⭐
2026-12-10 拍板，治「小改动付全价」）**：小改动走满档门禁时，变异段是固定大头（每组变异 =
2 次全量 suite）。满足**全部**条件可走快档：① 本批只新增 / 扩展 `*.test.ts(x)`
与判据 JSON 差值，**零实现文件改动**；或本批锁定的实现行为其变异义务已按满档 JSON 变异组、或人工红→绿留痕另行闭环。② 跑法：`node scripts/verify-test-batch.mjs --config scripts/verify-<batch>.json --skip-mutations`（V1–V11 照常，exit
code 权威不变，仅跳过变异段）。③ **红→绿证明义务不减**：临时删本批任意一条
`// assert:` → 门禁 V10 判红且 exit=1
→ 还原 → 绿（#6 回归卡先例）；本批若锁定了新实现行为而未配 JSON 变异组，该实现点变异须人工闭环留痕（改坏 → 红 → 还原 → 绿 +
md5 / `git diff`
双校验，12-10 订正先例）。快档 / 满档的选用归覆盖表拍板人，回执披露走了哪档。

---

## 3. 路径 A · 有正式卡，只多做 4 件事

1. **验真**：`kb_ref` 反查 KB 真实功能卡；确认 C-ID 按 `ID-CONTRACT.md §3`
   已占槽位。 **不改卡、不自编、不回填占位**。
2. **只取「测什么」**：抽业务口径 / 配置 key
   / 端点 / 字段 / 状态分支 → 进覆盖表。卡的「预期结果」是**描述层口径，不是
   `expect()` 值**——KB 不写断言 / oracle（`C1=A`）。与实现冲突 →
   **停机披露**，走 Q 澄清或 `/kb-correction` 由人裁定；
   **不许改实现、改卡、改断言换绿**（C5）。
3. **映射**：`target` 只作语义标签 →
   `TASK-CARD-TEMPLATE.md §6`；覆盖表加「来源卡 ID」列。用例头注可写 `kb_ref` /
   caseId 作**单向引用**，**不强制、不进判卷、不给 admin 门禁加「必须有 kb_ref」规则**（C2=A）。
4. **对账**：回执写「卡 ↔ 用例」对应关系供人抽查；两边不互相判卷，跨层套用 = 假红。

### `kb_ref` 双格式适用域（必须定死，否则 F6 假红）

| 格式         | 例子                         | 允许用在                                           | 禁止用在                                  |
| ------------ | ---------------------------- | -------------------------------------------------- | ----------------------------------------- |
| **卡级**     | `kb:rebate.spread-promotion` | crm-admin 用例头注、覆盖表证据列、KB 隔离草案      | `crm-e2e` 正式 `case.md` 的 `kb_ref` 字段 |
| **全限定键** | `kb:<卡id>#<C-M<n>-<nn>>`    | `crm-e2e` 正式 `case.md`、`ID-CONTRACT.md §3` 对账 | 无上游大纲卡时凭空拼（会造孤儿）          |

依据：`crm-e2e/scripts/check-contracts.mjs` 的 **F6** 用 `cardIndex`（来自 KB
`drafts/` 大纲卡）反查 `kb_ref`；`check-contracts.mjs` 的 **F4**
要求全限定键。卡级引用进了正式 case.md 会「反查不到」判 ERROR。⚠️ 试点隔离草案
`SPREAD-LINKS.draft.case.md` 用的是**卡级**，它只在 KB `sources/testcases/`
内成立，**不能照搬进 crm-e2e 正式目录**。

---

## 4. 路径 B · 无正式卡，只多做 3 件事

1. **边界来源白名单**（只认可核实的一手事实，括号里是可定向地址）：
   - 当前实现的可观测输出（`src/**` 文件 + 符号 / 行为）——**唯一 oracle**；
   - atlas 生成物快照与契约层（`src/test/contract/admin-paths.json`、`endpoints.test.ts`）；
   - 漂移 / 缺口清单（`docs/react-feature-drift-analysis.md`、`docs/react-migration-gap-analysis.md`）；
   - 缺陷单与口径记录（如 CAP-32154 / CAP-17682 /
     CAP-31939，见存量用例头注与任务卡）；
   - 本仓批次任务卡覆盖表（`docs/P2-TASK-CARD.md`）；
   - 旧版 release / RuoYi 页面**只读对照**——**只用于发现差异，绝不当 oracle**。
2. **证据必填**：覆盖表每条边界写「实现文件 + 符号 / 行为」或「清单条目」。测试同事口头、未留档的用例**只能当线索**，必须实现侧证实；推不出期望值 → 按
   `TASK-CARD-TEMPLATE.md §3.4` **停机**，写清卡在哪一行，不猜口径（R-8）。
3. **不补引用**：不填
   `kb_ref`、不编 caseId、**不停机等卡**。仍可只读引用 KB 功能卡拿业务事实（路径、权限标识、配置 key），只是没有 C-ID。

**其余与 §2 完全一致，门禁标准不降。**

---

## 5. 反向同步：默认**不回流**（使用者裁定 A）

| 选项                     | 内容                                                                                                                                                                          | 状态           |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| **A · 默认**             | 用例**不回流 KB**；在本仓 `docs/NO-CARD-CASE-LEDGER.md` 维护「模块 × 用例 × 边界来源 × 证据」台账。将来该模块补出正式卡时**单向对账回填** `kb_ref`（仍须 dry-run + 正式编号） | ✅ 本 SOP 采用 |
| **B · 可选，须显式立项** | 只把**事实增量**回流 KB 功能卡：由人在 KB 会话发起 `/kb-correction`，人裁定业务口径，注明来源「admin 实现核对 / 缺陷单」。按模块或季度做，**不是每批**，不造第二份 oracle     | ⏸ 未放行      |
| **C · 禁止**             | 给每个无卡用例生成正式 `case.md` + C-ID + 审阅页                                                                                                                              | ❌ 见下        |

**C 不是「麻烦一点」，是现有判据会直接判红**：

- `crm-e2e/scripts/check-contracts.mjs` **F6**：`kb_ref` 必须反查到 KB `drafts/`
  大纲卡；没有上游大纲就 ERROR，合法化得先建大纲卡并按 `ID-CONTRACT.md §3`
  占号。
- `crm-e2e/scripts/check-completeness.mjs` **U3**：`spec_file` 相对
  **vue3 仓根**。写 admin 路径 → C1 ERROR；不写 → C2 要求 `deferred + reason` /
  `blocked_by`，而 **C4 禁止「未生成 / 待补产物」类理由**。现有
  `vitest-cards.json` 的 `pending / spec_file: null / deferred: false`
  本身就在这条链上未闭环。
- 跨库写入须 dry-run 清单 + 人确认 + `.plain.md` 侧车 + `pnpm review:ui` （KB
  `kb-testcase/SKILL.md` 步骤 6 / 步骤 8）；`DECISION-REQUEST-REACT-ADMIN.md`
  的「仍停机」明写**本通道未获写入授权**。
- 从 `.test.tsx` 反推 `case.md` 会把「当前实现」写成「业务口径」——正是 spec
  coding 被延后的同一个理由（`docs/DECISION-LOG.md`：不做规格源、不造第二份 oracle）。

一句话：**KB 是上游事实源，不是 admin 用例的镜像**。若目的是让测试同事看覆盖率 / 进度，用台账导出只读视图；若目的是修正 KB 事实，走 B，由人裁定。

---

## 6. 停机边界（命中即停，带原始输出回报）

通用停机条件见
`TASK-CARD-TEMPLATE.md §3`（5 条，**引用不复制**）。本 SOP 额外三条：

1. 想给无卡用例**编 C-ID / 补 `kb_ref` / 生成正式 `case.md`**
   才能继续 → 停，按 §5 走 A 或立项 B。
2. 想给 admin 门禁**新增「必须有
   `kb_ref`」之类的跨仓判据**才能继续 → 停。判据变更须「单独放行 + 回归卡 + 变异红→绿」（`docs/TEST-CONVENTIONS.md §2`
   第 4 条）。
3. 期望值只能从 KB 卡 / 旧后台业务描述推、实现侧证实不了 → 停，走 Q 澄清，不许拿它当 oracle。

**不许做的事**（沿用红线，不在此重列全文）：不改断言 / 调用点换绿（C5）、不减少边界、不批量重写存量、不自裁事实、不提前改配置或发写请求（KB 红线 9）、不自动 commit
/ push。

---

## 7. 复核命令（可复制，在 crm-admin 仓根执行）

```bash
# 1) 入口一致性（改 AGENTS.md / 提交前必跑）
node -e "const fs=require('fs');const t=fs.readFileSync('CLAUDE.md','utf8').replace(/\r\n/g,'\n').trim();console.log('CLAUDE.md:',t==='@AGENTS.md'?'ENTRY_OK':'ENTRY_DRIFT');console.log('component-construction.md:',fs.existsSync('.claude/rules/component-construction.md')?'OK':'MISSING')"

# 2) 分流：仓缺席与无卡同结果（有 sync/repos.env / OS env 时按其解析跨仓路径）
test -d ../crm-e2e && ls ../crm-e2e/test-cases-vitest/<module>/*.case.md 2>/dev/null || echo 'NO_FORMAL_CARD -> 路径 B'

# 3) 存量用例是否全无 kb_ref / caseId（应无输出；有输出说明有人自编了引用）
grep -rnE 'kb_ref|caseId|C-M[0-9]+-' src --include='*.test.ts' --include='*.test.tsx' || true

# 4) 本批唯一验收权威
node scripts/verify-test-batch.mjs --config scripts/verify-<batch>.json

# 5) 文档格式（提交钩子会跑 prettier，先自查）
pnpm exec prettier --check docs/ADDING-TEST-CASES.md docs/NO-CARD-CASE-LEDGER.md
```

> `scripts/verify-<batch>.json` 的 `allowedNewStatus`
> 是**放行单状态记录**：新增文档 / 用例带来的状态行由人审刷新该数组并在
> `_comment` 写理由， **判定规则与判据值（`expected` / `assertMaxDistance` /
> `forbiddenPatterns` / `mutations` / `requiredSnippets` /
> `mustNotChange`）一字不动**，沿用 `docs/DECISION-LOG.md`
> 记录的状态行刷新先例。

---

## 8. 维护纪律

- 本手册与台账都是**仓内文档**，不触发跨库写入；改它们不需要 KB 侧授权。
- 引用一律用**节号 + 内容锚点**，不写行号、不写会增长的计数常量（`react-test-plan.md §13`）。
- 台账**按批追加**、不重写历史行；每行证据必须是可定向的一手事实，禁止写「按现状回归」。
- 若将来要把「来源声明」做成机器判据（V12 之类），须**另拍**
  「单独放行 + 回归卡 + 变异红→绿」；本 SOP **不含任何判据变更**。
- `AGENTS.md` 是唯一全文真源：**只挂指针，不复制本手册正文**（`AGENTS.md §0`），
  `CLAUDE.md` 恒为一行 `@AGENTS.md`。
