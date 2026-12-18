# 权限包管理 · data-testid 契约（P3a）

> 事实来源：旧 RuoYi 模板
> `CRM/crm-admin/src/main/resources/templates/system/spreadPermPackage/`。本文件是权限包组件用例的落点清单，**不是预设阻断项**：先有用例，再由 agent 按
> `land-test-case` 补 testid；此处记录 P3a 已落地的那一批。

## 1. 已落地的 testid（25 个：24 固定 + 1 模板）

| testid                               | 落点                                              | 文件                    |
| ------------------------------------ | ------------------------------------------------- | ----------------------- |
| `spread-perm-screen`                 | 页面根节点                                        | `PermPackagePage.tsx`   |
| `spread-perm-list`                   | 列表容器（包 `DataTable`）                        | `PermPackagePage.tsx`   |
| `spread-perm-search-button`          | 搜索                                              | `PermPackagePage.tsx`   |
| `spread-perm-reset-button`           | 重置（`resetForm()` 清空 name/status/query/分页） | `PermPackagePage.tsx`   |
| `spread-perm-edit-button`            | 行内「编辑」                                      | `PermPackagePage.tsx`   |
| `spread-perm-delete-button`          | 行内「删除」                                      | `PermPackagePage.tsx`   |
| `spread-perm-change-status-button`   | 行内「启用/停用」                                 | `PermPackagePage.tsx`   |
| `spread-perm-dialog`                 | 新增/编辑弹窗内容根                               | `PermPackageDialog.tsx` |
| `spread-perm-name-field`             | 名称，`maxLength=32`、必填、blur 查重             | `PermPackageDialog.tsx` |
| `spread-perm-code-field`             | 编码，`maxLength=64`、blur 查重                   | `PermPackageDialog.tsx` |
| `spread-perm-remark-field`           | 描述，`maxLength=200` + 字符计数回显              | `PermPackageDialog.tsx` |
| `spread-perm-status-trigger`         | 表单状态下拉                                      | `PermPackageDialog.tsx` |
| `spread-perm-server-trigger`         | 交易服务器（逗号分隔）→ 联动账号类型              | `PermPackageDialog.tsx` |
| `spread-perm-account-type-option`    | 触发 `getServerAccountTypes` 查询                 | `PermPackageDialog.tsx` |
| `spread-perm-account-type-item`      | 联动返回的账号类型项（动态，多个）                | `PermPackageDialog.tsx` |
| `spread-perm-count-item`             | `countApplicableUsers` 回显                       | `PermPackageDialog.tsx` |
| `spread-perm-submit-button`          | 提交（校验不通过拦截）                            | `PermPackageDialog.tsx` |
| `spread-perm-mode-white`             | 名单模式「白名单」单选（CAP-31975）               | `PermPackageDialog.tsx` |
| `spread-perm-mode-black`             | 名单模式「黑名单」单选                            | `PermPackageDialog.tsx` |
| `spread-perm-mode-tip`               | 名单模式说明（白/黑两套文案）                     | `PermPackageDialog.tsx` |
| `spread-perm-mode-unknown-tip`       | 「无法回显已保存配置」护栏提示（过渡期）          | `PermPackageDialog.tsx` |
| `spread-perm-wipe-confirm`           | 保存会清空配置的二次确认条                        | `PermPackageDialog.tsx` |
| `spread-perm-wipe-continue`          | 「仍要保存」                                      | `PermPackageDialog.tsx` |
| `spread-perm-wipe-cancel`            | 放弃保存                                          | `PermPackageDialog.tsx` |
| `spread-perm-applicable-types-error` | 适用类型必填 / 勾中未填值的校验提示               | `PermPackageDialog.tsx` |

**模板类（按勾选动态生成，清单只记前缀）**：`spread-perm-type-${1..7}`
——适用类型 checkbox（1 不限 / 2 角色 / 3 指定用户 / 4 用户下级 / 5 代理下级 /
6 国家地区 / 7 标签）。

**动态项说明**：行内 3 个按钮在每一行重复出现（固定 testid，未拼后缀），P3b 断言请用
`getAllByTestId` 或 `within(row)` 定位；`spread-perm-account-type-item`
按联动结果数量动态生成。按 P3a 卡 §5「动态列表项用模板拼接，清单里只记前缀」的口径，此处未引入额外编号契约。

## 2. 字段与约束覆盖（19 个 `name=` 字段，一个不少）

- 基本：`id`(hidden→可编辑输入) `name` `code` `remark` `purpose`
  `purposeDisabled` `status`
- 配置：`serverIds` `accountGroupIds` `lever` `defaultRoleIds` `walletCurrency`
- 适用用户：`applicableUserSettings.{applicableMode, applicableTypes, roles, tags, countryId, userIds, userSubIds, agentSubIds}`
- 约束：`name` 必填 / 32（33 字符不可输入）、`code` 64、`remark` 200 +
  `descCount` 回显、多语言 `lang-name` 50 / `lang-remark`
  200 + 各自计数；`checkNameUnique` / `checkCodeUnique`
  失焦查重；`getServerAccountTypes` 联动；`countApplicableUsers` 回显。
