# DECISION-LOG — 治理裁定史与挂账台账（归档，非现行规则）

> 本文是 AGENTS.md 旧 §9「已知漂移与挂账」的归档（2026-12-14 迁出）：立法过程、订正记录、仍挂账项的统一追踪处。
> **现行规则以 `AGENTS.md` 与 `docs/TEST-CONVENTIONS.md`
> 为准**；本文不用于判卷，需要溯源或查挂账时挂载查阅。状态标记：⚠️
> = 仍挂账 / 待裁定；✅ = 已了结。旧叙事中引用的「AGENTS.md §5 / §6 / §7 /
> §9」按 AGENTS.md 唯一真源声明里的节号迁移表解析（测试纪律现位于
> `TEST-CONVENTIONS.md §2`）。

## 仍挂账（需人工裁定 / 后续动作）

- ⚠️ **A1
  · 可登录测试环境 + 管理员账号 + 种子数据（原执行清单 §3，2026-12-14 迁此）**：P4
  / 浏览器 e2e 的硬前置。现状：体验后台 302 未登录、`.env.test`
  空、无种子数据；凭证只能进 gitignore 的 `.env`，**不得入库**。
- ⚠️ **A4 · crm-e2e React admin 通道（同上迁移）**：crm-e2e 现有 7 个 Playwright
  project 全是 crm-fe 站点，无 React admin project；需 crm-e2e 侧补 admin
  project + baseURL + Page Object +
  testid 契约。本仓不留 Playwright（`TEST-CONVENTIONS.md §3`）。

- ⚠️
  **V10-01 共享判据跨批次基线冲突（2026-12-10 立案，口径 A/B/C 待裁定，D 红线 4 排除）**：根因 = 方案 B 只解决本机环境指纹，未解决「固定
  `newTestFiles`
  清单被后续批次改动」。同步远程 11 提交（本地 4 提交重放后 push）后判卷 13/14：远程
  `44cfbac` / `93cdc9b` 改动 `CrmUserSpreadPage.test.tsx` 与
  `PermPackageDialog.test.tsx`，新增 26 个无 `// assert:` 追溯的 expect ⇒
  V10-static 判红，其余 13 项全绿（3 组变异仍红→绿），判据一字未变。⚠️
  **2026-12-10
  13:43 订正**：使用者裁定「按现行标准修复触发红线的东西」⇒ 不改判据、不减边界，只给 26 个断链 expect 补
  `// assert:`（2 文件 **16 行纯插入**、零断言 / 调用点改动，12-09
  #5 先例）。全量判卷 **14/14 PASS**、3 组变异红→绿；变异闭环「删 1 条注释 →
  V10 判红 exit 1 → 备份还原 → exit 0」+ md5 / `git diff`
  双校验零残留。**补齐只消灭历史断链**：今后新增无注释 expect 仍会判红（现行标准生效），跨批次口径缺口仍挂账。**待裁定选项**（原立案单 §七，案件单随 2026-12-14 文档清理删除、git 历史可查）：**A**
  = 定位为批次门禁、跨批次后重新放行（零改动，但收窄「clone 后零配置可跑」承诺）；**B**
  =
  V10 改 diff-based 只查本批新增 expect（动判据，须单独放行 + 回归卡 + 变异红→绿）；**C**
  = `// assert:` 规范扩全仓、后续批次任务卡 /
  CI 强制（不动判据改流程，代价最大）；**D** = 移出 `newTestFiles`
  / 塞白名单（红线 4 明禁，不可选）。口径未裁定前**不改判据、不改测试文件、不塞白名单**。
- ⚠️ **MUT-G1 两文件仍未纳入 `newTestFiles`（2026-12-10，① 口径）**：远程
  `5101e36` 把 `validators.ts` 字面量换成常量 ⇒ `verify-style.json` 的 G1 变异
  `find` 命中 0 次、判卷 13/14（与 `// assert:`
  无关，V10 仍 PASS）。使用者裁定选项 ①「只对齐 G1」：`find` / `replace`
  机械对齐到
  `PASSWORD_MAX_LENGTH = 20/21`（保真、不减边界、不改断言 / 实现 / 调用点），回归卡「改坏 find
  → 13/14 判红 → 还原 → 14/14 判绿」+ md5 / `git diff`
  零残留，G1 变异仍红→绿。同轮按「修远程代码不合规」给 2 个未纳管测试文件补 16 行
  `// assert:`（41 个断链、纯插入），仓外临时判据副本下门禁闭环「删 1 条 →
  V10 判红 → 还原绿」。**两文件仍未纳入
  `newTestFiles`**，与 V10-01 跨批次口径 A/B/C（选项释义见上条挂账）一并待裁定。原回执（§十二断链补齐 /
  §十三 MUT-G1-01 回归卡全文）所在案件单随 2026-12-14 文档清理删除，git 历史可查；回归卡范式另见
  `docs/DECISION-VERIFY-OPTIONAL-FIELDS.md`（B1 拍板单 R1–R6）。

