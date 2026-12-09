/**
 * P2 契约断言白名单（docs/P2-TASK-CARD.md §3 C5；P2b 到期机制见该卡 §9.6）
 *
 * 只用于「约定契约 / atlas 版本差缺口」类 mismatch；≤10 条；不许用它吞掉扫描失败
 * （扫描失败走 skip 计数口径，见 endpoints.test.ts）。新增调用点判红不许加条目换绿（P2 卡 §6）。
 * 每条必须含 reason（附代码级证据、可核验）与登记日期；快照日后覆盖到对应端点时
 * 该条自动失效（endpoints.test.ts 白名单卫生断言会红），届时删除本条目即收口。
 *
 * P2b（11-13 人放行）：原 stale 断言只判「条目自身 path 是否进快照」，对结构上进不了
 * 快照的条目（范围外 / 错 path）永不触发，会永久沉底；调用点修好后忘记删条目还会
 * 留下无人引用的幽灵豁免。故每条补 expires（UTC 复核到期日）+ owner（责任归属），
 * 由 endpoints.test.ts 的到期 / orphan 断言兜底。到期后只允许「收口删条目」或
 * 「人审复核后改 expires」，不许改断言换绿。bugId 关联 §9.5 缺陷台账。
 *
 * 11-14 23:4x 根因核查（人审，只读）：#2/#3 的「atlas 版本差缺口」分类均属误判，已按事实
 * 订正 reason，expires / path / 断言 / 调用点一字未动。#2 是结构性范围缺口（Thymeleaf
 * 视图端点被 exports 按设计跳过），周更永远补不出；#3 是 atlas 提取器缺陷（本地 commit
 * df9833e 已修），需下轮 weekly + export 才落入快照。
 *
 * 11-14 23:5x 人审裁定（使用者「按你推荐的做」放行）：两条 11-20 到期项均作
 * 「人审复核后延期」——不改断言、不改调用点、不提前周更、不删条目换绿。
 *   #3 延至 2026-11-27；#2 延至 2026-12-05（CRM 仓只读核查确认该 Controller 下没有返回
 *      RebateSettingPageData 的 JSON GET，需后端立项补接口，见 P2-TASK-CARD.md §9.10）。
 * 到期日仍是硬约束，到期未收口即判红；下次只允许收口删条目或再次人审延期。
 *
 * 2026-11-15 #3 收口（atlas 提取器 {} 回归后续批）：修 normalizeCallPath 剥离 query 位
 * 尾部 {}（atlas eceb037，npm test 76/76）→ weekly+export 快照
 * 2026-11-15T11-14-10-915Z → 重生 admin-paths.json（951→952，仅 +1 双参 route、
 * 零删除、零新 MISS）→ C5 stale 断言按设计判红（仅 #3 一条）→ 删本条目收口。
 * 断言、调用点、其余白名单一字未动；当前白名单 2 条（#1 11-27 / #2 12-05）。
 *
 * 2026-12-08 人审复核（使用者放行「后端无新增则延期」）：#1/#2 到期判红后双双延期至
 * 2026-12-22。CRM 仓只读复查（origin/test cc57ddbaa2 / origin/release 14e0643cd5，均为
 * 当日 tip）：#1 /logout 仍不在 crm-admin 模块任何 Controller 映射（crm-client 的
 * CrmUserController 有 GET /logout，但属客户端服务、非同一部署单元，atlas 不扫）；
 * #2 RebateSettingPageData 双分支仍 0 命中，CrmUserRebateTemplateController 两个 GET
 * 仍为 String+ModelMap 视图，快照仅收录其 2 个 POST 写接口。断言、调用点、path、owner
 * 均未动。另注：C4 当日另有 10 处 MISS，均系 P3c 批（aba21af）接口位调用点（REQ-1/2/3/5/6
 * 等，后端未落地），与白名单无关，按 P3c 惯例待端点落地后随周更收进快照。
 *
 * 2026-12-09 人审裁定（使用者拍板「方案 A：白名单 8 条」，推翻 12-08「不塞白名单」口径）：
 * C4 的 10 处 MISS 分流收口——
 *   ① 2 处扫描器误报（GET /system/config/getConfig?key=... ×2）：快照已有裸 path，
 *      normalizeUrl 纯字面量分支补齐与模板分支同口径的 query 剥离后直接命中快照，
 *      不进白名单（endpoints.test.ts 同日修复）；
 *   ② 8 处进白名单（#3~#10，expires 均为 2026-12-22，与 #1/#2 同批人审复核）：
 *      分两小类——a) removePersonal/checkSortUnique 为旧端点已落地（origin/test
 *      SpreadLinkController.java:648/:744），属 atlas 提取缺口，下次 weekly 即可收口；
 *      b) 其余 6 条系 P3c 约定契约后端未落地（REQ-1/2/3/4/5/6，Linear CAP-32225/
 *      32223/32226/32227），待后端立项落地随周更收进快照。
 *   C5 白名单 2→10 条顶满（上限恰好 10）：P3c 为封闭集合，端点分批落地后 stale 断言
 *   驱动逐条删除、余量自动恢复。扫描器 query 剥离只可能把 MISS 变命中、不产生新 MISS。
 */
