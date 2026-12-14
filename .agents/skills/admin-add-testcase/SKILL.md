---
name: admin-add-testcase
description: crm-admin 新增 vitest 用例 SOP 编排。
---

# 新增用例编排（/admin-add-testcase）

> **本 skill 是编排，不是规范。** 唯一真源（**引用不复制**）：
> `docs/ADDING-TEST-CASES.md`（流程 / 三层卡 / 反向同步 / 停机边界）、
> `docs/TEST-CONVENTIONS.md §2`（不可协商纪律）、`docs/TASK-CARD-TEMPLATE.md`（覆盖表 /
> JSON 差值 / 12 行指令 / 停机条件）、本批
> `scripts/verify-<batch>.json`（判卷）。本文件**不抄红线全文、不写行号、不写会增长的计数常量**；口径变了改真源文档，这里只同步指针。
>
> **双副本与 agent 无关性**：主本在
> `.agents/skills/`（跨 agent 通用位置，随仓库分发）； `.claude/skills/`
> 下是**逐字副本**，只因 Claude
> Code 只扫描该路径。改主本必须同步副本并校验 md5。不扫描 skill 目录的 agent
> **不必安装**：skill 只是快捷方式，读 `AGENTS.md §4` 指针按手册执行即等效触发。

## 0 · 适用与仓根校验（先做，别在错仓开工）

- **触发词**：「给 X 加用例」「补测试」「新增用例」「/admin-add-testcase」。
  **适用**：仅 crm-admin 执行层新增 / 扩展 vitest 用例（`*.test.ts(x)`）。
- 目标仓 = **crm-admin**。当前会话 workspace 常是 `crm-knowledge`，先确认存在
  `vitest.config.ts` +
  `scripts/verify-style.json`（**唯一入库的共享全量判据**）再继续；
  `docs/VERIFY-BATCH-TEMPLATE.json` 是新批次复制起点，其余
  `scripts/verify-*.json` 是被忽略的本机临时产物；跨仓路径**有**
  `sync/repos.env` / OS 环境变量时按其解析，
  **无则跳过**——skill内不写死本机绝对路径。
- **单仓可用（默认态）**：只持有 crm-admin 也能跑完六步。第 0 步只是**探测**
  `<crm-e2e>/test-cases-vitest/<module>/`；
  **仓缺席 ≡ 该模块无正式卡 → 直接路径 B**，不停机、不补引用、不降门禁。缺 crm-e2e 只损失「路径 A 的卡边界清单与卡↔用例对账」，缺 KB 只损失可选事实源与裁定溯源。分类 / 覆盖表 / 判卷 / 变异 / 台账全部在本仓闭环。
- **不在范围**：KB 用例转译 / 分发（`/kb-testcase`）、Playwright
  e2e（`crm-e2e`）、跨库写入（须 dry-run 清单 + 人确认）、后台配置写入实跑（红线 9 + 单独开测窗口）。
- 与 `/kb-testcase` **单向分工**：它管 KB
  → 描述层卡，本 skill 管 admin 执行层；不互判、不合并触发词、不给 admin 门禁加跨仓判据。

## 1 · 必读顺序

1. `AGENTS.md §0`（唯一真源 / 入口一致性）、`docs/TEST-CONVENTIONS.md §2`（纪律与分流引言 + 测试准入判据）
2. `docs/ADDING-TEST-CASES.md`
   全文（尤其 §1.0 准入分流「测 / 不测」、§1 有卡 / 无卡分流、§3 `kb_ref`
   双格式、§5 反向同步、§6 停机边界）
3. `docs/TASK-CARD-TEMPLATE.md` 的 §1.1 / §1.2 / §1.3 / §2 / §3 / §6
4. `scripts/verify-style.json`（**入库共享判据，默认直接跑**；本机环境指纹字段可选，裁定见
   `docs/DECISION-VERIFY-OPTIONAL-FIELDS.md`）；只有开新批次才复制
   `docs/VERIFY-BATCH-TEMPLATE.json` 改差值（本机产物、被 `.gitignore` 忽略）+
   `docs/NO-CARD-CASE-LEDGER.md`
5. 三份 `GOLDEN-REF` 用例（写之前照形状，不另创写法）

## 2 · 六步编排

