# 账户范围功能 — 前后端契约核对结果

> 对应前端：`src/components/common/AccountScope/`（公用组件）+
> `src/pages/reports/trading/history/TradingHistoryPage.tsx`
>
> 后端依据（已实读代码，不是推测）：`/Users/tom-gao/projects/xbroker-crm-service`
>
> 本清单只保留**代码里查不到、确实需要后端/产品回答**的问题。能从后端代码直接确认的契约已并入下一节，不再作为“待确认”抛出，避免歧义。

## 一、已由后端代码确认（无需再问）

以下结论均可按后面的代码位置复核。

| 项目                      | 结论                                                                                                                                                                                                                     | 代码依据                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| 弹框树/回显/搜索/统计接口 | `POST /system/crmUser/scopeTreeNodes`、`scopeNodes`、`scopeSearch`、`scopeSummary` 均存在，直接 `@ResponseBody` 返回裸数组 / `Map`，无 `AjaxResult` 包装                                                                 | `crm-admin/.../CrmUserController.java:442-481`                                                 |
| 树节点字段                | `id / lastName / name / showId / accountType / inviterChain / levelName / level / hasChildren`；姓名由后端 `getUserName()` 拼成 `lastName + " " + name`；`accountType` 1=客户、2/3/4=代理                                | `crm-common/.../vo/ScopeUserNode.java:12-37`                                                   |
| 根节点与懒加载            | `parentId` 为空返回角色可见根用户；传 id 返回直属下级；单节点最多 1000 条                                                                                                                                                | `crm-system/.../CrmUserScopeServiceImpl.java:45-60`、`ICrmUserScopeService.java:22`            |
| 回显 `ids`                | 逗号分隔；后端会过滤空串、去重、最多 50 个；不存在/不可见节点直接忽略，空 `ids` 返回空列表                                                                                                                               | `CrmUserController.java:451-455`、`CrmUserScopeServiceImpl.java:62-78`                         |
| 弹框内搜索                | 按空格分词，`lastName+name`（忽略空格）、`showId`、`email` 模糊匹配，限当前角色伞下，最多 50 条                                                                                                                          | `CrmUserScopeServiceImpl.java:79-90`、`crm-common/.../mapper/crm/CrmUserScopeMapper.xml:58-77` |
| **`scopeMode` 取值**      | **`a`=全部伞下、`d`=仅直属客户、`s`=仅直属下级代理本人**；未传或非法值回退 `a`。不是 `1/2/3`，也不是勾选方式                                                                                                             | `crm-common/.../vo/AccountScopeQuery.java:22-35,67-70`                                         |
| 勾选决定与 ID 字段        | `r`→`scopeUserIds`（勾选范围）、`p`→`scopeSelfIds`（仅本人）、`x`→`scopeExcludeIds`（排除）；三者互斥，按深度由浅到深解析、深层覆盖浅层；`p` 只在 `d/s` 口径下单独勾选第一层下级时出现                                   | `accountScopeAdvanced.html:184-260,385-415`、`CrmUserScopeServiceImpl.java:93-112,226-258`     |
| `scopeIncludeSelf`        | 只认字符串 `'1'/'0'`；`'1'` 含本人，`'0'` 剔除，其它/未传回退全局配置 `adminIncludeSelf`（仅配置为 `'0'` 才剔除）                                                                                                        | `AccountScopeQuery.java:51-57,71`、`CrmUserScopeServiceImpl.java:201-212`                      |
| 高级统计返回              | `{userCount, dealAccountCount}`，**没有 `clientCount` / `accountCount`**；统计入参是顶层 scope 字段 + 顶层 `server`（不是 `params[...]`）                                                                                | `CrmUserController.java:458-470`、`CrmUserScopeServiceImpl.java:114-147`                       |
| 参数传递形状              | 顶层 `accounts`（代理 CRM 用户 ID）+ `params[drirectFlag]` / `params[scopeUserIds]` / `params[scopeSelfIds]` / `params[scopeExcludeIds]` / `params[scopeMode]` / `params[scopeIncludeSelf]`；**没有 `params[accounts]`** | `statistic_history.html:151-169`、`account-scope.js:154-175`                                   |
| 快捷范围优先级            | 高级搜索（有 `scopeUserIds`/`scopeSelfIds`）优先；否则走 `accounts + drirectFlag`，`a`=伞下所有、`d`=直客；老页面高级生效时 disable 快捷控件                                                                             | `crm-admin/.../common/CalculateController.java:155-235`、`account-scope.js:72-76`              |
| 空范围哨兵                | 有范围但解析不出用户时返回 `["-1"]`，调用方直接 `IN ('-1')`，不会放开全量                                                                                                                                                | `CalculateController.java:140-158`、`CrmUserScopeServiceImpl.java:108-111`                     |
| 交易历史列表/合计/导出    | 三个接口共用 `setHistoryQueryParamsNew`，都接收同一组 scope 参数；数仓与 MySQL 分支都做了解析                                                                                                                            | `crm-admin/.../crm/TradeReportController.java:83-85,188-190,357-364,461-495`                   |
| 代理下拉                  | `POST /system/crmUser/listBase`，`origin=0`，`params.fiveCons` 搜索，取 `rows[].id / lastName / name / showId`                                                                                                           | `CrmUserController.java:1349-1351,1427`                                                        |
| 权限码                    | `scopeTreeNodes / scopeNodes / scopeSummary / scopeSearch` 没有方法级 `@RequiresPermissions`（`scopeSearch` 只有 `@Log`），不需要额外权限码                                                                              | `CrmUserController.java:442-481`                                                               |
| 弹框配置                  | 后端新增 `GET /system/crmUser/accountScopeAdvancedDefault`，返回 `includeSelfDefault`（`!"0".equals(adminIncludeSelf)`，未配置为 `true`）和 `maxRoots = 50`；前端已接入并保留兜底                                        | `CrmUserController.java:430-436`、`ICrmUserScopeService.java:22`、后端新增接口（用户确认）     |

