# P3c 后端需求包：推广域补页读取契约（4 个小端点）

> 产出：2026-11-18
> P3c 批 0。背景：React 后台补齐推广域缺失页面（推广链接页族 + 客户详情推广 tab，任务卡见 P3c-TASK-CARD.md），功能语义按 RuoYi 旧页 1:1 复刻。以下 4 个读取端点在旧后台只以 Thymeleaf 页面渲染（ModelMap 塞 Model）或 shiro 标签形态存在，**SPA 无法消费，需要 JSON 化**。全部为只读查询端点，无写操作；实现上是把现有 service 调用原样暴露，不需要新业务逻辑。先例：`GET /system/spreadPermPackage/getServerAccountTypes`、`GET /system/spreadPermPackage/getOwnerAuthorizedResources`
> 就是同款 SPA 化改造（SpreadPermPackageController），照这两个的写法即可。

## 优先级与阻塞关系

| #   | 端点                | 阻塞的前端批次                                               |
| --- | ------------------- | ------------------------------------------------------------ |
| 1   | configWebsites      | P3c 批 4（add/edit 表单「平台网址」下拉）                    |
| 2   | levers              | P3c 批 4（服务器→杠杆联动）                                  |
| 3   | detail/{id}         | P3c 批 4（edit 三形态回显）                                  |
| 4   | getInfo             | P3c 批 1（按钮权限门控的真实数据源；落地前前端用超管降级桩） |
| 5   | getOpenAccountLimit | P3c 批 3（开户限制设置弹窗的当前值回显）                     |

前端在端点落地前按约定形状留 TODO 接口位（类型已定义、hook 已写、不接线），不阻塞其它页面开发。

---

## REQ-1 域名列表：`GET /system/spreadLink/configWebsites`

- **现状**：`SpreadLinkController#add`（约 :148-152）与 `#edit` 通过
  `spreadLinkConfigService.selectSpreadLinkConfigList(query)`
  查询后塞 ModelMap（`websites`/`agentWebsites`），仅 Thymeleaf 渲染可读。`SysConfigController`
  的 registrySetting 系页面同样只塞 Model。
- **参数**：`linkType`（Integer，必填）——`1`=直客推广链接域名，`2`=代理推广链接域名（`Constant.LINKTYPE_ONE/TWO`）。
- **响应**：`AjaxResult<List<SpreadLinkConfig>>`，实体现成（crm-common
  `com.ruoyi.system.domain.SpreadLinkConfig`，字段 `id` / `linkType` /
  `linkAddr`）。
- **权限**：建议
  `@RequiresPermissions("system:spreadLink:list")`（页面本身已要求 list 可见）。
- **用途**：新增/编辑表单「平台网址」下拉数据源（RuoYi
  addDirect/addAgent/addPersonalLink 的 `platformWeb` 字段候选集）。

## REQ-2 杠杆候选：`GET /system/spreadLink/levers`

- **现状**：`SpreadLinkController#add/#edit` 里
  `mtAccountSettingService.selectAllLeverByKey("lever")` 返回 `String[]`
  塞 ModelMap（`allLever`）。该 key 即平台设置里的杠杆配置（如 `1:100,1:200,…`
  形态，以现有 service 返回为准）。
- **参数**：无。
- **响应**：`AjaxResult<List<String>>`（直接包 `selectAllLeverByKey` 返回值）。
- **权限**：同 REQ-1，`system:spreadLink:list`。
- **用途**：个人链接表单服务器→账号类型→杠杆联动中的杠杆候选（C-M3-04 预设杠杆收敛用例依赖）。

## REQ-3 链接编辑回显详情：`GET /system/spreadLink/detail/{id}`

- **现状**：`SpreadLinkController#edit/:250-262` 与私有方法
  `editPersonalLink/:374-390`
  把回显数据塞 ModelMap 供 editDirect/editAgent/editPersonalLink 三个模板渲染，SPA 拿不到：
  - 主体：`spreadLinkService.selectSpreadLinkById(id)`（SpreadLink，43 字段）
  - 已选币种：`spreadLinkCurrencyService.selectCurrencyAbbrsByLinkId(id)`
  - 个人链接已选开户资源：`spreadLinkLeverService.selectSysSpreadLinkLeverByLinkId(id)`（SpreadLinkLever 列表）
  - 归属人回显：`userService.selectCrmUserByIdFromCache(userId)` →
    `ownerText`（userName (showId)）+ `ownerShowId`
  - 多语言名称 infoList / 返佣层级 / 杠杆等（edit 方法内已有同 add 的候选装载）
  - **删除迁移候选**：`removePersonalPage/:621-643` 的 `otherLinkOptions`
    （`selectPersonalLinksByUserId(userId, excludeId)`，option text =
    "类型 · 链接名 · 推广编码"）——同样只塞页面 Model，折叠进本端点（belongType=1 时返回，否则空数组），避免为删除弹窗单开端点。