| 步  | 动作                                                                                                                                                   | 谁                                     | 产出                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | ------------------------ |
| -1  | **测试准入分流**：按 `docs/ADDING-TEST-CASES.md §1.0` 判「测 / 不测」（必测 / 轻量 / 默认不测；对称性不是理由）；裁定「默认不测」即收工并登记依据      | **人**（agent 给建议，不得按氛围推断） | 一行裁定（含档位与依据） |
| 0   | 分流：探测 `<crm-e2e>/test-cases-vitest/<module>/*.case.md`；无卡**或仓缺席** → 路径 B（默认态）                                                       | agent                                  | 一行分流结论             |
| 1   | 三问分类 + 代码锚点 → 映射 `.test.ts`/unit、`.test.tsx`/dom                                                                                            | agent                                  | 分类与落点               |
| 2   | **交出覆盖表模板，等人填边界最低集 + 证据列**                                                                                                          | **人**                                 | 覆盖表（唯一不能外包）   |
| 3   | **默认直接跑 `scripts/verify-style.json`**；只有开新批次才复制改差值，**无上批 → `docs/VERIFY-BATCH-TEMPLATE.json`**（**不写新执行单、不改判据脚本**） | agent                                  | 本批 JSON（仅新批次）    |
| 4   | 按 §1.3 的 12 行指令写用例；撞墙停机带原始输出                                                                                                         | agent                                  | 用例文件                 |
| 5   | 跑门禁 → 变异红→绿 → `git diff` 空 → 贴 stdout                                                                                                         | 机器                                   | exit code                |
| 6   | 回执只填机器判不了的三样 + 台账追加一行                                                                                                                | agent                                  | 回执 / 台账行            |

> **步骤 2 是硬停点**：覆盖表未由人填、或某条边界没有可定向证据 →
> `STOP`，交出空模板等待。
> **不得替人定边界，也不得提前替执行者排雷**（`TASK-CARD-TEMPLATE.md §0`
> 分工）。两条路径共用这六步，**门禁标准不因无卡而降低**；`kb_ref` /
> caseId 是非阻断项，不填不停机、不自编、不因此等待 KB 补卡。
>
> **步骤 -1 是编排的第一步**：「测 / 不测」裁定不落地就不得进步骤 0；裁定「默认不测」⇒ 编排终止（不建文件、不动判据、台账不加行），工单回执登记「测试裁定：不测 + 依据」。断言级新增可按
> `ADDING-TEST-CASES.md §2` 走门禁快档 `--skip-mutations`（红→绿证明义务不减）。
>
> **步骤 0 是软探测，不是前置依赖**：探测不到 crm-e2e 仓时在回执「口径差异披露」登记一行
> `REPO_UNAVAILABLE`，供人判断该模块上游是否可能有卡；**不构成停机项**。

## 3 · 硬停机清单（命中即停，不得自行跨过）

- 想编 C-ID / 补 `kb_ref` / 生成正式 `case.md` 才能继续 → 停（手册 §5 选项 A）
- 想改断言 / 调用点 / 判据换绿、想给门禁加「必须有
  `kb_ref`」 → 停（C5；判据变更须单独放行 + 回归卡 + 变异）
- 期望值从实现推不出、卡与实现冲突 → 停，走 Q 澄清，不猜口径（R-8）
- 真实网络 / 真实登录请求与重试 / 配置写入 / commit / push / 后续批次 → 停
- 变异不红、还原不绿、`git diff` 非空 → 停
- 把卡级 `kb_ref` 写进 crm-e2e 正式 case.md → 停（F6 反查不到会判假红）

## 4 · 可复制复核命令（在 crm-admin 仓根执行）

```bash
# 入口一致性
node -e "const fs=require('fs');const t=fs.readFileSync('CLAUDE.md','utf8').replace(/\r\n/g,'\n').trim();console.log('CLAUDE.md:',t==='@AGENTS.md'?'ENTRY_OK':'ENTRY_DRIFT')"

# 分流：仓缺席与无卡同结果（有 sync/repos.env / OS env 时按其解析跨仓路径）
test -d ../crm-e2e && ls ../crm-e2e/test-cases-vitest/<module>/*.case.md 2>/dev/null || echo 'NO_FORMAL_CARD -> 路径 B'

# 存量用例未被自编引用污染
grep -rnE 'kb_ref|caseId|C-M[0-9]+-' src --include='*.test.ts' --include='*.test.tsx' || true

# 唯一验收权威（入库共享判据，clone 后零配置；开新批次才换本批 JSON）
node scripts/verify-test-batch.mjs --config scripts/verify-style.json
```

## 5 · 验收（行为性）

新会话说「给 X 加用例」→ 按 §2 先走步骤 -1 准入分流（裁定「默认不测」即收工登记，不建文件）；要测则继续完成分流并**停在步骤 2 等覆盖表**
→ 人填完 → 自动改 JSON
/ 写用例 / 跑门禁 / 登记台账。通过标准：① 步骤 -1 有显式裁定（或收工依据）② 不编 C-ID
③ 不停机等卡 ④ 不改断言换绿 ⑤ 门禁 exit=0 且变异红→绿（快档则按 §2 快档义务）⑥ 台账有对应行（「默认不测」除外）。

**`归档 ≠ 放行`**：默认不 commit / push，不跑后续批次，不做浏览器验证。
