# 交易账号快照 — 后端确认结果

> 范围：报表 → 资金报表 → 交易账号快照（新前端页面）依据：`_legacy_cache/01-pages.md`、`_legacy_cache/02-apis.md`，并逐项对照后端仓库
> `xbroker-crm-service`
> release 分支源码复核。结论：**原 9 项已全部关闭**。其中 7 项由前端直接按后端源码确认；剩余 2 项后端明确回复“不用管”，前端不做改动。

## 一、已按后端源码确认，无需改动

| #   | 事项                      | 核实结论                                                                                                                                                                                             | 证据                                                                                                               |
| --- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | 快照生成方式配置缺默认值  | `crm.deal.account.log.generated.mode` 确实没有 SQL 种子数据，但 Controller 视图方法、定时任务均按“非 2 即 1”处理；前端空值回退 `1` 与后端一致，无需补配置或新接口                                    | `CrmDealAccountLogController.setLogGeneratedTime`、`CrmDealAccountLogScheduled.crmDealAccountLogScheduled`         |
| 2   | 模式 2 下时间参数是否必填 | 定时任务仍以 `crm.deal.account.log.generated.time` 作为触发条件，模式 2 只是把该时点的执行逻辑改为 MT 历史报告；时间仍需保存。老页面提交时也不区分模式，一律校验时间                                 | 同上；`setLogGeneratedTime.html` 的 `submitHandler`                                                                |
| 3   | 新增字段的导出            | 实体未给 `mtTime`/`snapshotType`/`tradingVolume`/`profit`/`commission`/`swaps` 加 `@Excel`，导出确实不含这些字段，与老页面一致；本次前端不处理，如后续产品要求导出再单独提                           | `CrmDealAccountLog.java`、`crmDealAccountLog.html` 列定义                                                          |
| 4   | `snapshotType` 语义       | 全仓库只有两处赋值：`1=定时/历史报告快照`（`saveCrmDealAccountLog`）、`2=事件触发快照`（`CrmDealAccountLogAspect`），前端按此展示无误                                                                | `SyncDealAccountImpl.java`、`CrmDealAccountLogAspect.java`                                                         |
| 5   | `mtTime` 时间口径         | `mtTime` 与 `createTime` 同为 `java.util.Date`，`spring.jackson.date-format: yyyy-MM-dd HH:mm:ss`，前端直接展示字符串可行                                                                            | `application.yml`、`CrmDealAccountLog.java`                                                                        |
| 6   | 触发事件字典（新增 6–9）  | SQL 字典已含 6–9；中英文 properties 均有对应译文；老模板强制入金(2)/出金(3)、账号类型必填，前端新实现一致                                                                                            | `sql/old/crm_20260104.sql`、`messages_zh_CN.properties` / `messages_en_US.properties`、`setPreferenceSetting.html` |
| 7   | 快照 ID / 币种筛选        | 后端 `whereCondition` 确实只支持 `account`、`server`、`params[servers]`、`params[createTimeStart/End]`、`params[mtTimeStart/End]`、`params[triggeringEvent]`；前端移除这两个筛选项即可，无需后端改动 | `CrmDealAccountLogMapper.xml`                                                                                      |

## 二、后端明确不用管

| #   | 事项                                                                                               | 结论                                                                          |
| --- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| 1   | `params[mtTimeStart/End]` 在 `CrmDealAccountLogMapper.xml` 中过滤的是 `create_time` 而非 `mt_time` | 后端确认保持现状，前端不做处理；MT 时间筛选项保留提交，实际按后端当前行为生效 |
| 2   | `GET /data/dealAccountLogHistoryReport/rebuild` 是否开放前端入口                                   | 后端确认不用管，前端不加入口，继续作为运维接口                                |

## 三、联调问题与修复记录

1. **每日快照按钮不显示已设置时间**：`/system/config/getConfig` 返回纯文本（如
   `00:00`），通用请求封装强制 `response.json()`
   解析，非数字配置会抛错被兜底成空。`api.ts` 改为直接用 `response.text()`
   读取配置。
2. **列表无数据**：筛选参数以空串提交时，后端 mapper 的 `!= null`
   判断会把空串当成有效条件，生成 `server in ('')` /
   `create_time < ''`，把数据全部过滤掉。`api.ts` 在提交前剔除空值筛选参数。

## 四、服务端权限缺口（PR 评论发现，需后端补）

`CrmDealAccountLogController` 中仅 `view`、`list`、`export` 带
`@RequiresPermissions`；三个保存接口服务端不设防：

- `POST /system/crmDealAccountLog/saveLogGeneratedTime`
- `POST /system/crmDealAccountLog/savePreferenceSetting`
- `POST /system/crmDealAccountLog/saveMeritIndexSetting`

旧 UI 会按 `system:crmDealAccountLog:snapshot` / `preferenceSetting` /
`meritIndexSetting` 隐藏按钮；新前端已用 `HasPerm`
做展示层门控，但绕过 UI 直接调接口仍可修改配置。请后端补对应权限注解（含
`export` 与 `view/list` 的一致性复核）。

## 五、前端联调说明

本次临时 Mock 数据已按要求删除，页面统一走真实后端接口；仅保留触发事件字典的 9 条兜底选项，用于接口未返回字典时保证偏好设置弹窗可用。配置读取已改用统一的
`apiGetText`（保留 cookie / 重定向 / 错误 toast 行为）。