- **参数**：路径 `id`（链接 id）。
- **响应**：`AjaxResult<SpreadLinkDetailVO>`，建议形状（字段名以实体为准）：

  ```json
  {
    "code": 0,
    "data": {
      "spreadLink": {
        /* SpreadLink 主体，含 linkName/linkType/platformWeb/spreadCode/channel/
                         sort/visibleRange/useableRange/accountGroup/defaultRole/serverId/
                         currencies/多语言名称集合 等 */
      },
      "selectedCurrencies": ["USD", "USDT"],
      "leverList": [
        /* SpreadLinkLever：serverId/accountType/lever，个人链接资源回显 */
      ],
      "ownerText": "张三 (555555001)",
      "ownerShowId": "555555001",
      "otherLinkOptions": [
        { "id": "...", "text": "直客注册邀请 · 链接名 · 推广编码" }
      ]
    }
  }
  ```

- **权限**：`@RequiresPermissions("system:spreadLink:edit")`（与 POST
  /edit 对齐）。
- **用途**：批 4 编辑表单回显；多语言名称/适用用户等子表数据全在这里，避免前端拼装。

## REQ-4 当前用户权限：`GET /system/user/getInfo`

- **现状**：该定制版 RuoYi **没有**标准 `/getInfo`
  端点；按钮权限只存在于两个地方——服务端 `@RequiresPermissions` 注解与模板
  `shiro:hasPermission` / `@permission.hasPermi(...)`
  标签（SpreadLinkController:177-178 即有
  `@permission.hasPermi('system:spreadLink:edit')` 用法）。React
  SPA 需要一份按钮权限标识清单来做前端显隐（对齐 shiro 语义：无权限 = 隐藏）。
- **参数**：无（当前登录会话）。
- **响应**：对齐 RuoYi 标准形状：

  ```json
  { "code": 0, "msg": "...", "user": { /* sys_user */ }, "roles": ["admin"],
    "permissions": ["*:*:*", "system:spreadLink:list", "system:spreadLink:add", ...] }
  ```

- **权限**：登录即可（无 @RequiresPermissions）。
- **用途**：React 最小按钮权限机制（HasPerm 组件）数据源；覆盖本批全部权限标识：
  `system:spreadLink:{list,add,edit,remove,accountLimit,preference}`、
  `system:spreadPermPackage:{view,assign}`、`system:crmUser:detail:spread`。

---

## 验收口径（后端自测建议）

1. 四个端点全部 `@ResponseBody`，AjaxResult 包裹，code=0。
2. REQ-1/2/3 的数据与旧页面渲染一致（同一 service 调用，零新逻辑）。
3. REQ-4 的 permissions 与 `@RequiresPermissions`
   注解/shiro 标签使用的标识同源（同一 permission service）。
4. 不改任何现有端点行为；新增路由不与现网冲突。

---

## REQ-5 开户限制当前值：`GET /system/mtAccountSetting/getOpenAccountLimit`

- **现状**：`SpreadLinkController#setOpenAccount/:868-877` 页面渲染时读
  `mtAccountSettingService.selectKeyValue("spreadLinkAccountOpen" / "spreadLinkRestrictedType")`
  塞 Model（mt_account_setting
  KV 表，**非 sys_config**，不能走 getConfig）。保存端点
  `POST /system/mtAccountSetting/setOpenAccount` 已是 JSON 形态（现成）。
- **参数**：无。
- **响应**：`AjaxResult<Map<String,String>>`：`{ "spreadLinkAccountOpen": "true|false", "spreadLinkRestrictedType": "1|2" }`
  （1=首次限制 2=全局限制；键值语义与保存端点一致）。
- **权限**：与保存端点对齐（旧页按钮权限 `system:spreadLink:accountLimit`）。
- **用途**：React「开户限制设置」弹窗打开时的开关/限制类型回显。

---

## REQ-6 推广 tab 权限聚合：`GET /system/crmUserSpread/oneUserSpreadInfo/aggregate/{userId}`

- **现状**：客户详情"推广"tab 的权限明细数据（已分配权限包卡片、汇聚权限聚合、可用权限计数、副标题"N 类权限范围 ·
  M 项可用权限"）全部由 `CrmUserSpreadController#oneUserSpreadInfo/:82-118`
  在**页面渲染时**组装塞 Model（permPackages / permAgg / permItemCount /
  permDetailSubtitle），SPA 拿不到；bound 列表端点（REQ 已落地）只返回绑定元数据，不含聚合。
- **参数**：路径 `userId`。
- **响应**：把现有私有组装逻辑 JSON 化（数据源与口径零改动）：

  ```json
  {
    "code": 0,
    "data": {
      "permPackages": [
        { "id": "...", "code": "...", "name": "...", "status": 1 }
      ],
      "permPackageCount": 2,
      "permValidCount": 2,
      "permItemCount": 9,
      "categoryCount": 3,
      "accountTypeKeyCount": 2,
      "permAgg": {
        "servers": [
          {
            "serverId": "...",
            "serverName": "...",
            "serviceTypeLabel": "MT4",
            "servicePropertyLabel": "真实",
            "typeCount": 2,
            "typeNames": ["Cent", "Standard"]
          }
        ],
        "leverList": ["1:100", "1:200"],
        "accountGroupNames": [],
        "roleNames": [],
        "linkTypeNames": [],
        "promotionActionNames": [],
        "otherPermCount": 7
      }
    }
  }
  ```

- **权限**：`@RequiresPermissions("system:crmUser:detail:spread")`（与页面渲染一致）。
- **用途**：React 推广 tab「权限明细」弹窗（C-M6-02 可用权限计数与明细一致性）。