## 已了结的裁定史（按时间序）

- **ADR-001（2026-10-29 已接受）：SPA 拆分 vs RuoYi 服务端渲染**——决策本体已由
  `AGENTS.md §1` 承载（React 重写、旧 RuoYi/Thymeleaf 页面只读规格基线）。其中
  **仍现行的 RBAC 三原则**：① 安全边界**只在后端**，前端裁剪只降信息暴露面与误操作、不作防线；② 无权限**默认隐藏而非置灰**（置灰仍泄露「存在此操作」）；③ 权限码**沿用旧版字符串**（如
  `system:crmWithdrawVerify:cancel`），不重新设计命名、避免双份权威。附录A「只读数据接口由谁写」已由后续机制解答：由后端实现、经 P3c 需求包 →
  bdep 工单（CAP-32223/32225/32226/32227）落地。原文随 2026-12-14 文档清理删除，git 历史可查。
- **A2 收口 + 执行清单退役（2026-12-14）**：CI 前置（原清单 §3
  A2）按使用者既有裁定收口——测试门禁**先手动跑、暂不接CI**（太重）；不加 pre-push，改提交钩子属流程变更须人点头。
  `docs/REACT-TEST-INFRA-CHECKLIST.md`（11-12 定稿执行清单）**执行完毕退役删除**：A0
  / P0 / P1 / P2 / P2b / P3a / P3b 全部交付验收、P4 明确不启动（A1 /
  A4 挂账迁本台账上方）；纪律吸收进
  `TEST-CONVENTIONS.md §1`（工具链禁令 / 交付披露）与
  `docs/testids.md §7`（testid 命名契约），§6 门禁原则已被该真源 §2 覆盖。A3 /
  A5 / A6 均已闭合并被既有机制吸收（A3 → 真源 §3 KB 边界与周更、A5 →
  P3a 落地、A6 → B1 拍板单）。原文 git 历史可查。
- `docs/react-test-plan.md`（2026-12-09 整理）已是现行方案，分层 / 选型 / 目录 / 配置与命令均按运行事实写。其
  **§3 / §8（含 #1–#10 编号）/ §16 的节号与内容锚点保持稳定**，供
  `vitest.config.ts`、`src/test/**`
  及用例头注引用；后续整理**不要重排节号**（这些代码文件在 `verify-style.json`
  的 `mustNotChange` 里，改注释会判红）。现行约束已并入
  `TEST-CONVENTIONS.md §1`。
- **存量用例盘点结论（2026-12-09，已订正）**：
  - #3 按「文件里有没有 `// assert:`」盘点得 12 有 /
    3 无，3 个无追溯的全部是绕过 P 批次任务卡、由 CAP-32154 缺陷补齐直接产出的。结论仍成立：**漂移来自「有没有走任务卡 / 门禁」，不是谁写的**。
  - ⚠️→✅ **#5 逐 expect 追溯扫描订正**：断链实为
    **4 个文件**——除上述 3 个外，`CrmUserSpreadPage.test.tsx` 还有两处 `waitFor`
    前置守卫缺
    `// assert:`（该文件本身有 7 条 assert，文件级盘点看不出来）。⇒ 判定追溯完整性必须**按 expect 逐条扫**，不能只看文件有没有注释。**#5 已补齐**：15 个文件 /
    231 个 expect 全部可追溯（142 条
    `// assert:`）；只加注释，断言语义 / 边界 / 存量 ID 全未动。
