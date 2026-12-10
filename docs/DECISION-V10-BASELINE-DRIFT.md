# 立案单 V10-01 · 共享判据与跨批次代码基线冲突（口径待单独裁定）

> 状态：**当前红项已按现行标准补齐（14/14）；跨批次口径仍待裁定**（2026-12-10
> 13:43 订正）。使用者先裁定「是否推送」=
> **方案 ①**（照常 push + 红项独立立案挂账）；随后裁定「按照现在的标准，把这些会触发红线的东西修复一下」=
> **不改判据、不减边界，只给 26 个断链 expect 补
> `// assert:`**（纯注释，零断言 / 调用点改动，12-09 #5 先例）。补齐后判卷
> **14/14
> PASS**，详见 §十一。§四 的 13/14 是**补齐前的历史快照**，保留作证据链；V10-01 的跨批次口径缺口（§六 /
> §七）**仍挂账未裁定**。任何判据变更仍须走
> `AGENTS.md §6 第 4 条`「单独放行 + 回归卡 + 变异红→绿」。

## 一、编号与状态

| 项         | 内容                                                                           |
| ---------- | ------------------------------------------------------------------------------ |
| 编号       | **V10-01**                                                                     |
| 状态       | 红项已补齐（14/14）、推送已按方案 ① 执行；**跨批次口径仍待裁定**               |
| 是否动判据 | **否**。`verify-style.json` / `verify-test-batch.mjs` 零改动；测试文件仅加注释 |
| 性质       | `crm-admin` 批次判卷口径缺口，非业务缺陷、非本轮治理提交回归                   |
| 归档       | 本文；`AGENTS.md §9` 只留一行指针                                              |

## 二、一句话问题

方案 B 入库的共享判据 `scripts/verify-style.json`，其 V10-static 对固定
`newTestFiles` 15 个文件做「逐 expect 有 `// assert:`
追溯」检查；远程 11 个提交改动了其中 2 个文件并新增 26 个无追溯 expect，门禁由
**14/14 变 13/14**。

## 三、为什么立案

- 使用者指令「没有问题的话，对代码进行同步并推送」把 push 绑定在「无问题」上；push 是外部动作，故先停机出拍板单，裁定 ① 后才推。
- 红线 4 / C5：不许改断言或调用点换绿、不许把契约缺口塞白名单换绿；
  `AGENTS.md §6 第 4 条` 判据变更须单独放行 + 回归卡 + 变异红→绿。
- 该红项**已在远程代码中**（`44cfbac` / `93cdc9b`
  已合并进 develop），不推也不会消失；因此方案 ① 选择如实推送 + 独立留痕，不掩盖、不刷状态。

## 四、机器表现（规则号 + 数量 + 卡 ID）

- 门禁卡 `STYLE-2026-12-09`，规则 `V10-static`：
  `=== FAIL · 13/14 项通过 ===`，`未通过：V10-static`。
- `src/pages/account/crm-accounts-detail/pages/CrmUserSpreadPage.test.tsx`：
  **3 个** expect 追溯不到 `// assert:`（行 226、230、246）。
- `src/pages/setting/promotion/perm-package/PermPackageDialog.test.tsx`：
  **23 个**（行 316、345、351、370、371、375、376、380、381、394、443、444、484、558、561、572、575、586、589、599、606、607、608）。
- 其余 13 项全绿：`V2-test exit=0 files=16/15 tests=130/98`（`expected`
  是 min 下界）、V3 / V4 / V5 / X-contract / V7 / V8 / V9 /
  V11，3 组变异 G1/G2/G3 仍红→绿且 `diff_empty=true`。⇒ 判据本身没坏、环境没抖。

> ⚠️ 本节是 **2026-12-10 13:43 补齐前**的历史快照，门禁现状为 14/14
> PASS，见 §十一。

## 五、事实证据（仓根 `D:\projects\crm-admin\`，逐字原文）

| 定位                                                   | 原文                                                                                                                             |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `scripts\verify-style.json:9`                          | `"assertMaxDistance": 10,`                                                                                                       |
| 同文件 `:49` / `:51`                                   | `newTestFiles` 恰好含这两个测试文件                                                                                              |
| 同文件 `:3`                                            | `_comment`：「使用者 2026-12-09 放行…全 15 个存量用例（全量纳管）」                                                              |
| `scripts\verify-test-batch.mjs:191`                    | `const window = cfg.assertMaxDistance ?? 8;`                                                                                     |
| 同文件 `:196`                                          | `return !lines.slice(Math.max(boundary, i - window), i).some(l => /\/\/\s*assert\s*:/.test(l));`                                 |
| 同文件 `:219`                                          | `rec('V10-static', problems.length === 0, ...)`                                                                                  |
| `src\pages\account\...\CrmUserSpreadPage.test.tsx:226` | `await waitFor(() => expect(screen.getByTestId('spread-tab-perm-manage-button')).toBeTruthy());`                                 |
| 同文件 `:232`（对照）                                  | `// assert: applicable_mode=2 且 direct_bind → 无解绑入口（解绑等于放开权限）`                                                   |
| `src\pages\setting\...\PermPackageDialog.test.tsx:316` | `await waitFor(() => expect(captured.count).toHaveLength(1));`                                                                   |
| 同文件 `:317`（对照）                                  | `// assert: 白名单请求体 applicableMode=1 + 勾选的类型 1（useCountApplicableUsers 平铺参数）`                                    |
| `AGENTS.md §9`                                         | 「#5 逐 expect 追溯扫描订正」已记该文件两处 `waitFor` 前置守卫缺注释、并「#5 已补齐 15 文件 / 231 expect / 142 条 `// assert:`」 |

