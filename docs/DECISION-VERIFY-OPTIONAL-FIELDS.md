# 拍板单 B1 · 判据环境指纹可选化 + 共享判据入库

> 状态：**已裁定并执行**（2026-12-10）。放行依据 = 使用者「提交 commit，然后开始方案 b」；上一轮已给出 A/B/C 三条路径与代价，使用者选「先做 A，B 另立一轮」，本轮即该轮。本文是裁定留痕 + 回归卡，不是新规范；纪律全文仍以
> `docs/TEST-CONVENTIONS.md §2` 为准。

## 一、编号与状态

| 项         | 内容                                                                                                                                                      |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 编号       | **B1**                                                                                                                                                    |
| 状态       | 已裁定 = **选项 B**；已实施，回归卡与变异闭环见 §六                                                                                                       |
| 是否动判据 | **是**。动 `scripts/verify-test-batch.mjs` 3 处等值判断 + 2 处注释；动 `scripts/verify-style.json` 的 5 个本机字段与 `_comment`；`.gitignore` 加 1 条例外 |
| 归档       | A 轮已提交 `26957c1`（使用者本轮授权）；**B 轮改动默认不 commit / push**；`develop` 的 `behind 9` 未处理                                                  |

## 二、一句话问题

批次判卷配置把**本机环境指纹**（HEAD 短 hash / pnpm 版本 / `git status` 终态 /
lint 告警数）当成**必填判据**，导致：① 同事 clone 后必须自建一份本机放行单才能跑门禁；② 任何人一提交，这份配置立刻过期判红。

## 三、为什么停机

`docs/TEST-CONVENTIONS.md §2`
第 4 条：「绿必须能被改红：变异走『改实现 → 红 → 还原 → 绿 → `git diff`
为空』闭环；**判据变更须『单独放行 + 回归卡 + 变异红→绿』**」。同节第 5 条「边界只增不减」。agent 无权自行放宽判据，须人裁定「跳过等值比较」是否属于减边界。

## 四、事实证据（逐字原文 + 可定向地址）

1. `crm-admin/scripts/verify-test-batch.mjs:98`（改前）：
   `rec('V1-pnpm', v.code === 0 && v.out.trim() === cfg.pnpmVersion, ...)` ——
   `pnpmVersion` 缺失时 `undefined`，恒判红。
2. 同文件 `:137`（改前）：
   `const ok = l.code === 0 && errors === cfg.expected.lintErrors && warnings === cfg.expected.lintWarnings;`
   —— 告警数跨机器可能不同。
3. 同文件 `:158`（改前）：
   `rec('V7-head', head === beforeHead && head.startsWith(cfg.expectedHead), ...)`
   —— 提交推进 HEAD 即过期，且 `expectedHead` 无法自指。
4. 同文件 `:87`（**改前已存在，本轮未改**）：
   `const baseline = cfg.baselineStatus || beforeStatus;` —— 不填
   `baselineStatus` 时自动退化为「跑前 vs 跑后」快照，脚本原生支持跨机器。
5. 同文件
   `:91`：`rec('V8-status', unexpected.length === 0 && removed.length === 0, ...)`
   —— 要求 `removed === 0`，所以提交后整批状态行消失必然判红。
6. 实测（提交 `26957c1` 后复跑 `--config scripts/verify-style.json`）：
   `FAIL V7-head head=26957c1 expected=088482c`、`FAIL V8-status ... removed=7`，**12/14**，其余 12 项含 V2
   15/15 tests 98/98、3 组变异红→绿全绿。
7. `.gitignore:30`（A 轮）：`scripts/verify-*.json`；A 轮新建
   `docs/VERIFY-BATCH-TEMPLATE.json`，其 `_fillGuide`
   把四个本机字段标成「必填」。

## 五、选项（动作 / 影响 / 代价 / 是否动判据）

| 选项           | 动作                                                                       | 影响                                                                                         | 代价                                                         | 动判据           |
| -------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------- |
| A · 只刷状态行 | 每次提交后手填 `expectedHead` + `baselineStatus`                           | 一次性恢复 14/14                                                                             | 每人每次提交都要刷；clone 后仍无基线；协作问题不解           | 否               |
| **B（采纳）**  | 四个字段改「**填则严格校验、不填则跳过等值**」；判据去掉本机字段后入库共用 | clone 后 `--config scripts/verify-style.json` 直接跑；工作区零本机放行单；提交不再使门禁过期 | 动判卷脚本 3 处 + 配置形态；须回归卡 + 变异闭环              | **是**           |
| C · 直接删校验 | 删掉 V1 / V7 的等值判断                                                    | 短期最省事                                                                                   | 「填错值应判红」的能力消失，历史归档批次行为被改；违反红线 4 | 是（且不可接受） |

**推荐 B 的理由**：跳过的是**环境指纹等值**，不是测试覆盖判据。`V2` 用例数、`V3`
typecheck、`V4` coverage、`V5` lint 的 exit code 与 errors、`V9`
14 个 watched 文件 hash、`V10` 逐 expect 追溯、3 组实现变异红→绿、`V11`
清理，以及 `V7` 的 `head === beforeHead`（判卷期间无新 commit）、`V8` 的
`unexpected === 0`、`V1` 的 `pnpm --version` 可执行 ——
**全部保留**。且「填则严格校验」保留，历史 `verify-p1/p2/p3b.json`
行为不变（回归卡 R2/R3/R4/R5 实证）。

