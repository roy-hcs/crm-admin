# P3c 任务卡：推广域缺失页面补齐（批 0–5 已交付，批 4b/6 收尾待放行）

> 2026-11-18 实施批次。可行性分析与 4 项拍板记录见会话 +
> `P3c-BACKEND-REQUESTS.md`；样式基准 = 功能语义 1:1 复刻 RuoYi、交互沿用仓内原语（combobox/dialog/table，以 P3a 权限包页为样板），不照搬 select2/bootstrap-table
> DOM。红线沿用 `REACT-TEST-INFRA-CHECKLIST.md` §0；本卡不构成 P4/A4 放行。

## 已拍板（2026-11-18 使用者）

1. 读取契约缺口 → 后端补端点（REQ-1~6，见 P3c-BACKEND-REQUESTS.md）；
2. spreadLink 表单按 RuoYi 下拉多选 1:1 语义（permPackage CSV 维持现状不升级）；
3. 本次一并做最小按钮权限机制（REQ-4 + HasPerm）；
4. 范围只补 B 类 10 条用例所需（推广素材/落地页/链接组/返佣推广链接不纳入）。

## 批次与交付物

| 批  | 内容                                                                                                                                                                                                           | 状态                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| 0   | 后端需求包 REQ-1~6（configWebsites/levers/detail+迁移候选/getInfo/getOpenAccountLimit/推广 tab 权限聚合）                                                                                                      | ✅ docs/P3c-BACKEND-REQUESTS.md     |
| 1   | 权限最小机制：userStore.permissions（null=门控关闭）+ useHasPerm + HasPerm + LoginForm 接线（REQ4_READY 开关）                                                                                                 | ✅                                  |
| 2   | API hooks（spreadLink.ts 18 个 / crmUserSpread.ts 8 个）+ i18n（spreadLinkPage/crmUserSpreadTab 双语，198+ key，标量/子树同名冲突以 .label 兜底）+ 路由 `/settings/promotion/links` 启用 + Sidebar 摘 disabled | ✅                                  |
| 3   | SpreadLinksPage（双 tab/6 字段搜索/12 列/工具栏门控/首页开关）+ RemovePersonalLinkDialog + SetOpenAccountDialog + PreferenceDialog + UserSearchPicker                                                          | ✅                                  |
| 4a  | PersonalLinkForm（新增/编辑 1:1：归属人代理搜索/编码查重+随机/链接预览/服务器→账号类型→预设杠杆联动/授权范围警示不阻止保存（C-M5-01 口径）/账户组≤10/角色单选/币种≤8；编辑态锁归属人/编码/类型）               | ✅                                  |
| 4b  | 平台直客/代理表单（多语言名称 tabs/可见范围四态/linkRebates 三组/ibReferLink）                                                                                                                                 | ⏳ 下轮（弹窗内如实渲染 TODO 面板） |
| 5   | CrmUserSpreadPage 客户详情推广 tab（权限包段 + 链接段 + 权限明细/管理弹窗）+ AgentTabsPage 接线（accountType!=1 + detail:spread 门控）                                                                         | ✅（聚合数据挂 REQ-6）              |
| 6   | 组件测试 12 条（useHasPerm 4 / spreadLinkFormTypes 2 / PersonalLinkForm 3 / SpreadLinksPage 4 / CrmUserSpreadPage 3，含 assert: 注释）                                                                         | ✅ 80/81                            |

## 门禁结果（2026-11-18 实跑）

- `pnpm typecheck` exit 0；`pnpm lint` 0E/49W（P3b 基线不变）；`pnpm build` ✓；
- `pnpm test` **80/81**——唯一红 = 契约 C4：**13 条 MISS 预期停机**
  （5 条 REQ-1~6 待后端端点 +
  4 条旧模板变量拼接历史端点 bound/search/removePersonal/checkSortUnique
  - 2 条 getConfig + aggregate +
    getInfo），收口路径同 P3a：补页推 origin/develop → kb-sync atlas weekly →
    `pnpm gen:api-contract` 快照重生 → test:contract 转绿。
    **不塞 allowlist、不改 admin-paths.json、不改断言。**
- `verify-p3c.json` 放行单未创建（按 P3b 纪律由人审在放行时定稿）。

## 人审待裁（verify-p3c 判据提案）

变异提案（minFailed=1，选点均为可观测行为）：

- MUT-P1 编码格式：`PersonalLinkForm.tsx` `SPREAD_CODE_PATTERN` 尾部 `{1,32}` →
  `{1,64}` → 纯数字用例变红路径（编码格式错误提示消失）
- MUT-P2 杠杆必选：`selections` 校验 `info.selectedLever.length === 0` → `false`
  → 杠杆 fallback 拦截失效
- MUT-P3 编辑锁定：`disabled={isEdit}`（编码输入框）→ `disabled={false}`
  → 编辑态编码可改
- MUT-P4 归属人授权警示：`!authorized.serverIds.includes(serverId)` → `true`
  → 无授权恒警示（或反向恒无警示）
- MUT-P5 权限门控：`useHasPerm` `required.some(...)` → `true` →
  SpreadLinksPage 门控用例红

## 已知边界与如实披露

- 未在浏览器验证（P4/A4 未放行）；REQ-1/2/3/5/6 未落地前：域名下拉为空（新增个人链接链路如实不可用）、编辑态资源区空回显、开户限制弹窗当前值不回显、推广 tab 权限聚合区如实空。
- 死端点不迁移：GET/POST
  spreadLink/setDefault 全仓无触发入口；add.html/edit.html 死模板未复刻。
- getServerAccountTypes 与 spreadPermPackage 同名端点**响应形状不同**（本 Controller 按 serverId 分桶带 typeList[].lever），类型已分开定义勿混用。
- AjaxResult 包装端点（bound/search/aggregate/detail 等）统一走 apiFormPost/apiGet（ApiResponse.data 取值）；TableDataInfo（list/oneUserSpreadInfo/list）走 \*Custom 顶层 rows/total。
- C-M5-01 口径修正：归属人未授权资源 =
  **浅黄警示 + 可选择**（不阻止保存），非禁用灰显——以旧页 applyAuthorizationHighlight 实现为准，e2e 卡预期如与"灰显不可选"表述冲突按此修正。
- permPackage 已交付页面的 CSV 文本输入与 RuoYi
  select2 的口径差（C-M1-09~16 用例预期）维持挂账，本批未动。

## B 类 10 条页面齐备度变化

43 条 admin 用例：33（页面已备）→ **+8 spreadLink 域 =
41**；C-M6-04/05 客户详情推广 tab 页面已具备（聚合数据挂 REQ-6）；C-M9-05 平台链接新增挂批 4b。全部端到端消费仍等 A4/A1/P4。