归因：`44cfbac` / `93cdc9b`（CAP-32161
drift-11 权限包黑白名单）改了这两个文件；`git pull --rebase origin develop`
之前本地基线 14/14 PASS，之后 13/14 ⇒ **判据一字未变，是代码基线变了**。

## 六、根因（口径缺口，不是回归）

- 方案 B 只解决「本机环境指纹」（HEAD / pnpm / status /
  lint 告警数），没解决「代码基线演进」。
- V2 用 `minTestFiles` / `minTests` 下界，能容忍他人新增用例；V10 是
  **精确规范 + 固定文件清单**，不能容忍清单内文件被后续批次改动。
- `newTestFiles`
  是 12-09 本批全量纳管的产物，语义上属**批次门禁**；作为「仓库常驻共享判据」入库后，跨批次就会与新代码冲突。

## 七、后续裁定选项（本文不代拍板）

|     | 动作                                                             | 影响 / 代价                                     | 动判据？         |
| --- | ---------------------------------------------------------------- | ----------------------------------------------- | ---------------- |
| A   | 定位为**批次门禁**：写明「跨批次后须重新放行」，只在批次收口时跑 | 零改动；但「clone 后零配置可跑」的承诺要收窄    | 否               |
| B   | V10 改为 **diff-based**：只检查本批新增的 expect                 | 更贴合批次语义；须单独放行 + 回归卡 + 变异红→绿 | **是**           |
| C   | 把 `// assert:` 规范扩到全仓，后续批次任务卡 / CI 强制           | 不减边界，但要改协作流程与同事代码，代价最大    | 否（改流程）     |
| D   | 把这两文件移出 `newTestFiles` / 塞白名单                         | 红线 4 明禁「把契约缺口塞白名单换绿」           | **是（不可选）** |

## 八、本轮已执行（方案 ①，使用者 2026-12-10 裁定）

1. `git pull --rebase origin develop`：远程 11 提交（`fee63fe`…`04dae54`，40 文件 2819+/280-），本地 4 提交重放为
   `4bf601e` / `d2d7a30` / `ccd058e` /
   `e561b1e`，`ahead 4 / behind 0`、工作区 clean。
2. `git push origin develop`：`04dae54..e561b1e`，push 后复 fetch `0/0`。
3. 本文立案 + `AGENTS.md §9` 加一行指针；**判据、测试文件、放行单零改动**。

提交免疫实证（同一轮）：B 提交 `1c88a1d` 后 HEAD 变化 +
status 由 10 行变 clean，复跑判卷仍 14/14
PASS；方案 B 的「提交不再使门禁过期」成立。

## 九、复核命令（任何人可复跑）

```bash
cd /d/projects/crm-admin && node scripts/verify-test-batch.mjs --config scripts/verify-style.json
git -C /d/projects/crm-admin status --short; git -C /d/projects/crm-admin log --oneline -3
git -C /d/projects/crm-admin rev-list --left-right --count HEAD...origin/develop
```

## 十、边界（未裁定前）

- 不改 `verify-style.json` / `verify-test-batch.mjs` / `newTestFiles` /
  `requiredSnippets` /
  `forbiddenPatterns`；两个测试文件的**断言与调用点**零改动（13:43 已按现行标准补
  `// assert:`，见 §十一）；
- 不把红项塞 `allowedNewStatus` 或任何白名单，不刷 `baselineStatus` 换绿；
- V10 红是已立案的已知项，复跑门禁时**不算新回归**，也不阻断其它治理提交；
- 口径裁定须另出完整拍板单（正文逐项展开 + 可定向地址），并附回归卡与变异红→绿证据。

## 十一、历史断链补齐回执（2026-12-10 13:43，使用者裁定）

**裁定**：按现行 V10 标准修复历史问题，**不改判据、不减边界、不塞白名单**，只给断链 expect 补
`// assert:`。这是 12-09
#5「只加注释，断言语义 / 边界 / 存量 ID 全未动」的同一做法，**不触 C5**（C5 禁的是改断言 / 调用点换绿）。

**改动**：2 个文件、**16 行纯插入**（零删除、零修改），16 条组级注释覆盖 26 个断链 expect：

- `CrmUserSpreadPage.test.tsx`：2 条（行 226 / 247），覆盖 3 个断链；
- `PermPackageDialog.test.tsx`：14 条（行 316 / 345 / 353 / 373 / 379 / 385 /
  400 / 450 / 492 / 567 / 582 / 597 / 611 / 619），覆盖 23 个断链；
- `scripts/verify-style.json` / `scripts/verify-test-batch.mjs`、
  `mustNotChange` 14 项、放行单一字未动。

**验证**：

1. 全量判卷 **14/14 PASS / exit 0**：V10-static
   `15 个测试文件断言全可追溯、本批新增文件无禁用绕法`；V2
   `files=16/15 tests=130/98`；3 组变异 G1/G2/G3 仍红→绿且 `diff_empty=true`。
2. **变异闭环**：整文件备份 → 删 1 条新注释 → `--skip-mutations` 判卷
   `V10-static FAIL / 10 of 11 / exit 1`（行 226、230 断链复现）→ 备份还原 →
   `11/11 PASS / exit 0`；md5 与 `git diff` 双校验
   `SAME=true`，临时备份已清理。⇒ 注释被门禁真实看见，不是摆设。
3. 提交后（HEAD 变化）复跑全量判卷仍 **14/14 PASS**
   ⇒ 下次任何人提交都不会因这批历史断链被拦。

**边界（必须如实说）**：这次只消灭**已存在的历史断链**。今后任何人在这 15 个
`newTestFiles` 里新增不带 `// assert:`
的 expect，V10 仍会判红——那是现行标准正常生效，不是历史问题。若要让共享判据长期不因跨批次改动顶红，仍须在§七 A
/ B / C 中单独裁定（D 已由红线 4 排除）。