## 六、放行后动作（已执行）

1. `scripts/verify-test-batch.mjs`：设计原则补第 5 条；V1 / V5 / V7 三处改
   `want == null || ...`；`0b` 段补注释说明 `baselineStatus` 可选。`V8`
   逻辑**未改**。
2. `scripts/verify-style.json`：删 `expectedHead` / `pnpmVersion` /
   `baselineStatus` / `allowedNewStatus` / `expected.lintWarnings`；`_comment`
   **追加**「方案 B 订正」段（不删历史留痕，冲突处以订正段为准）。`expected`
   其余项、`assertMaxDistance` / `commands` / `extraCommands` / `build` /
   `mustNotChange`(14) / `newTestFiles`(15) / `forbiddenScanFiles` /
   `requiredSnippets` / `forbiddenPatterns` / `mutations`(3) **一字未动**。
3. `.gitignore`：`scripts/verify-*.json` 后加 `!scripts/verify-style.json`
   例外；历史归档 `verify-p1|p2|p3b.json` 仍 tracked、`verify-golden.json`
   仍被忽略。
4. `docs/VERIFY-BATCH-TEMPLATE.json`：改定位为「新批次复制起点 + 字段说明」，删五个本机字段，`_fillGuide`
   把四个字段从「必填」改为「可选」并写明跳过时保留什么；本身也可直接 `--config`
   执行。
5. 入口指针：`AGENTS.md`（当时 §0 / §5 / §6 / §9；2026-12-14 整理后测试纪律在
   `docs/TEST-CONVENTIONS.md`、台账在
   `docs/DECISION-LOG.md`）、`TASK-CARD-TEMPLATE.md §1.2`、`ADDING-TEST-CASES.md §2`、`admin-add-testcase`
   skill 主本 + `.claude`
   逐字副本，统一改为「默认直接跑入库共享判据；只有开新批次才复制模板改差值」。

## 七、回归卡（可复跑）

> 全部在 crm-admin 仓根执行。R1 跑全量；R2–R5 用 `--skip-mutations`
> 加速（跳过的是实现源码变异，V1/V5/V7/V8 照常判）。临时配置一律写
> `scripts/verify-b-*.json`（被 `.gitignore` 忽略），跑完删除，零残留。

| 卡     | 配置差值                                                  | 期望                                                                                | 实跑   |
| ------ | --------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------ |
| **R1** | `--config scripts/verify-style.json`（无本机字段，全量）  | **14/14 PASS / exit 0**，V1/V5/V7/V8 全 PASS，3 组变异红→绿                         | 见 §八 |
| **R2** | 共享判据 + `"expectedHead": "DEADBEEF"`                   | **V7 判红**（填错仍严格校验）                                                       | 见 §八 |
| **R3** | 共享判据 + `"pnpmVersion": "0.0.0"`                       | **V1 判红**                                                                         | 见 §八 |
| **R4** | 共享判据 + `expected.lintWarnings: 999999`                | **V5 判红**                                                                         | 见 §八 |
| **R5** | 共享判据 + `baselineStatus` 填一条不存在的状态行          | **V8 判红**（`removed !== 0`）                                                      | 见 §八 |
| **R6** | `verify-p3b.json`（历史归档，含全部本机字段）+ p1/p2 静态 | 填了字段按老规则严格校验：V1/V5 按填值 PASS、V7/V8 因历史值过期判红（**向后兼容**） | 见 §八 |

R2–R5 临时配置生成与复跑（跑完删除）：

```bash
node -e "const fs=require('fs'),s=require('./scripts/verify-style.json');const cs=[['r2',{...s,expectedHead:'DEADBEEF'}],['r3',{...s,pnpmVersion:'0.0.0'}],['r4',{...s,expected:{...s.expected,lintWarnings:999999}}],['r5',{...s,baselineStatus:[' M|no-such-file.md']}]];for(const [id,c] of cs)fs.writeFileSync('scripts/verify-b-'+id+'.json',JSON.stringify(c,null,2)+'\n')"
for id in r2 r3 r4 r5; do node scripts/verify-test-batch.mjs --config scripts/verify-b-$id.json --skip-mutations; done
rm -f scripts/verify-b-*.json
```

**变异闭环（验证新增分支可证伪）**：同一 shell 内 `node` 改
`scripts/verify-test-batch.mjs` 的 V1 条件 → `grep` 自证 → 跑 R3 配置 → 还原 →
`md5` + `git diff` 双校验零残留。判据是：变异后 R3
**必须失去判红能力**（V1 变绿），还原后 R3
**必须恢复判红**。若变异后仍判红，说明回归卡没覆盖到新增分支，B 不成立。

## 八、执行回执

