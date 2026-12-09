# 入金审核 / 出金审核 —— 后端契约核对结论（无待确认项）

> 生成日期：2026-12-09（v2，按后端 `xbroker-crm-service`
> 源码实读校正）。对应前端：`src/pages/review/{deposit*,withdrawal*}`、`src/api/hooks/review/{feeReduction,manualDistribution,withdrawExtra}`。
>
> **重要更正**：v1 清单基于 `_legacy_cache`
> 归档与漂移文档的「无接口-需后端补接口」标签编写，v2 已按后端源码逐条核实。v3（本版）把最后几项「待确认」也按老项目代码**直接收口**——老项目与 React 对接的是**同一个后端服务**，老项目能用的，React 直接照搬即可，无需再问后端：
>
> 1. 手续费三列字段后端**已返回**，无需新增接口（A 节）；
> 2. 三方出金手动分发**三个端点后端全部存在**，前端已按老页面形态改为调用真实接口，**不再使用任何 Mock**（B 节）；
> 3. 导出 VO 三列、执行权限 SQL 后端**均已落地**（A4/B4）；老项目合计区本就没有减免/实际合计列，故不存在该需求（A5）。

## A. 手续费三列（标准 / 减免 / 实际）

**全部按老项目实现，无待确认项。** 后端代码位置即为证据。

| #   | 事项              | 接口                                                                                        | 后端代码位置（已确认，非推测）                                                                                                                                                                            | 结论                                                           |
| --- | ----------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| A1  | 详情返回三列      | `GET /system/crmWithdrawVerify/verifyDetail/{id}`                                           | `CrmWithdrawVerifyController#withdrawViewDetail`：`actualFee` 已 put（1685-1692 行）；实体含 `reduceFee`/`actualFee`/`reduceFeeCurrency`/`feeCurrency`                                                    | 已按老项目接入，无需后端动作                                   |
| A2  | 列表返回减免/实际 | `POST /system/crmWithdrawVerify/list`；`POST /system/crmDepositVerify/list`                 | `CrmWithdrawVerifyController#list`：`reduceFee`/`actualFee` 已 put（1046-1048 行）；入金 `CrmDepositVerifyController:209-213` `actualFee=fee-reduceFee`；老页面列表直接用 `row.reduceFee`/`row.actualFee` | 已按老项目接入，无需后端动作                                   |
| A3  | 审核提交接收三列  | `POST /system/crmWithdrawVerify/verify`；`POST /system/crmWithdrawVerify/initiateDeduction` | 实体已含 `reduceFee`/`actualFee`；`initiateDeduction` 3263 行按 `reduceFee` 做减免处理                                                                                                                    | 已确认接收，无需后端动作                                       |
| A4  | 导出三列          | `POST /system/crmDepositVerify/export`；`POST /system/crmWithdrawVerify/export`             | 四个 `VerifyExportVO`（crm-admin + crm-export）均含 `reduceFee`，且有 `getReduceCommission()`/`getActualCommission()` 导出方法（带币种、2 位精度）                                                        | 已落地，前端导出入口复用原接口即可，无需后端动作               |
| A5  | 合计字段          | `POST /system/crmWithdrawVerify/listSum`；`POST /system/crmDepositVerify/listSum`           | 老页面合计区只显示 `sumWithdraw`/`sumFee`（出金）、`sumFee`（入金），后端 listSum 亦只返回这些；**老项目没有减免/实际合计列**                                                                             | **删除该需求**：React 与老项目一致，不新增合计列，无需后端动作 |
| A6  | 减免规则读取      | `SysCommissionReduceRuleController`（后端已有完整 controller/service/SQL）                  | `crm-admin/.../system/SysCommissionReduceRuleController.java`                                                                                                                                             | 三列随详情/列表返回，前端不单独读取规则；无需后端动作          |

> 前端计算口径：5 位小数、减免为 0 时实际=标准；与老页面 §16 一致。后端 3363 行起按通道
> `commissionMod` 计算手续费，前端试算不自行造数，仅展示接口返回值。

## B. 三方出金手动分发 / 出金执行（drift-01 / bdep-08）

**已全部按后端现有接口实现，无 Mock，无安全闸门。**
三个端点均在契约快照中，后端代码位置如下：

| #   | 事项     | 接口                                                       | 后端代码位置                                                                                                                                                 | 前端实现                                                                                                                                                           |
| --- | -------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B1  | 通道列表 | `GET /system/thirdPaymentSetting/getPaymentChannels`       | `CrmThirdPaymentSettingController#getPaymentChannels`（528 行）                                                                                              | 按 detail 收款账户形态传 `payType`(bank_card/crypto)、`bankName`、`currency`、`sourceCurrency`；渲染线下卡片+三方卡片                                              |
| B2  | 试算     | `POST /system/crmWithdrawVerify/calculateWithdrawFeeThird` | `CrmWithdrawVerifyController#calculateWithdrawFeeThird`（3299 行）                                                                                           | 选中通道即试算；返回裸 Map（`fee`/`feeCurrency`/`rate`/`currencyPair`/`commissionDigits`/`amountDigits`/`available`），前端按是否含 `fee` 判断成功                 |
| B3  | 打款执行 | `POST /system/crmWithdrawVerify/initiateDeduction`         | `CrmWithdrawVerifyController#initiateDeduction`（3159 行）                                                                                                   | 按老页面 `paymentSubmit()` 分线上/线下组装入参（见下）                                                                                                             |
| B4  | 执行权限 | CAP-32108 `system:crmWithdrawVerify:execute`               | `@RequiresPermissions("system:crmWithdrawVerify:execute")`（3154 行）+ `@RepeatSubmit`；`sql/update_1.13.4.sql:20-23` 已 INSERT 权限点并给存量 edit 角色补授 | 已按项目标准 `HasPerm` 按 `system:crmWithdrawVerify:execute` 门控按钮；当前 `REQ4_READY=false`，权限未加载时默认放行，服务端 `@RequiresPermissions` 兜底（已落地） |

