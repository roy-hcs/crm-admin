# 入金审核 / 出金审核 —— 本次新增功能实现对照（供测试 & Code Review）

> 生成日期：2026-12-09。范围：本次补齐的新增功能（手续费三列、出金执行、出金记录+收款账户）。老仓库路径：`/Users/tom-gao/projects/xbroker-crm-service`（release/test 分支源码，实读）。所有契约均已对照后端 Java 代码与老页面
> `templates/system/crmWithdrawVerify/detail.html`，**无 Mock**。

---

## 一、功能全景与落地位置

| #   | 功能                   | 前端实现位置                                                                                            | 老仓库实现                                               | 接口                  |
| --- | ---------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | --------------------- |
| 1   | 手续费三列（列表）     | `src/pages/review/deposit/ReviewDepositPage.tsx:295-329`、`withdrawal/ReviewWithdrawalPage.tsx:379-413` | 列表接口直接返回三列字段                                 | `/list`               |
| 2   | 手续费三列（入金详情） | `deposit-detail/components/FeeTripleFields.tsx` + `DepositInfoCard.tsx:169`                             | Thymeleaf 详情模板                                       | `verifyDetail/{id}`   |
| 3   | 手续费三列（出金详情） | `withdrawal-detail/components/WithdrawalInfoCard.tsx:315-369`                                           | 老页面 detail.html:942-989（三列 disabled）              | `verifyDetail/{id}`   |
| 4   | 三列计算与工具         | `src/api/hooks/review/feeReduction/{types,index}.ts` + `types.test.ts`                                  | 老页面 `computeReduceFeeAndActualFee()` detail.html:2821 | 纯前端工具            |
| 5   | 三列类型扩展           | `src/api/hooks/review/types.ts`（WithdrawItem/DepositDetail/详情/提交参数）                             | 后端实体字段                                             | —                     |
| 6   | 出金执行（弹窗）       | `withdrawal-detail/components/manual-distribution/ManualDistributionDialog.tsx`                         | 老页面 `paymentSubmit()` 等 detail.html:3316-4079        | 3 个现有端点          |
| 7   | 出金执行接口层         | `src/api/hooks/review/manualDistribution/{types,api,hooks,index}.ts`                                    | 3 个 Controller 方法                                     | 见下                  |
| 8   | 出金记录+收款账户      | `withdrawal-detail/components/WithdrawalRecordSummary.tsx` + `withdrawExtra/api.ts`                     | 老页面 detail.html 直接渲染 detail 字段                  | `sumWithdrawalAmount` |

---

## 二、逐功能详解：前端实现 vs 老仓库

### 1 & 2 & 3. 手续费三列（标准 / 减免 / 实际）

**老仓库怎么实现：**

- 后端**已计算好三列并随接口返回**：
  - 入金列表
    `CrmDepositVerifyController.java:209-213`：`actualFee = fee - reduceFee`。
  - 出金列表
    `CrmWithdrawVerifyController.java:1040-1048`：`put("reduceFee")`、`put("actualFee")`（actualFee 取自库）。
  - 出金详情
    `CrmWithdrawVerifyController.java:1680-1694`：待定价状态 fee/actualFee 置 null，拒绝状态 actualFee 置 0。
  - 实体 `CrmWithdrawVerify` 含
    `reduceFee`/`actualFee`/`feeCurrency`/`reduceFeeCurrency`。
- 老页面 `detail.html:942-989` 用三个 `<input disabled>`
  展示三列；`computeReduceFeeAndActualFee()`（detail.html:2821-2856）在**编辑手续费时**用 JS 实时联动：
  - `减免 = min(标准手续费, maxReduceFee)`，`maxReduceFee` 由 Thymeleaf
    model 注入；
  - 涉及跨币种换算（标准手续费币种 ↔ 减免币种，按 `currencyPair`/`rateText`）；
  - `实际 = 标准 - 减免`，截断到 `digits` 位；减免为 0 时实际直接取标准。

**前端现在怎么实现：**

- 三列字段收敛到 `feeReduction/types.ts` 的
  `FeeTripleSource`；`resolveFeeTriple(source, 'in'|'out')` 返回展示值（含
  `displayInMoneyFee`/`displayOutMoneyFee` 开关，未返回默认展示）。
- 计算工具
  `calculateActualFee(fee, reduceFee)`：**5 位精度**、减免为 0 时实际=标准、先
  `toFixed(6)` 消除浮点尾差再截断（修过 `0.3-0.1=0.19999`
  的 bug），有 5 项单测锁定。