- 列表：`name` + `status` 搜索、`resetForm()` 清空、启停、删除确认。

## 3. 与旧 RuoYi 的口径差异（11-14 17:4x 使用者裁定**采用本方案**，差异保留披露）

> 裁定原话：「关于待拍板的 1 和 2，使用你的方案，但留好注释，方便后续排查」。四项差异**不作简化、不砍字段、不伪造默认值**，均已按下方 §6 索引落到代码注释里。待后端补接口 /
> P3b 断言收口时，按注释里的「排查入口」定位即可。

1. **4 个视图端点不迁移**：`GET /system/spreadPermPackage`、`GET /add`、
   `GET /edit/{id}`、`GET /applicableUserList/{id}` 返回 Thymeleaf
   HTML 页；React 为 SPA，由客户端弹窗/表格承接，不调用这 4 个端点。其余
   **12 个业务端点 1:1 落地** （见
   `src/api/hooks/setting/spreadPermPackage.ts`）。字段与行为未因此减少。
2. **多语言语言列表来源**：旧页 `languages` 由服务端 `sys_language`
   字典注入（`SpreadPermPackageController#resolveLanguageLabel`）；React 侧暂无对应 REST 端点，因此实现为「手动添加语言条目 + 语言代码输入」，**不硬编码猜测任何语言字典值**。若要与旧页完全一致，需后端提供字典接口，再由人裁定补一个调用点。
   `lang-name` / `lang-remark` 的字段与 50/200 约束均保留。
3. **编辑回显范围**：`/list` 行只带主表字段，**不带**
   `applicableUserSettings`；旧页编辑由服务端渲染补出。当前编辑时适用用户配置初始化为空值，需后端提供详情接口或由 P3b 的 MSW
   fixture 补齐。已如实标注，未伪造默认值。
4. **数组字段提交形态**：旧页 select2 multiple 序列化为多值同名参数；React 侧
   `toPermPackageFormParams()` 统一 `join(',')` 成逗号串（后端实体 `serverIds`
   等本身即逗号串，`CrmApplicableUserSettings` 的 `List<String>`
   依赖 Spring 转换器）。该转换需 P3b 用 MSW 断言请求体形状确认。

## 4. 契约层状态（drift-11 复核，已收口）

`admin-paths.json` 中权限包 **12 条 path 全部在快照内**： `list` / `add` /
`edit` / `remove` / `change-status` / `checkNameUnique` / `checkCodeUnique` /
`countApplicableUsers` / `getServerAccountTypes` / `applicableUserList` /
`listEnabled` / `assignAgent`。

P3a 阶段曾缺 `add` / `edit` / `checkNameUnique` / `checkCodeUnique` /
`listEnabled` 5 条（当时契约判红属预期）；后续快照重生已补齐，
`pnpm test:contract` 现为 **4 passed**（src 905 文件 / 676 调用点 / skip 3）。
**未**往 `allowlist.ts` 塞条目，也未改 atlas 仓。

## 5. 实跑验证（11-14 17:2x）

| 项                   | 结果                                                           |
| -------------------- | -------------------------------------------------------------- |
| `pnpm typecheck`     | **0 错**                                                       |
| `pnpm lint`（全量）  | **0 error / 49 warning**，与 P2 基线一致，**新增文件零贡献**   |
| `pnpm build`         | **exit 0**                                                     |
| `pnpm test`          | 57 passed / **1 failed**（即下方契约红，非组件用例失败）       |
| `pnpm test:contract` | **1 failed / 3 passed**；`C4` 报 5 条 MISS，与 §4 预估完全一致 |
| 扫描规模             | src 文件 867 个 · 调用点 **641**（P2 时 629，+12）· skip 3     |

**过程中修掉一处漏扫**（重要）：最初 `apiFormPost<AjaxResult<unknown>>(...)`
的**嵌套泛型** 使 `endpoints.test.ts` 的 `FN_RE` 正则失配，`add` / `edit`
两个调用点被静默跳过，契约只报 3 条 MISS。已改为无泛型调用，**5 条缺口全部如实暴露**。这是增加覆盖而非为绿改调用点；扫描器本身的嵌套泛型局限未改判据，留作后续评估。

## 6. 决策注释索引（11-14 17:4x 补，排查入口）

使用者裁定「使用你的方案，但留好注释」。所有决策点就近写在代码里，按此表反查：

