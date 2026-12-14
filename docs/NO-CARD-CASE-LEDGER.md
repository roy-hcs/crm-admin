# 无卡用例台账（crm-admin）

> **用途**：登记**不基于正式描述层卡**生成的 vitest 用例——它们的边界来源与证据是可查的一手事实，而不是「欠一张 KB 卡」。这是
> `docs/ADDING-TEST-CASES.md §5` 选项 A 的落地物。
> **定性**：仓内只读台账，零跨库写入、零判据改动；**不是放行单、不是覆盖率声明**。
> **维护**：按批**追加**，不重写历史行；每行证据必须可定向（文件 + 符号 / 任务卡节号 / 缺陷单号）。
> **唯一权威**：文件清单以 `scripts/verify-style.json` 的 `newTestFiles` /
> `forbiddenScanFiles` 为准；本表与之逐行对齐，门禁 exit code 才是验收结论。

## 现状盘点（2026-12-09，整理 #6 全量纳管时的 15 个存量用例）

| #   | 用例文件（相对仓根）                                                                               | 模块                       | project                                   | 边界来源（可核实证据）                                                                                                                                                                                            | 卡状态                                                                                                                     |
| --- | -------------------------------------------------------------------------------------------------- | -------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | `src/api/client.flatten.test.tsx`                                                                  | API 客户端                 | `dom` / jsdom（刻意例外：原生入口）       | `P1 执行单 §3 #1` + 拍板 B「不导出 `flattenParams`、不 mock fetch」；`src/api/client.ts` 的 `apiFormPostBase` body 组装；`P1-TASK-ORDER.md §1.2` 的 jsdom base URL 实证                                           | 无正式卡                                                                                                                   |
| 2   | `src/components/common/BlacklistHitBanner.test.tsx`                                                | 公共组件 · 黑名单横幅      | `dom`                                     | CAP-32154 + `drift-04` 缺口②（CAP-31939 口径）：命中明细展示、`hitSource=1/2` 跳转差异                                                                                                                            | 无正式卡                                                                                                                   |
| 3   | `src/components/common/BlacklistWarnConfirmDialog.test.tsx`                                        | 公共组件 · 黑名单确认框    | `dom`                                     | CAP-32154 / CAP-17682 口径：审核提交 `code=301 WARN` 的确认框                                                                                                                                                     | 无正式卡                                                                                                                   |
| 4   | `src/components/ui/button.test.tsx`                                                                | 公共组件 · UI 基线         | `dom`                                     | `REACT-TEST-INFRA-CHECKLIST.md §5` P0 示例；`react-test-plan.md §3` 公共组件护栏（渲染链路 + `data-slot` 回归网）                                                                                                 | 无正式卡                                                                                                                   |
| 5   | `src/hooks/useHasPerm.test.tsx`                                                                    | hooks · 权限门控           | `dom`（刻意例外：纯 hook，原生 `render`） | P3c 批 1「权限最小机制用例」；`src/hooks/useHasPerm` 当前实现                                                                                                                                                     | 无正式卡                                                                                                                   |
| 6   | `src/lib/utils.test.ts`                                                                            | 工具函数                   | `unit` / node                             | `REACT-TEST-INFRA-CHECKLIST.md §5` P0 示例；`react-test-plan.md §8 #4`（`normalizeTimeByPrecision` 一角，P1 按 §8 1~6 补全）                                                                                      | 无正式卡                                                                                                                   |
| 7   | `src/lib/validators.test.ts`                                                                       | 表单校验                   | `unit` / node                             | P1 #6（`react-test-plan.md §8 #6` / `P1-TASK-ORDER.md §3 #6`）；zod 3.x 累积校验实测推导                                                                                                                          | 无正式卡 · **GOLDEN**                                                                                                      |
| 8   | `src/pages/account/crm-accounts-detail/pages/CrmUserSpreadPage.test.tsx`                           | 账户详情 · 推广信息        | `dom`                                     | P3c 批 5：权限包卡片与链接行操作面；当前实现可观测输出                                                                                                                                                            | 无正式卡                                                                                                                   |
| 9   | `src/pages/review/withdrawal/components/batchReview.test.ts`                                       | 提现审核 · 批量审核        | `unit` / node                             | CAP-32154 + `drift-04` 缺口①（CAP-17682 口径）：批量审核三分类                                                                                                                                                    | 无正式卡                                                                                                                   |
| 10  | `src/pages/setting/promotion/perm-package/PermPackageDialog.test.tsx`                              | 推广设置 · 权限包弹窗      | `dom`                                     | `P3b-TASK-CARD.md §1` 覆盖表 B1–B4；请求计数 + 负向行为                                                                                                                                                           | 无正式卡 · **GOLDEN**                                                                                                      |
| 11  | `src/pages/setting/promotion/perm-package/PermPackagePage.test.tsx`                                | 推广设置 · 权限包页面      | `dom`                                     | `P3b-TASK-CARD.md §1` 覆盖表 B5                                                                                                                                                                                   | 无正式卡                                                                                                                   |
| 12  | `src/pages/setting/promotion/spread-links/SpreadLinksPage.test.tsx`                                | 推广设置 · 推广链接页      | `dom`                                     | P3c 批 3：双 tab 请求口径 + 工具栏权限门控；MSW 捕获请求 body                                                                                                                                                     | 无正式卡 · **GOLDEN**                                                                                                      |
| 13  | `src/pages/setting/promotion/spread-links/components/PersonalLinkForm.test.tsx`                    | 推广设置 · 个人链接表单    | `dom`                                     | P3c 批 4a：校验面与编辑锁定面；`vaul` / jsdom 缺口桩沿用 P3b harness                                                                                                                                              | 无正式卡                                                                                                                   |
| 14  | `src/pages/setting/promotion/spread-links/spreadLinkFormTypes.test.ts`                             | 推广设置 · 载荷组装        | `unit` / node                             | P3c 批 4a；旧 `addPersonalLink.html` 只读对照**仅用于发现差异**，oracle 仍为当前实现                                                                                                                              | 无正式卡                                                                                                                   |
| 15  | `src/test/contract/endpoints.test.ts`                                                              | 契约层                     | `unit` / node                             | `P2-TASK-CARD.md §2 / §3 C3·C4·C5`；atlas 生成物 `src/test/contract/admin-paths.json` + `src` 调用点扫描                                                                                                          | 无正式卡                                                                                                                   |
| 16  | `src/pages/reports/financial/trading-account-transactions/TradingAccountTransactionsPage.test.tsx` | reports · 交易账户资金流水 | `dom`                                     | CAP-32158 / drift-08（旧版 CAP-31663 已发布）：操作类型列 19/20 两枚举拦截 + `oprType` 回退 + 搜索表单 `sys_finance_type` 字典 key；旧模板 `crmUserDeal.html` formatter 只读对照仅用于发现差异，oracle 为当前实现 | 无正式卡（批次 CAP-32158，本批判据 `scripts/verify-cap32158.json`，共享判据 `newTestFiles` 未扩——V10-01 A/B/C 口径挂账中） |
| 17  | `src/pages/account/trading-accounts-detail/fundFlow/FundFlowPage.test.tsx`                         | 账户详情 · 资金流水        | `dom`                                     | CAP-32158 / drift-08（旧版 CAP-31663 已发布）：操作类型列 19/20 两枚举拦截 + `oprType` 回退；旧模板 `account_flow.html` formatter 对照同上                                                                        | 无正式卡（批次 CAP-32158，同上）                                                                                           |