- 列表：两个列表把原「手续费」单列改为三列（列 id
  `commission`/`reducedCommission`/`actualCommission`），金额缺失统一渲染
  `--`（由 `formatFeeValue` 处理，不拼接币种、不暴露内部口径）。
- 入金详情：`FeeTripleFields` 只读三列，带 tooltip 说明计算口径。
- 出金详情：`WithdrawalInfoCard.tsx:315-369`
  标准手续费在「状态=2 且审核中」时可编辑（保留 React 既有的手动改费能力，老页面此处 disabled），减免/实际只读。标准手续费变化时
  `effectiveFee`（:50-59）联动到账金额：用户未改价时优先用后端
  `actualFee`，改价后按 `calculateActualFee` 实时推导。

**⚠️ 已知口径差异（测试时留意）：** 老页面在**编辑场景**按
`min(标准, maxReduceFee)` + 跨币种换算算减免；React 直接用后端返回的
`reduceFee`/`actualFee` 展示（后端已按同一规则算好），只在用户改标准手续费时用
`标准-减免` 推导实际。即「结果一致、计算过程由后端承担」。老页面 `maxReduceFee`
由模板注入、不在 JSON 接口里，React 无此值也不需要。

**如何测试：**

1. 造一笔**有手续费减免**的入金/出金单（后端
   `reduceFee>0`）：两个列表三列应分别显示 fee / reduceFee / actualFee，且
   `actual = fee - reduce`（按币种，注意 reduceFeeCurrency 可能不同于 feeCurrency）。
2. 详情打开：入金详情三列只读；出金详情标准可改（审核中）、减免/实际只读；改标准手续费后实际与到账金额联动。
3. 造一笔 `reduceFee=0` 的单：实际手续费应等于标准。
4. 字段缺失（无 reduceFee）：列表/详情的减免/实际列显示
   `--`（不带币种），不阻断审核。
5. 状态为待定价/拒绝：按老仓库口径，fee/actualFee 为 null 时显示「--」，拒绝状态 actualFee=0 显示 0。

---

### 6 & 7. 出金执行（三方出金手动分发）

**老仓库怎么实现（detail.html）：**

- `loadPaymentChannels()`（:3316-3373）：按 `method` + 收款账户形态定
  `payType`，调 `GET /system/thirdPaymentSetting/getPaymentChannels`：
  - 1/13/17 → 不查（仅线下出金）；15 → `e_wallet`；6 或有加密地址 → `crypto`；2
    → `bank_card`；5 → 按加密地址/钱包/银行卡细分。
- `renderChannelCards()`（:3379-3476）：渲染一张「线下出金」默认卡片 + 三方通道卡片（含手续费、余额、金额范围、成功率、到账时间、隐藏的 bankCode）。
- `selectPaymentChannel()`（:3487+）：选中通道后
  `calculateWithdrawFee()`（:3762-3879）调 `POST /calculateWithdrawFeeThird`
  试算，后端返回 fee/rate/feeCurrency/commissionDigits/amountDigits/currencyPair/available；再
  `checkChannelAmountRange()`（:3644-3681）按
  `restrictCurrency`（1=出金金额、2=到账金额）校验 min/max，超范围禁用提交。
- `paymentSubmit()`（:3942+）→ `performAjaxSubmit()`（:4085+）调
  `POST /initiateDeduction`：
  - **线下**：`id/payRemark/fee/reduceFee/actualFee/withdraw/factWithdraw/feeCurrency/method/payVoucher`；method=5 时按收款形态细分为 6（加密）/15（钱包）/2（银行）。
  - **线上**：`method=5` +
    `channelId/channelName/bankCode/fee/reduceFee/actualFee/withdraw/expectWithdraw/factWithdraw/withdrawCurrency/targetCurrency/serverId/walletId/login/rate/currencyPair`。
- 凭证：老页面 `uploadPic()` 上传后把 URL 作为 `payVoucher` 提交。

**后端三个端点（实读确认）：**

| 端点                                                       | Controller 位置                             | 说明                                                                         |
| ---------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------- |
| `GET /system/thirdPaymentSetting/getPaymentChannels`       | `CrmThirdPaymentSettingController.java:528` | 入参 `payType/bankName/currency/sourceCurrency/eWalletId`                    |
| `POST /system/crmWithdrawVerify/calculateWithdrawFeeThird` | `CrmWithdrawVerifyController.java:3299`     | 返回**裸 Map**（非 AjaxResult），含 `available`/`availableTimeDesc`          |
| `POST /system/crmWithdrawVerify/initiateDeduction`         | `CrmWithdrawVerifyController.java:3159`     | `@RequiresPermissions("system:crmWithdrawVerify:execute")` + `@RepeatSubmit` |