| 决策 / 差异                     | 代码落点                                                                                    | 注释里写了什么                                                                                                        |
| ------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **P-2** 旧模板 1:1、19 字段不砍 | `src/api/hooks/setting/spreadPermPackage.ts` 文件头                                         | 事实来源、不设二期缩减                                                                                                |
| **P-3** 路由 / 菜单命名         | `src/routes/settingsRoutes.tsx` 路由项上方、`src/components/layouts/Sidebar.tsx` 菜单项上方 | 采用 §2 推荐值；两处成对修改；前端路由 ≠ 后端 `/system/spreadPermPackage` 前缀                                        |
| **P-4** 批次顺序                | `spreadPermPackage.ts` 文件头 + `settingsRoutes.tsx` 路由项上方                             | 本轮只到补页 + 推远端；weekly/export → V7 → 快照重生 → P3b 留下一轮                                                   |
| 差异 ① 4 个视图端点不迁移       | `spreadPermPackage.ts` 文件头                                                               | 16 映射拆 12 业务 + 4 Thymeleaf 视图，SPA 用弹窗承接                                                                  |
| 差异 ② 多语言字典               | `PermPackageDialog.tsx` 多语言 `<section>` 内 JSX 注释                                      | 旧页靠 `sys_language` 注入、React 无 REST ⇒ 手填语言代码，**不硬编码猜字典值**；待后端补字典接口                      |
| 差异 ③ 编辑不回显适用用户配置   | `PermPackageDialog.tsx` 的 `fromListItem` 上方                                              | `/list` 不带该结构、不伪造默认值；**已知影响 = 编辑态直接保存会提交空配置**；收口二选一（详情接口 / P3b MSW fixture） |
| 差异 ④ 数组 `join(',')`         | `spreadPermPackage.ts` 的 `toPermPackageFormParams` 上方                                    | 后端实体本身是逗号串；**尚未被运行时 / MSW 确认**，P3b 需断请求体形状                                                 |
| 契约 5 条 MISS                  | `spreadPermPackage.ts` 文件头 + 5 个 hook（缺口 ①–⑤）上方                                   | 逐条标根因（旧模板变量拼接 → usage-driven 无 caller）+ 收口路径；**不塞白名单 / 不改 atlas / 不改断言**               |
| #5 / BUG-P2-02 收口             | `src/api/hooks/account/index.ts` 的 `useCrmUserVipEdit` 上方、`P2-TASK-CARD.md` §9.9        | CRM 仓 7 条证据链、字段比对、未发写请求声明、线上异常排查顺序                                                         |

> ⚠️ **注释写法纪律**：`endpoints.test.ts` 的 `FN_RE` 对整份 `src`
> 文本扫描且**不剥离注释**，所以 `src`
> 下任何注释都不要写出「API 函数名 + 左括号」的形态（会被当成新调用点，改变 641 这个计数）。文档文件（docs/）不在扫描范围内，不受此限。

## 7. testid 命名契约（全仓通用；原执行清单 §7，2026-12-14 迁入）

```
${域}-${元素}-${类型}
类型 ∈ field | button | link | screen | list | dialog | item | trigger | option
```

- 推广权限包页前缀 `spread-perm-`：如 `spread-perm-name-field`、
  `spread-perm-submit-button`、`spread-perm-list`、`spread-perm-reset-button`、
  `spread-perm-server-trigger`。
- 本仓先登记本文件；**不要自己写进
  `crm-e2e/contracts/testids.json`**（那份由 crm-e2e 侧按 A4 裁定后生成，挂账见
  `docs/DECISION-LOG.md`）。
- 动态列表项用模板拼接，清单里只记前缀。

## 8. 订阅管理 testid

| testid                            | 落点                              | 文件                    |
| --------------------------------- | --------------------------------- | ----------------------- |
| `subscription-page`               | 页面根节点                        | `SubscriptionPage.tsx`  |
| `subscription-status-tag`         | 顶部订阅状态标签                  | `SubscriptionPage.tsx`  |
| `subscription-empty`              | 无同步数据占位                    | `SubscriptionPage.tsx`  |
| `subscription-error`              | 接口失败占位                      | `SubscriptionPage.tsx`  |
| `subscription-plan-card`          | 套餐及状态卡片                    | `PlanStatusCard.tsx`    |
| `subscription-quota-card`         | 配额卡片                          | `QuotaCard.tsx`         |
| `subscription-quota-item`         | 配额项（动态，多项）              | `QuotaCard.tsx`         |
| `subscription-capability-card`    | 已订阅功能卡片                    | `CapabilityCard.tsx`    |
| `subscription-capability-tree`    | 功能树容器                        | `CapabilityCard.tsx`    |
| `subscription-capability-node`    | 功能树节点（动态，多个）          | `CapabilityCard.tsx`    |
| `subscription-capability-toggle`  | 功能树展开/收起按钮（动态，多个） | `CapabilityCard.tsx`    |
| `subscription-activity-card`      | 用户活跃统计卡片                  | `UserActivityCard.tsx`  |
| `subscription-activity-donut`     | 活跃占比环形图                    | `UserActivityCard.tsx`  |
| `subscription-activity-histogram` | 最近登录/注册分布直方图 SVG       | `ActivityHistogram.tsx` |
| `subscription-activity-tip`       | 直方图悬停提示                    | `ActivityHistogram.tsx` |