- **三处「伪漂移」订正（别照 #3 旧盘点动手）**：① MSW handler 就地 `server.use`
  是 P3b 任务卡 §0 的裁定，`react-test-plan.md §6` 的现行目录约定也不设
  `msw/handlers/`，**不做归位**；② `useHasPerm.test.tsx` 用原生 `render`
  是刻意选择（纯 hook，不需要 QueryClient / Router / i18n）；③
  `client.flatten.test.tsx` 用 `.tsx` 是 P1 拍板 B 需要 jsdom 提供 base
  URL——P1 执行单两条前置实证的结论：MSW 契约断言捕获的是 **POST body**
  而非 URL；node project 对相对 `/api` URL 报
  `ERR_INVALID_URL`，相对路径用例必须落 dom/jsdom（原执行单随 2026-12-14 文档清理删除，git 历史可查）。**现行约束已并入
  `TEST-CONVENTIONS.md §1`「刻意例外」。**
- **GOLDEN 标准件**（判据 `scripts/verify-golden.json`，实跑 14/14
  PASS、3 组变异红→绿）；其 `baselineStatus`
  随工作区状态人审刷新，**判据值不随之改动**。标准件指针现位于
  `TEST-CONVENTIONS.md §1`。
- ✅ **#6 全量纳管（2026-12-09）**：`scripts/verify-style.json` 实跑 14/14
  PASS；判据自身回归卡「删 1 条 `// assert:` → V10 判红且整门 exit=1
  → 还原 → 绿」同一 shell 内 md5 + `git diff`
  双校验零残留。⇒ 追溯完整性此后**靠 exit code**，不靠人跑只读扫描。
- ✅ **#7 收窄版（2026-12-09，裁定 A）**：原 todo 的 `case.md ↔ spec`
  完整性**在 admin 仓无对象**（零 `case.md` / 零覆盖率文档；判据实为
  `crm-e2e/scripts/check-completeness.mjs`），且依赖当时未接通的 KB 消费通道 ⇒
  **移到 #8 之后**，不在本仓造空判据。本轮只补 `endpoints.test.ts`
  快照来源断言（3 expect / 2 条 `// assert:`）；**判据 JSON 零改动**——#6 已把
  `endpoints.test.ts` 全量纳入 `newTestFiles` /
  `forbiddenScanFiles`，新断言自动落在 V10 追溯扫描内，无需再复制一份 JSON 改差值。
- ✅ **#8 三项跨仓裁定（2026-12-09，C1 / C2 /
  C3 全 A）**：C1 只推描述层（Q-A/B 限定解释）、C2 只写映射规则不扩 F 组、C3 三分标签映射到现有双 project。KB 侧
  `kb-testcase/SKILL.md` 与 `ROUTING.md` 的 `.agents/` / `.claude/`
  双副本已同步（md5 一致）；本仓跨仓规则收进旧 §7（现
  `TEST-CONVENTIONS.md §3`）、任务卡模板 §6 加映射表、三份 golden 头注订正「待拍板」措辞。**判据脚本与
  `verify-*.json` 零改动**；正式跨库补卡仍须 dry-run 确认。裁定记录
  `D:/projects/crm-knowledge/docs/DECISION-REQUEST-REACT-ADMIN.md`，试点留痕 KB
  `sources/testcases/react-admin-spread-links-2026-12-09/`（归档 ≠ 放行）。
- **spec
  coding（规范驱动开发）已决定延后**：动机登记为「旧版 RuoYi 代码对前端不友好，需要人可读的查阅物」；将来以「旧版代码导航索引 / 只读派生物」满足，**不做规格源、不造第二份 oracle**。
- **团队协作口径**：规范只对新增生效，存量按「重构到哪个模块收哪个模块」推进；开放多人前先确保门禁能独立判卷 + 仓内入口已挂指针（已并入
  `TEST-CONVENTIONS.md §2` 第 7 条）。
- ✅ **新增用例 SOP 落地（2026-12-09）**：`docs/ADDING-TEST-CASES.md` +
  `docs/NO-CARD-CASE-LEDGER.md`。四项裁定：**一套主干 + 两个入口**（不做两套 SOP）、**`kb_ref`
  /
  caseId 非阻断项**（无卡是默认态）、**反向同步默认不回流**（选项 A：仓内台账；回流事实增量须显式立项走
  `/kb-correction`）、**卡级 / 全限定 `kb_ref`
  适用域定死**（卡级只进 admin 头注与 KB 隔离草案，正式 case.md 须全限定键，否则 F6 假红）。**判据规则零改动**：`verify-style.json`
  只按状态行刷新先例更新 `allowedNewStatus` + `_comment`，判据值一字未动。