**前端现在怎么实现：**

- 接口层全真实、无 Mock：`manualDistribution/api.ts`（三个函数）+
  `hooks.ts`（`usePaymentChannels`/`useCalculateWithdrawFeeThird`/`useInitiateDeduction`）+
  `types.ts`（真实契约）。契约测试确认三端点都在 `admin-paths.json` 快照中。
- 弹窗 `ManualDistributionDialog.tsx`：
  1. 入口：`ReviewWithdrawalDetailPage.tsx:324-331`，method∈{5,17} 或有三方订单、且状态∈{1,4} 时显示「三方出金手动分发」按钮，并用
     `HasPerm` 按 `system:crmWithdrawVerify:execute` 门控。
  2. 打开即按 method 分流构造 `payType`
     查询（:52-84，已按老页面逻辑修复），拉通道列表，渲染线下卡片 + 三方卡片（:271-343，含手续费/金额范围/bankCode）。
  3. 选中通道即试算（:114-144），自动传 `channelId`（线上）或
     `customehannelId`（线下，method=17 时取 detail.channelId）；试算结果更新标准手续费/汇率/精度。
  4. 金额范围校验（:101-118 的 `amountRange`）：按 `restrictCurrency`
     选 withdraw/factWithdraw 比对 min/max，超范围显示提示并拦截提交——本次核对补上。
  5. 手续费三列：标准取试算结果、减免可编辑（默认 detail.reduceFee）、实际 5 位联动。
  6. 线下：凭证上传（`useUploadFile` → `/common/upload` 取 URL 传
     `payVoucher`）+ 备注；线上：展示已选通道/bankCode。
  7. 提交（:163+）：线下 method=5 按地址/钱包细分 6/15/2（本次核对补上），线上固定 method=5，按后端实体字段组装；`available=false`
     或超范围时拦截。

**如何测试：**

1. 找一笔状态 1/4、method=5（三方出金待执行）的单 → 详情应出现分发按钮。
2. 点开：应显示「线下出金」+ 若干三方通道卡片；切不同通道，手续费/汇率按通道变化；不可用工时段的通道提示「该通道当前不可用」并禁用提交。
3. 选金额范围受限的通道：卡片显示「金额范围」，出金金额超范围时红色提示且提交被拦截（分别测 restrictCurrency=1 用出金金额、=2 用到账金额）。
4. 线下：改减免金额 → 实际手续费联动；上传 jpg/png 凭证（≤10M）→ 提交后
   `payVoucher` 为上传 URL；备注可填。
5. 线上：选三方通道 → 提交携带 channelId/channelName/bankCode/rate 等；method 固定 5。
6. 分别用加密货币（method=6 / 有 withdrawBankAddress）、电子钱包（method=15
   / 有 eWallet）、银行卡（method=2）的单打开 → 通道列表 payType 应正确（本次核对补上）。
7. 手续费边界：手续费为 0 时允许提交（不被误判为未试算）；手续费为负、或 ≥ 本金时被拦截（与老页面
   `paymentSubmit()`
   一致，比对本金按 feeCurrency 是否等于 targetCurrency 取 factWithdraw/withdraw）。
8. 权限：按钮已用项目 `HasPerm` 按 `system:crmWithdrawVerify:execute`
   门控；由于当前
   `REQ4_READY=false`，权限数据未加载时会默认放行（按钮不会被隐藏），但服务端
   `@RequiresPermissions`
   仍会拒绝无权限打款。REQ-4 权限接口落地后前端隐藏自动生效。

---

### 8. 出金记录 + 收款账户（drift-12 / CAP-31872）

**老仓库怎么实现：** 老页面 `detail.html` 直接渲染 detail model 里的
`sumWithdrawalAmount`（近 7 天累计）与收款账户字段（按 method 走银行/电汇/加密/PayID 不同模板）。

**前端现在怎么实现：** `WithdrawalRecordSummary.tsx` 用现有
`useSumWithdrawAmount(userId, subTime, days=7)` 拉累计笔数/金额；收款账户由
`withdrawExtra/api.ts` 的 `resolveReceiveAccountInfo(detail)`
从 detail 字段映射（币种/账户名/账号/银行/分行/SWIFT）。挂在
`WithdrawalInfoCard.tsx:501`。