export interface AllowlistEntry {
  /** 调用点归一化 method（GET/POST/PUT/DELETE） */
  method: string;
  /** 调用点归一化 path（${...} 已转 {param}；保留原形态含空段） */
  path: string;
  /** 不在快照的原因：证据位置 + 分类（atlas 版本差缺口 / 非 Controller 层 / 疑似缺陷待人审裁定） */
  reason: string;
  /** 登记日期 */
  date: string;
  /** 复核到期日（YYYY-MM-DD，UTC）：到期后契约套件变红，强制复核或收口 */
  expires: string;
  /** 责任归属（团队 / 角色标识）：到期或收口时找谁 */
  owner: string;
  /** 已登记缺陷时关联 docs/P2-TASK-CARD.md §9.5 台账编号；非缺陷类豁免不填 */
  bugId?: string;
}

export const ALLOWLIST: AllowlistEntry[] = [
  {
    method: 'GET',
    path: '/logout',
    reason:
      '非 Controller 层（atlas 范围缺口）：登出不在 crm-admin 后端任何 Controller 映射里（全 java 目录仅业务侧 forceLogout 命中），属网关/认证层处理（KB url-map 已知同边界）；React 侧 GET /logout 语义为登出，端点存在但契约快照无此 path。2026-12-08 人审复核延期至 2026-12-22：CRM 仓只读复查（test cc57ddbaa2 / release 14e0643cd5）仍无 crm-admin 模块 /logout Controller 映射（仅 crm-client 客户端服务有，非同一部署单元）',
    date: '2026-11-13',
    expires: '2026-12-22',
    owner: 'atlas-owner',
  },
  {
    method: 'GET',
    path: '/system/crmUserRebateTemplate/oneUserTemplateInfo/{param}/{param}',
    reason:
      '结构性范围缺口（非 atlas 版本差）：双参端点 GET /system/crmUserRebateTemplate/oneUserTemplateInfo/{rebateType}/{id} 是 Thymeleaf 视图端点（CrmUserRebateTemplateController.java:91 返回 String + ModelMap），atlas src/exports.mjs:82 按设计跳过 response.kind=view，usage-driven 路线 A 下任何周更都不会收进 exports。React 侧 agent.ts:329 却用 apiGet 当 JSON 读取该视图端点，源码 :322 TODO 已注明需与后端确认对应的 JSON REST 接口——属调用点侧待确认疑点，未经人审不得改调用点（C5）。11-14 23:4x 根因核查订正；11-14 人审延期至 2026-12-05：CRM 只读核查（release 分支）确认该 Controller 下没有任何返回 RebateSettingPageData 的 JSON GET——只有 2 个视图 GET、3 个带 @ResponseBody 的 POST 写接口，以及 /getRebateAccount/{userId}（返回账户钱包列表 + 用户信息，语义不同，不能替代）。React 侧实际拿到的是 manage_template.html，需后端立项补 JSON REST 接口；C5 下不改调用点、不改断言。详见 P2-TASK-CARD.md §9.10。2026-12-08 人审复核延期至 2026-12-22：CRM 仓双分支复查（test cc57ddbaa2 / release 14e0643cd5）RebateSettingPageData 仍 0 命中，两个 GET 仍为视图端点，快照仅含其 2 个 POST 写接口（edit / editSaveModel2），JSON REST 接口仍未立项。',
    date: '2026-11-13',
    expires: '2026-12-22',
    owner: 'kb-sync',
  },
  {
    method: 'POST',
    path: '/system/spreadLink/removePersonal',
    reason:
      'atlas 提取缺口（端点已落地）：POST /system/spreadLink/removePersonal 在 origin/test SpreadLinkController.java:648 存在（旧页删除个人链接弹窗的提交端点，React 侧 spreadLink.ts:95 useRemovePersonalSpreadLink 迁移调用），但 2026-11-15 快照未收录该映射（同 Controller 的 add/edit/list/remove 等均已收录）。下次 atlas weekly 预期自动收进快照，届时 stale 断言判红删本条收口。2026-12-09 人审登记（方案 A 批次，见头部记录）',
    date: '2026-12-09',
    expires: '2026-12-22',
    owner: 'atlas-owner',
  },
  {
    method: 'POST',
    path: '/system/spreadLink/checkSortUnique',
    reason:
      'atlas 提取缺口（端点已落地）：POST /system/spreadLink/checkSortUnique 在 origin/test SpreadLinkController.java:744 存在（排序唯一性校验，同 CrmBankController 同名端点模式；React 侧 spreadLink.ts:129 useCheckSpreadSortUnique 迁移调用），2026-11-15 快照未收录。下次 atlas weekly 预期自动收进，届时 stale 断言判红删本条收口。2026-12-09 人审登记（方案 A 批次，见头部记录）',
    date: '2026-12-09',
    expires: '2026-12-22',
    owner: 'atlas-owner',
  },
  {
    method: 'GET',
    path: '/system/spreadLink/configWebsites',
    reason:
      'P3c 约定契约（后端未落地）：REQ-1 域名列表（docs/P3c-BACKEND-REQUESTS.md §REQ-1，Linear CAP-32225 bdep-09）。React 侧 spreadLink.ts:169 useSpreadLinkConfigWebsites 按 REQ 文档 path 调用、enabled 关闭态门控。origin/test 无该映射（2026-12-09 只读复查）。端点落地随周更进快照后由 stale 断言驱动删条收口',
    date: '2026-12-09',
    expires: '2026-12-22',
    owner: 'p3c-backend',
  },
  {
    method: 'GET',
    path: '/system/spreadLink/levers',
    reason:
      'P3c 约定契约（后端未落地）：REQ-2 杠杆候选（docs/P3c-BACKEND-REQUESTS.md §REQ-2，Linear CAP-32225 bdep-09）。React 侧 spreadLink.ts:183 useSpreadLevers，enabled 关闭态门控。origin/test 无该映射（2026-12-09 只读复查；CalculateController 的 allLever 为视图端点非同一接口）。端点落地随周更进快照后由 stale 断言驱动删条收口',
    date: '2026-12-09',
    expires: '2026-12-22',
    owner: 'p3c-backend',
  },
  {
    method: 'GET',
    path: '/system/spreadLink/detail/{param}',
    reason:
      'P3c 约定契约（后端未落地）：REQ-3 链接编辑回显详情 JSON REST（docs/P3c-BACKEND-REQUESTS.md §REQ-3，Linear CAP-32225 bdep-09）。React 侧 spreadLink.ts:195 useSpreadLinkDetail；旧后端仅 edit/{id} 视图端点（String+ModelMap，atlas 按设计不收录），无 JSON REST。origin/test 复查无该映射（2026-12-09）。端点落地随周更进快照后由 stale 断言驱动删条收口',
    date: '2026-12-09',
    expires: '2026-12-22',
    owner: 'p3c-backend',
  },
  {
    method: 'GET',
    path: '/system/user/getInfo',
    reason:
      'P3c 约定契约（后端未落地）：REQ-4 当前用户权限点（docs/P3c-BACKEND-REQUESTS.md §REQ-4，Linear CAP-32223 bdep-06，RBAC 显隐数据源）。React 侧 permissions.ts:23 fetchAdminInfo（useHasPerm 数据源），REQ4_READY=false 期间门控不实际发起。origin/test SysLoginController 无 getInfo 映射（2026-12-09 只读复查）。端点落地随周更进快照后由 stale 断言驱动删条收口',
    date: '2026-12-09',
    expires: '2026-12-22',
    owner: 'p3c-backend',
  },
  {
    method: 'GET',
    path: '/system/mtAccountSetting/getOpenAccountLimit',
    reason:
      'P3c 约定契约（后端未落地）：REQ-5 开户限制当前值回显（docs/P3c-BACKEND-REQUESTS.md §REQ-5，Linear CAP-32226 bdep-10）。React 侧 spreadLink.ts:296 useSpreadOpenAccountLimit（mt_account_setting KV 非 sys_config，不能走 getConfig，见 spreadLink.ts 注释）；保存端点 setOpenAccount 已存在。origin/test 无该映射（2026-12-09 只读复查）。端点落地随周更进快照后由 stale 断言驱动删条收口',
    date: '2026-12-09',
    expires: '2026-12-22',
    owner: 'p3c-backend',
  },
  {
    method: 'POST',
    path: '/system/crmUserSpread/oneUserSpreadInfo/aggregate/{param}',
    reason:
      'P3c 约定契约（后端未落地）：REQ-6 推广 tab 权限聚合（docs/P3c-BACKEND-REQUESTS.md §REQ-6，Linear CAP-32227 bdep-11）。React 侧 crmUserSpread.ts:123 useUserSpreadAggregate，userId.length 门控。origin/test CrmUserSpreadController 无 aggregate 映射（2026-12-09 只读复查）。端点落地随周更进快照后由 stale 断言驱动删条收口',
    date: '2026-12-09',
    expires: '2026-12-22',
    owner: 'p3c-backend',
  },
  // 2026-11-15 收口：原 #3（GET /system/crmInfoVerify/viewDetailInfo/{param}/{param}）
  // ——atlas 提取器缺陷由 eceb037 修复，本轮 weekly+export 后双参 route 进快照，
  // 重生 admin-paths.json 使 C5 stale 断言按设计判红，再删条目收口；断言/调用点未动。
  // 2026-11-14 收口：原 #5 / BUG-P2-02（POST /system/crmUserVip/edit）已按 CRM 仓
  // 事实链确认是调用点 URL 写错，改为 /system/crmUserVip/editRule 后命中 947 条快照，
  // 条目由 orphan 断言判红后删除。详见 docs/P2-TASK-CARD.md §9.9 与
  // src/api/hooks/account/index.ts 中 useCrmUserVipEdit 的比对注释。
];