| 卡 / 环      | 实跑结果                                                                                                                                                                                                                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **R1**       | **PASS 14/14 / exit 0**。V8 `vs 跑前快照: added=0 unexpected=0 removed=0`；V1 `pnpmVersion=未填(跳过版本等值，保留命令可执行)`；V5 `warnings=49/未填(跳过告警数等值)`，errors `0/0`；V7 `expected=未填(仅判判卷期间无新 commit)`。V2 15/15 tests 98/98、X-contract 0/0、V3/V4 exit 0、V9 `watched=14 changed=[]`、V10 全追溯、3 组变异 `diff_empty=true`、V11 clean |
| **R2**       | `FAIL · 10/11 / exit 1`，唯一红项 `V7-head head=26957c1 expected=DEADBEEF`                                                                                                                                                                                                                                                                                          |
| **R3**       | `FAIL · 10/11 / exit 1`，唯一红项 `V1-pnpm pnpm=10.34.5 expected=0.0.0`                                                                                                                                                                                                                                                                                             |
| **R4**       | `FAIL · 10/11 / exit 1`，唯一红项 `V5-lint warnings=49/999999`                                                                                                                                                                                                                                                                                                      |
| **R5**       | `FAIL · 10/11 / exit 1`，唯一红项 `V8-status`（`added=10`、`removed=1`）                                                                                                                                                                                                                                                                                            |
| **R6**       | p1/p2/p3b 静态均含 `expectedHead` / `pnpmVersion` / `baselineStatus` + `lintWarnings`；p3b 实跑 `FAIL · 10/12 / exit 1`：V1 `expected=10.34.5` **PASS**、V5 `49/49` **PASS**，V7 `head=26957c1 expected=ad0d975` 与 V8 因历史值过期判红 ⇒ **与改前行为一致，填字段时的校验路径未被删除**                                                                            |
| **变异闭环** | `MUT_APPLIED: true`（`find` 唯一命中）；变异态 `V1 PASS / gate_exit=0`（R3 失去判红能力）；还原态 `V1 FAIL / gate_exit=1`；`SHA_BEFORE = SHA_AFTER = a75173b1725c`、`DIFF_SAME=true`、变异串零命中 ⇒ `MUTATION_CLOSED: PASS`                                                                                                                                        |
| 临时配置     | R2–R5 四份 `scripts/verify-b-*.json` 全程被 ignore、status 零命中，实跑后 `rm -f` 零残留                                                                                                                                                                                                                                                                            |

> R2–R6 用 `--skip-mutations`（跳过的是实现源码变异），故总项数为 11 /
> 12；V1/V5/V7/V8 照常判。R1 是**全量**（含 3 组变异）。

**提交免疫（逻辑闭环，实证待下次提交）**：R1 的 V7 只判
`head === beforeHead`、V8 只判 `unexpected === 0 && removed === 0`
且基线取**跑前快照**，二者都不再引用历史 HEAD 或历史状态终态 ⇒ 提交发生在判卷之外不会影响门禁。B 轮按 §十 停机边界**不提交**，实证留待下次提交后复跑 R1。

**披露一处非判据差异**：静态对比时 `requiredSnippetsComment`
在共享判据与模板里文字略有出入，该键是**说明键、判卷脚本不读取**，不属判据值；判据键（`expected`
/ `assertMaxDistance` / `commands` / `extraCommands` / `build` / `newTestFiles`
/ `implementationFiles` / `forbiddenScanFiles` / `requiredSnippets` /
`forbiddenPatterns` / `mutations`）**零差值**。

## 九、复核命令（任何人可复跑）

```bash
# 共享判据可直接执行（clone 后零配置）
node scripts/verify-test-batch.mjs --config scripts/verify-style.json

# 确认共享判据不含本机字段、判据值与模板一致（batch / _comment / _fillGuide / mustNotChange 除外）
node -e "const s=require('./scripts/verify-style.json'),t=require('./docs/VERIFY-BATCH-TEMPLATE.json');const keys=['expected','assertMaxDistance','commands','extraCommands','build','newTestFiles','implementationFiles','forbiddenScanFiles','requiredSnippets','forbiddenPatterns','mutations'];console.log('local_fields:',['expectedHead','pnpmVersion','baselineStatus','allowedNewStatus'].filter(k=>k in s),'lintWarnings' in s.expected);console.log('drift:',keys.filter(k=>JSON.stringify(s[k])!==JSON.stringify(t[k])))"

# ignore 例外生效、历史归档仍 tracked
git check-ignore -v scripts/verify-style.json; git ls-files scripts/verify-p1.json scripts/verify-p2.json scripts/verify-p3b.json
```

## 十、停机边界

- **B 轮改动**不 commit / push（A 轮 `26957c1` 已按使用者授权提交）；`develop`
  的 `behind 9` 本轮未处理，需单独放行。
- 不改任何用例、实现代码、断言或调用点；不为换绿改判据值。
- 不扩 F 组 / 不加跨仓判据；KB、crm-e2e 本轮零写入。
- 若 R1–R6 任一未按期望表现、或变异闭环不成立 →
  **停机回报**，回滚本轮脚本改动，不得靠放宽回归卡换绿。