**如何测试：**
打开出金详情 → 「出金记录」显示近 7 天累计笔数与金额（币种=目标币种）；下方「收款账户」按出金方式展示对应字段。累计接口失败时显示 0，不阻断。

---

## 三、核对与 PR 预检发现并修复的遗漏（共 9 处）

| #   | 问题                                                         | 影响                                             | 修复                                                                                                                      |
| --- | ------------------------------------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| 1   | `payType` 判定过于简单（只看地址/卡号）                      | method=6/15/5 钱包场景拉错通道列表               | 按老页面 `loadPaymentChannels()` 的 method 分流重写；`withdrawalDetailItem` 补 `eWallet`/`eWalletName` 类型（后端已返回） |
| 2   | 缺通道金额范围校验                                           | 超范围仍可提交打款                               | 补 `amountRange` 计算：按 restrictCurrency 比对 min/max，卡片显示范围、超范围提示并拦截提交                               |
| 3   | method=5 线下提交写死 method=2                               | 加密货币/钱包线下出金被当成银行汇款              | 按老页面 paymentSubmit() 细分 6/15/2                                                                                      |
| 4   | 出金详情改标准手续费未同步 `actualFee` 表单值                | 提交的 actualFee 与到账金额口径不一致            | 标准手续费 onChange 同步 `form.setValue('actualFee', calculateActualFee(...))`                                            |
| 5   | 手动分发 `!detail.fee` 把 fee=0 误判为未试算                 | 手续费为 0 的合法场景被拦截                      | 改为 `submitFee == null \|\| submitFee === ''` 判断                                                                       |
| 6   | 手动分发缺「手续费 ≥ 本金」校验                              | 老页面有此拦截，React 缺失                       | 补 fee 非负/NaN 与 fee ≥ 本金校验（按币种选 factWithdraw/withdraw）                                                       |
| 7   | 大量「待后端确认/草案」注释与死字段                          | 与「无待确认项」结论矛盾、review 困惑            | 清理注释口径；删除无合计需求的 `sumReduceFee`/`sumActualFee` 类型字段                                                     |
| 8   | `ReviewWithdrawalDetailPage` 的 `if (isLoading)` 缺 `return` | loading 态不显示，数据未就绪时可能渲染空状态     | 补 `return (<RrhCircleLoading />)`，并移除 JSX 内多余分号                                                                 |
| 9   | 手动分发按钮未做 `execute` 权限门控                          | 与老页面前端隐藏逻辑不一致，无权限用户仍看到入口 | 用项目 `HasPerm` 包裹按钮，权限点 `system:crmWithdrawVerify:execute`；服务端 `@RequiresPermissions` 兜底                  |

---

## 四、无需后端确认（全部按老项目收口）

React 与老项目对接的是**同一个后端服务**，老项目已用的能力直接照搬即可，无需再问后端。逐项源码核实结论：

- 导出三列：`WithdrawVerifyExportVO`/`DepositVerifyExportVO` 均有 `reduceFee` +
  `getReduceCommission()`/`getActualCommission()`（带币种），前端导出复用原接口。
- 合计列：**老项目本就没有**减免/实际手续费合计（合计区仅
  `sumWithdraw`/`sumFee`），React 一致，不作为需求。
- 钱包出金：`verifyDetail` 已返回
  `eWallet`/`eWalletName`（`CrmWithdrawVerifyController.java:1724-1739`），前端已补类型并按 method=5/15 分流，与老页面
  `loadPaymentChannels()` 一致。
- 执行权限：`@RequiresPermissions("system:crmWithdrawVerify:execute")`（3154 行）+
  `sql/update_1.13.4.sql` 的权限点 INSERT 与存量角色补授均已落地；前端已用
  `HasPerm` 门控按钮，服务端兜底，无需后端确认。

详见 `REVIEW_DEPOSIT_WITHDRAWAL_BACKEND_CHECKLIST.md`（已改为「无待确认项」）。

## 五、校验状态

`pnpm typecheck` / `pnpm test`（16 文件 / 105 项，含接口契约测试）/ `pnpm build`
/ i18n zh-en 键集合零差集（3222 keys）：全部通过。`pnpm lint` 为 0 error / 49
warning（本次改动文件无新增 warning）；仓库级 `pnpm format:check`
仍有 41 个既有未格式化文件，本次改动文件 Prettier 检查通过。