- ✅ **项目级 skill
  `admin-add-testcase`（2026-12-09，使用者纠正落地位置）**：使用者口径「agent 无关、能随项目流转，不应该绑死在某个 agent 上，所有 agent 都能读到和使用」⇒
  **否决用户级 `~/.workbuddy/skills/`**（随人走、只对单一工具生效）。主本落本仓
  `.agents/skills/admin-add-testcase/SKILL.md`（跨 agent 通用位置、随 git 分发），逐字副本落
  `.claude/skills/`（Claude
  Code 只扫描该路径），md5 一致；`.agents/skills/README.md`
  记录双副本纪律与「skill 只是快捷方式、完整流程以仓内文档为准」。**SKILL.md 只写编排 + 指针 + 硬停机清单**，流程全文仍在
  `docs/ADDING-TEST-CASES.md`（唯一真源），不新增真源、不改判据规则。⚠️
  **代价如实登记**：WorkBuddy 侧不会自动触发该 skill，靠 AGENTS.md 指针主动读取；若将来要自动触发，须另加
  `.workbuddy/skills/` 的指针壳（派生物，本轮不做，不新增第三份副本）。
- ✅ **单仓可用口径 +
  skill 双副本纪律显式化（2026-12-09）**：使用者问「第 0 步分流引用外部库，是否意味着必须持有 crm-e2e 仓」⇒ 核对判定为**软探测依赖**：`verify-test-batch.mjs`
  / `verify-style.json` **零跨仓路径**，执行期素材（三份 GOLDEN
  / 任务卡模板 / 台账 / 漂移清单 / 契约快照 / 判卷配置）全在本仓；正式卡 9 张全在
  `spread-promotion` 一个模块，存量用例全无 `kb_ref` 仍 14/14 PASS
  ⇒ 仓缺席 ≡ 无正式卡 → 路径 B（默认态），不停机、不降门禁。已在
  `SKILL.md §0 / §2 / §4` 与 `docs/ADDING-TEST-CASES.md §1 / §7` 写明降级口径与
  `REPO_UNAVAILABLE` 回执登记，`sync/repos.env` 改为「有则解析、无则跳过」。
- ✅
  **方案 B：判据环境指纹可选化 + 共享判据入库（2026-12-10，拍板单 B1 已裁定）**：根因 =
  `verify-test-batch.mjs` 把本机 HEAD / pnpm 版本 / `git status` 终态 /
  lint 告警数当**必填**判据，提交后实测 12/14。裁定
  **B**：四个字段改「填则严格校验、不填则跳过等值、**但保留副作用检测**」；`scripts/verify-style.json`
  删本机字段后经 `.gitignore` 例外 `!scripts/verify-style.json`
  **入库共用**，clone 后零配置可跑。V2–V5 的 exit+errors / V9 / V10 /
  V11、3 组变异、V8 `unexpected===0` **全部保留**；判据值一字未动，历史
  `verify-p1/p2/p3b` 行为不变。`docs/DECISION-VERIFY-OPTIONAL-FIELDS.md`
  存拍板单 + R1–R6 回归卡 + 变异闭环 + 复核命令。（原「归档 ≠ 放行 / behind
  9 未处理」已随 push 消解，见 V10-01 订正。）
- ✅
  **测试准入判据 + 门禁快档落地（2026-12-10，CAP-32158 复盘）**：使用者问「简单需求也自动生成用例，投入产出比何在」⇒ 复盘认定「测 / 不测」此前是**隐式决策**，且该批 5 条用例中仅字典 key 断言有真实回归向量，用例计算耗时 30 秒而治理固定开销 20 分钟（变异段 = 每组 2 次全量 suite）。拍板三条：①
  **准入判据显式化**（必测 / 轻量 / 默认不测三档，测不测为开工显式拍板项、禁止氛围推断，对称性不是理由）→ 全文落
  `ADDING-TEST-CASES.md §1.0` + 紧凑版进纪律文件 + 覆盖表说明（`TASK-CARD-TEMPLATE.md §1.1`）；②
  **断言级新增（零实现分支改动）可走快档
  `--skip-mutations`**，红→绿证明义务不减 → 落 `ADDING-TEST-CASES.md §2`；③
  skill 双副本同步（§2 编排表加步骤 -1 准入行，md5 一致）。**判据脚本与
  `verify-style.json`
  零改动**。CAP-32158 已产出的 5 条用例按新判据属「超配但已付价」，**不回删**（台账 #16/#17 留痕即可），下一工单起按新判据执行。