## 二、本次对比发现并已修正的问题

1. **`scopeMode` 完全用错**：原实现 `1/2/3` 且把「勾选方式」当成口径，后端实际是
   `a/d/s`，且口径与勾选决定是两个独立维度。已改为范围口径单选（`a/d/s`）+ 勾选决定由节点勾选状态推导（`r/p/x`）。
2. **`scopeSummary` 永远返回 0**：原实现把参数塞进 `params[...]`，而后端用
   `@RequestParam Map` 读顶层字段；返回字段也按 `clientCount` 读，实际是
   `dealAccountCount`。已改为顶层扁平入参并带上 `server`，展示交易账号数。
3. **`params[accounts]` 是多余的**：后端不读，老页面也不提交。已移除，仅保留顶层
   `accounts`。
4. **高级范围生效时仍提交快捷 `accounts` /
   `drirectFlag`**：已按老页面 disable 快捷控件的语义，在高级勾选生效时不再提交这两项。
5. **默认值与后端相反**：`includeSelfDefault` 原为 `false`、`maxRoots` 原为
   `20`、`scopeMode` 空串；已改为 `true / 50 / a`。
6. **树节点类型标签恒为“代理”**：后端 `accountType=1` 是客户，已按 `accountType`
   区分客户/代理。
7. **缺少 `maxRoots`
   限制和切换口径确认**：已补 50 个上限提示、切换口径清空勾选的确认，并补齐中英文案。
8. **姓名拼接少空格**：后端 `getUserName()` 为 `lastName + " " + name`，已对齐。

## 三、原唯一待确认项已收口

| #   | 问题                                                          | 状态                                                                                                     | 当前前端处理                                                                                                                           |
| --- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 管理端弹框配置 `includeSelfDefault` / `maxRoots` 的 JSON 接口 | 后端已提供 `GET /system/crmUser/accountScopeAdvancedDefault`，直接返回这两个字段；不再读取 HTML 内联变量 | `api.ts` 增加 `getAccountScopeAdvancedDefault()`，弹框打开时读取；`types.ts` 的 `DEFAULT_SCOPE_CONFIG` 仅作为接口未就绪/失败时的兜底值 |

## 四、已明确的口径（不再作为问题）

- **只跑管理端**：当前 React 项目只对接 `/system/crmUser/*`，IB 端
  `/user/scope/*` 不需要兼容。
- **合计保持老行为**：`selectOther`
  仍只由抽屉表单里的其它筛选项决定，账户范围不触发 `selectOther='1'`。

## 五、组件替换范围（已实施）

按「只替换精确匹配
`<SelectUpperDropdown />`、且只在列表筛选场景」的约定，已把公用账户范围组件移到页面工具栏：

- 共 **19 个列表页**完成替换（报表 / 财务 / 返佣 / 审核 /
  CRM 账户 / 交易账户等），加上原先的交易历史页共 20 处。
- 表单侧删除旧下拉与 `JSON.parse(data.accounts)` 逻辑，改为
  `setParams(prev => ...)` 保留工具栏写入的账户范围；抽屉提交/重置都调用
  `reset(true)` 保留范围。
- 页面侧通过 `useAccountScopeToolbar(setParams, setOtherParams?, setPageNum?)`
  统一回写：应用或清空范围时回到第一页；`accounts` 只写顶层，不再写
  `params[accounts]`；reset 支持 `preserveAccountScope` 参数。
- 弹框再次打开时按已勾选的顶层节点重建树并自动展开「仅本人」节点的上级，对齐老版
  `loadSelected()`，不再恒载根用户。
- 未替换：带自定义 props 的 5 处（`agentUserId`、`labelShow={false}`
  等），以及「新增站内信」弹窗里的一处（非列表筛选）。

## 六、非阻塞观察（不作为待确认项）

- 交易历史页当前没有接入老页面的 `historyListSum`
  合计行；这与账户范围参数契约无关，但如果要恢复合计展示，需复用同一组 scope 参数。
- 旧的多语言 key（`decision*`、`modeInclude/modeSelf/modeExclude`、`summary`、`clientCount`）经确认无引用，已从
  `en.json` / `zh.json` 删除；摘要改为 `selectedCount` + 新增
  `excludedCount`，排除节点单独计数。