- **卡状态口径**：全部无 `kb_ref` / caseId。三份 `GOLDEN-REF`
  头注已写明「C1=A 已定通道；正式补引用须按 `docs/TEST-CONVENTIONS.md §3`
  走 dry-run + 正式编号，不得自行编 ID」。
- **`project` 列口径**：按 `vitest.config.ts` 双 project 的文件后缀判定；`.tsx`
  走 `dom` 但第 1、5 行是 `docs/TEST-CONVENTIONS.md §1` 记录的**刻意例外**（不用
  `renderWithProviders`）， `verify-style.json` 的 `requiredSnippets`
  已按扩展名分层，**不许一刀切「修」成红**。
- **边界来源 ≠
  oracle**：以上全是「到哪儿找边界 / 事实」，期望值恒由**当前实现的可观测输出**
  推导（`TASK-CARD-TEMPLATE.md §1.1`）。旧版 release 只读对照不当 oracle。
- 数字口径：整理 #5 为 231 expect / 142 `// assert:`，整理 #7 在
  `endpoints.test.ts` 补 3 expect / 2 assert 后为 234 / 144，`tests=98`
  未变；追溯完整性**以门禁 V10 exit code 为准**，不靠本表或只读扫描。

## 新增用例怎么登记

按 `ADDING-TEST-CASES.md §2` 走完一批后，在表尾追加一行，六列必填：

| 列          | 填什么                                                             | 反例（禁止）                                             |
| ----------- | ------------------------------------------------------------------ | -------------------------------------------------------- |
| 用例文件    | 相对仓根路径，须同时进本批 `verify-<batch>.json` 的 `newTestFiles` | 写「相关用例若干」                                       |
| 模块        | 业务模块名（按 `src/pages/` 域）                                   | 写「前端」                                               |
| project     | `unit` / node 或 `dom` / jsdom                                     | 写 `e2e` / 按 `target` 另造后缀                          |
| 边界来源    | `ADDING-TEST-CASES.md §4` 白名单里的可定向证据                     | 「按现状回归」「测试同事口头说」「参考 KB 卡（无编号）」 |
| 卡状态      | `无正式卡` / `有正式卡：<卡 ID>`（后者须按 §3 验真）               | 自编 `C-M<n>-<nn>`、填占位 id                            |
| 批次 / 回执 | 批次号 + 回执所在文档（可放备注列）                                | 空                                                       |

⚠️
**登记台账不是放行条件**：它是覆盖率补全过程的可查视图，不进判卷、不设门禁；门禁仍只有
`verify-<batch>.json` 的 exit code。**归档 ≠ 放行**。

## 复核命令

```bash
# 台账 ↔ 门禁 JSON 逐行对齐（missing_rows 应为 0）
node -e "const c=require('./scripts/verify-style.json');const fs=require('fs');const t=fs.readFileSync('docs/NO-CARD-CASE-LEDGER.md','utf8');const miss=c.newTestFiles.filter(f=>!t.includes(f));console.log('missing_rows:',miss.length,miss.join(' ; '))"

# 确认没有用例自编 kb_ref / caseId
grep -rnE 'kb_ref|caseId|C-M[0-9]+-' src --include='*.test.ts' --include='*.test.tsx' || true

# 唯一验收权威
node scripts/verify-test-batch.mjs --config scripts/verify-<batch>.json
```
