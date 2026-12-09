# PR 预检报告 —— 入金审核 / 出金审核新增功能

> 生成日期：2026-12-09。目的：提交 PR 前自查，站在 reviewer 视角找漏洞。结论：**已修复 9 处问题，其中 3 处为资金/金额一致性相关**；本次改动相关校验全部通过（仓库级
> `format:check` 的既有问题见第四节）。

---

## 一、改动范围

- 新增功能：手续费三列（列表/详情）、三方出金手动分发/出金执行、出金详情「出金记录 + 收款账户」。
- 新增文件：3 个 API 域（`feeReduction`/`manualDistribution`/`withdrawExtra`）+
  2 个详情组件 + 1 个弹窗 + 2 份文档。
- 修改文件：4 个页面/表单、2 个 locale、review 类型层与 index。
- **无 Mock、无安全闸门**：所有契约均来自后端 `xbroker-crm-service` 源码实读。

## 二、预检发现并已修复的问题

| #   | 严重度 | 问题                                                         | 影响                                             | 修复                                                                                                     |
| --- | ------ | ------------------------------------------------------------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| 1   | 中     | `payType` 只看地址/卡号，未按 method 分流                    | 加密货币/钱包/自定义渠道拉错通道列表             | 按老页面 `loadPaymentChannels()` 用 method 分流；补 `eWallet` 类型                                       |
| 2   | 中     | 缺通道金额范围校验                                           | 超范围仍可提交打款                               | 按 `restrictCurrency` 校验 min/max，超范围提示并拦截                                                     |
| 3   | 中     | method=5 线下提交写死 method=2                               | 加密货币/钱包线下出金被当银行汇款                | 按老页面 paymentSubmit() 细分 6/15/2                                                                     |
| 4   | **高** | 出金详情改标准手续费未同步 `actualFee` 表单值                | 提交的 actualFee 与到账金额口径不一致            | 标准手续费 onChange 同步 `setValue('actualFee', calculateActualFee(...))`                                |
| 5   | 中     | `!detail.fee` 把 fee=0 误判为未试算                          | 手续费为 0 的合法场景被拦截                      | 改为 `submitFee == null \|\| submitFee === ''`                                                           |
| 6   | 中     | 缺「手续费 ≥ 本金」校验（老页面有）                          | 手续费吃掉本金的异常单仍可提交                   | 补 fee 非负/NaN、fee ≥ 本金拦截（按币种选 factWithdraw/withdraw）                                        |
| 7   | 低     | 「待后端确认/草案」注释残留 + 死字段                         | 与「无待确认项」结论矛盾、review 困惑            | 清理注释口径；删除 `sumReduceFee`/`sumActualFee` 死字段                                                  |
| 8   | 低     | `ReviewWithdrawalDetailPage` 的 `if (isLoading)` 缺 `return` | loading 态不显示，数据未就绪时可能渲染空状态     | 补 `return (<RrhCircleLoading />)`，并移除 JSX 内多余分号                                                |
| 9   | 中     | 手动分发按钮未做 `execute` 权限门控                          | 与老页面前端隐藏逻辑不一致，无权限用户仍看到入口 | 用项目 `HasPerm` 包裹按钮，权限点 `system:crmWithdrawVerify:execute`；服务端 `@RequiresPermissions` 兜底 |

另：用户可见文案中的「后端未返回」已全部改为 `--`（不带币种），由
`formatFeeValue` 统一处理，并补 2 项单测。

## 三、给 reviewer 的说明（预期会被问到的点）

1. **为什么没有 Mock / 安全闸门？**
   三个出金执行端点（`getPaymentChannels`/`calculateWithdrawFeeThird`/`initiateDeduction`）后端源码均存在且在契约快照中，前端按老页面入参契约对接；手续费三列字段后端也已返回。老项目与 React 对接同一后端，无需 Mock。
2. **手续费计算口径为何与老页面 JS 不同？** 老页面在编辑态按
   `min(标准, maxReduceFee)` + 跨币种换算实时算；React 直接用后端已算好的
   `reduceFee`/`actualFee` 展示（结果一致），仅用户改标准手续费时用
   `calculateActualFee` 推导实际。老页面 `maxReduceFee` 由 Thymeleaf
   model 注入、不在 JSON 契约里，React 无此值也不需要。
3. **权限按钮**：已用项目标准 `HasPerm` 组件按
   `system:crmWithdrawVerify:execute` 门控（与老页面 `@permission.hasPermi`
   一致），服务端也有 `@RequiresPermissions` 兜底（后端 `sql/update_1.13.4.sql`
   已落地）。注意：本项目 `REQ4_READY=false`（权限点接口 `/system/user/getInfo`
   尚未落地），当前 `useHasPerm` 在未加载权限时一律放行，所以按钮
   **现在不会被隐藏**——等 REQ-4 落地后自动生效。这是项目级权限体系现状，非本 PR 引入。
4. **出金合计为何没有减免/实际列？**
   老项目合计区本就只有出金金额与手续费合计，后端 listSum 也只返回这些；React 与老项目一致。
5. **既有问题已顺带修复**：`ReviewWithdrawalDetailPage.tsx` 的 `if (isLoading)`
   块原先缺少
   `return`（loading 不显示），本 PR 已补上（同时去掉 JSX 内多余分号）。

## 四、校验结果

- `pnpm typecheck`：通过
- `pnpm test`：16 文件 / 105 项通过（含手续费单测、接口契约测试）
- `pnpm build`：通过（仅 Vite chunk size 提示，非错误）
- `pnpm lint`：0 error / 49
  warning；本次改动文件无新增 warning（既有 warning 多为 react-refresh /
  useMemo 依赖）
- Prettier：本次改动文件全部通过；仓库级 `pnpm format:check`
  仍有 41 个既有未格式化文件，与本次 PR 无关
- i18n：zh/en 键集合零差集（3222 keys）；用户可见的「后端未返回 /
  notReturned」已清理
- 接口契约：3 个新端点均命中快照

## 五、测试建议

按 `docs/REVIEW_DEPOSIT_WITHDRAWAL_IMPLEMENTATION.md`
的「如何测试」章节逐项验证，重点：

- 手续费三列的减免/实际联动、fee=0、字段缺失显示 `--`
- 出金执行：通道切换试算、金额范围/手续费边界拦截、线上线下入参、method 分流
- 出金记录累计 + 收款账户区块