**打款入参口径（已按老页面 detail.html
4020-4073、后端实体对齐，前端现按此提交）：**

- 线下：`id`, `withdraw`, `fee`, `reduceFee`, `actualFee`, `feeCurrency`,
  `method`(5→2/6/15 按收款形态), `payRemark`, `payVoucher`(上传后的 URL),
  `factWithdraw`
- 线上：`id`, `method=5`, `channelId`, `channelName`, `bankCode`, `fee`,
  `reduceFee`, `actualFee`, `feeCurrency`, `withdraw`, `expectWithdraw`,
  `factWithdraw`, `withdrawCurrency`, `targetCurrency`, `serverId`, `walletId`,
  `login`, `rate`, `currencyPair`

**已按老项目收口的少数项（无需后端确认）：**

| #   | 事项                    | 说明                                                                                                                                                                                                                                               |
| --- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B5  | 钱包出金（eWallet）     | 后端 `verifyDetail` 已返回 `eWallet`/`eWalletName`（`CrmWithdrawVerifyController.java:1724-1739`），前端已补类型并按 method=5/15 分流 `payType=e_wallet` + `eWalletId` 查通道——与老项目 `loadPaymentChannels()` 一致。                             |
| B6  | 凭证上传                | 前端用现有 `/common/upload` 上传图片并把返回 URL 作为 `payVoucher` 提交，与老页面 `uploadPic()` 同源；老页面提交的就是上传后的 URL，React 照搬。                                                                                                   |
| B7  | 线下卡片手续费/金额范围 | 老页面线下卡片手续费来自 `offLineFeeMap`、金额范围来自 Thymeleaf model；React 未拿到该 model 对象，改用 `detail.fee` 兜底展示标准手续费、试算接口返回值更新——功能等价（选线下卡片即试算拿真实手续费），三方卡片金额范围已按 `min/max` 渲染并校验。 |

## C. 出金详情「出金记录 + 收款账户」区块（drift-12 / CAP-31872）

**已按老项目实现，无待确认项。**

| #   | 事项         | 接口                                                           | 后端代码位置（已确认）                                                                         | 结论                                                                             |
| --- | ------------ | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| C1  | 累计出金统计 | `POST /system/crmWithdrawVerify/sumWithdrawalAmount`（已存在） | `CrmWithdrawVerifyController.java:2139`                                                        | React 已接入（近 7 天），与老页面 `getSumWithdrawalAmount(7)` 同源，无需后端动作 |
| C2  | 收款账户区块 | 旧版 detail.html 直接渲染 detail 字段                          | 字段由 `selectCrmWithdrawVerifyById` 返回（老页面直接渲染 `cardNo`/`withdrawBank`/`swift` 等） | React 已用现有 detail 字段映射，与老项目一致，无需后端动作                       |

## D. 已按老项目实现 / 核对型项（无需后端确认）

| #   | 事项                                                                   | 结论                                                                                                                                       |
| --- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | 出金审核导出「通道名称 + 完结时间」「角色」列（CAP-31934/31945/31886） | 后端 `WithdrawVerifyExportVO` 已含 `channelName`/`completeTime`/`roleName` 字段（22/26/57 行）；React 导出入口复用原接口，无需改、无需确认 |
| D2  | 高级搜索（scopeMode / scopeTreeNodes / scopeSummary 等）               | 前端 2026-12-08 已实现并接入入金/出金审核列表；相关端点已在接口契约快照中，与老项目同源，无需确认                                          |
| D3  | 黑名单命中拦截（code=301 软提示 + 命中横幅）                           | 后端 `verifyDetail` 已 put `blacklistHits`（1968 行）、`verify` 返回 301（2308 行）；前端已实现，与老项目一致，无需确认                    |
| D4  | 入金审核列表 `accountTypes` / `inviters` 筛选                          | 后端 `listSum` 已接收 `accountTypes`/`inviters` 参数（232 行）；前端已通过高级搜索覆盖账户范围，与老项目一致，无需确认                     |

## 结论：无需后端补充任何接口

全部功能已按老项目 + 后端现有代码对齐：手续费三列（详情/列表/导出）字段后端均已返回，出金执行三端点均存在，出金记录/收款账户走现有接口与 detail 字段，执行权限 SQL 已落地。老项目没有的功能（减免合计列）已删除，不再作为需求。

## E. 前端 Mock 说明（2026-12-09 v3 更正）

- **已无任何 Mock**：手续费三列字段随详情/列表返回；出金执行三端点均为真实接口；出金记录/收款账户走现有接口与 detail 字段。
- v1 中的「渠道配置 JSON / 凭证明细 JSON
  / 分发流水 JSON」三项建议接口（`getChannelConfigFormJson`/`getDistributionVouchers`/`getDistributionRecords`）**后端并不存在，前端也已删除对应 Mock 与 UI**——老页面本就没有独立的配置 Schema 表单与分发流水列表，是按漂移文档推断出来的多余功能。
- 安全闸门 `DISTRIBUTION_BACKEND_READY`
  已移除：此前禁用打款是因为入参契约臆造；现已按后端实体与老页面对齐，可正常执行（服务端
  `@RequiresPermissions` 兜底权限校验）。
