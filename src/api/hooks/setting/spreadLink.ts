/**
 * 推广链接（平台/个人）· API hooks（P3c 批 2）
 *
 * URL 全部写成字面量全路径，供 `scripts/gen-api-contract.mjs` / `endpoints.test.ts`
 * 的调用点扫描识别（同 spreadPermPackage.ts 头注约定）。
 *
 * 端点对照 `SpreadLinkController.java`（prefix = /system/spreadLink，1069 行）：
 * - JSON 业务端点 1:1 落地（list/add/edit/remove/removePersonal/
 *   setShowPromoteLink/checkCodeUnique/checkSortUnique/getServerAccountTypes/
 *   getOwnerAuthorizedResources）；POST /getLinks（addAgent/editAgent 旧页 JS
 *   在用，SpreadLinkController.java:130）随批 4b 平台代理表单一并落地，本批不落；
 * - 5 个 Thymeleaf 视图端点不迁移（GET ""、GET /add、GET /edit/{id}、
 *   GET /removePersonal/{id}、GET /setOpenAccount——React 用
 *   客户端弹窗 + 本地 state 替代服务端渲染页，字段与行为由 Dialog 组件承接；
 *   GET/POST setDefault 全仓无触发入口，系死端点，不迁移）；
 * - 3 个 P3c REQ 读取端点（configWebsites / levers / detail/{id}）为后端待补
 *   （docs/P3c-BACKEND-REQUESTS.md REQ-1/2/3），hook 先落、调用点按 enabled 关闭，
 *   端点上线后置开即可（见各 hook 注释）。
 *
 * 交互口径（2026-11-18 使用者拍板）：功能语义 1:1 复刻，组件交互沿用 React 仓
 * 现有原语（combobox/dialog/table），不照搬 RuoYi select2/bootstrap-table DOM。
 *
 * ⚠️ 注释纪律：endpoints.test.ts 的 FN_RE 对整份源码文本扫描且不剥离注释，
 * 本文件注释不要写出「API 函数名 + 左括号」形态。
 */
import { apiFormPost, apiFormPostCustom, apiGet, apiGetCustom, apiPost } from '@/api/client';
import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  OwnerAuthorizedResources,
  ServerAccountTypesResult,
  SpreadLinkConfigItem,
  SpreadLinkDetail,
  SpreadLinkItem,
  SpreadLinkListParams,
  SpreadLinkListResult,
} from './spreadLinkTypes';

/** 1. 列表（旧页 `prefix + "/list"`，TableDataInfo） */
export function useSpreadLinkList(params: SpreadLinkListParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['spreadLinkList', params],
    queryFn: () =>
      apiFormPostCustom<SpreadLinkListResult>('/system/spreadLink/list', {
        pageNum: params.pageNum,
        pageSize: params.pageSize,
        belongType: params.belongType,
        linkName: params.linkName ?? '',
        channel: params.channel ?? '',
        linkType: params.linkType ?? '',
        userId: params.userId ?? '',
        params: {
          spreadCode: params.spreadCode ?? '',
          accounts: params.accounts ?? '',
          drirectFlag: params.drirectFlag ?? 'a',
        },
      }),
    enabled: options?.enabled ?? true,
  });
}

/**
 * 2. 新增（旧页 POST `prefix + "/add"`，后端 addSave(@RequestBody SpreadLink)）
 * JSON 请求体（非表单），形状在批 4 由旧模板 submitHandler 的 JSON 组装逻辑钉死后传入；
 * 本 hook 只做通道，values 形状 = SpreadLinkFormValues（spreadLinkFormTypes.ts，批 4 定义）。
 * ⚠️ 契约缺口：旧模板 JS 变量拼接调用 → atlas usage-driven 提取不到 caller，
 * test:contract C4 会如实报 MISS，收口路径同 spreadPermPackage.ts 文件头。
 */
export function useAddSpreadLink() {
  return useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      apiPost<null>('/system/spreadLink/add', values),
  });
}

/** 3. 编辑（旧页 POST `prefix + "/edit"`，后端 editSave(@RequestBody SpreadLink)），同 2 */
export function useEditSpreadLink() {
  return useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      apiPost<null>('/system/spreadLink/edit', values),
  });
}

/** 4. 删除平台链接（旧页 `$.operate.remove` → POST `prefix + "/remove"`） */
export function useRemoveSpreadLink() {
  return useMutation({
    mutationFn: (ids: string) => apiFormPost('/system/spreadLink/remove', { ids }),
  });
}

/** 5. 删除个人链接（含来源迁移，旧页 removePersonalLink 弹窗 → POST `prefix + "/removePersonal"`）
 *  replaceLinkId 为空 = 不迁移（链接失效、存量客户走默认配置） */
export function useRemovePersonalSpreadLink() {
  return useMutation({
    mutationFn: (params: { id: string; replaceLinkId?: string }) =>
      apiPost<null>('/system/spreadLink/removePersonal', {
        id: params.id,
        replaceLinkId: params.replaceLinkId ?? '',
      }),
  });
}

/** 7. 首页显示推广链接开关（旧页 `prefix + "/setShowPromoteLink"`） */
export function useSetShowPromoteLink() {
  return useMutation({
    mutationFn: (showPromoteLink: string) =>
      apiFormPost('/system/spreadLink/setShowPromoteLink', { showPromoteLink }),
  });
}

/** 8. 推广编码查重（旧页 remote；返回纯文本 "0"=唯一 / 其他=已存在） */
export function useCheckSpreadCodeUnique() {
  return useMutation({
    mutationFn: (params: { spreadCode: string; id?: string }) =>
      apiFormPostCustom<string | number>('/system/spreadLink/checkCodeUnique', {
        spreadCode: params.spreadCode,
        id: params.id ?? '',
      }),
  });
}

/**
 * 9. 排序查重（旧页 remote；同 8 约定）。checktype 必传：旧页 add 传 insert、edit 传
 * edit（addDirect.html:697 / editDirect.html:773）；缺省时后端按 update 分支处理，
 * 平台链接新增模式下会走错分支（SpreadLinkController#checkSortUnique）
 */
export function useCheckSpreadSortUnique() {
  return useMutation({
    mutationFn: (params: { sort: string; id?: string; checktype: 'insert' | 'edit' }) =>
      apiFormPostCustom<string | number>('/system/spreadLink/checkSortUnique', {
        sort: params.sort,
        id: params.id ?? '',
        checktype: params.checktype,
      }),
  });
}

/** 10. 服务器 → 账号类型联动（与权限包页同款端点形态） */
export function useSpreadServerAccountTypes(serverIds: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['spreadLinkServerAccountTypes', serverIds],
    queryFn: () =>
      apiGetCustom<ServerAccountTypesResult>(
        `/system/spreadLink/getServerAccountTypes?serverIds=${encodeURIComponent(serverIds)}`,
      ),
    enabled: (options?.enabled ?? true) && serverIds.length > 0,
  });
}

/** 11. 归属人授权资源（旧页 addPersonalLink/editPersonalLink 的 C-M5-01 灰显数据源） */
export function useOwnerAuthorizedResources(ownerId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['spreadLinkOwnerAuthorizedResources', ownerId],
    queryFn: () =>
      apiGetCustom<OwnerAuthorizedResources>(
        `/system/spreadLink/getOwnerAuthorizedResources?ownerId=${encodeURIComponent(ownerId)}`,
      ),
    enabled: (options?.enabled ?? true) && ownerId.length > 0,
  });
}

/**
 * 12. 域名列表（P3c REQ-1，后端待补）
 * TODO(P3c-REQ-1)：端点落地后把 enabled 关闭态移除即可接线。
 */
export function useSpreadConfigWebsites(linkType: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['spreadLinkConfigWebsites', linkType],
    queryFn: () =>
      apiGet<SpreadLinkConfigItem[]>(
        `/system/spreadLink/configWebsites?linkType=${encodeURIComponent(linkType)}`,
      ),
    enabled: (options?.enabled ?? true) && !!options?.enabled,
  });
}

/**
 * 13. 杠杆候选（P3c REQ-2，后端待补）
 * TODO(P3c-REQ-2)：端点落地后把 enabled 关闭态移除即可接线。
 */
export function useSpreadLevers(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['spreadLinkLevers'],
    queryFn: () => apiGet<string[]>('/system/spreadLink/levers'),
    enabled: (options?.enabled ?? true) && !!options?.enabled,
  });
}

/**
 * 14. 编辑回显详情（P3c REQ-3，后端待补）
 * TODO(P3c-REQ-3)：端点落地后把 enabled 关闭态移除即可接线。
 */
export function useSpreadLinkDetail(id: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['spreadLinkDetail', id],
    queryFn: () => apiGet<SpreadLinkDetail>(`/system/spreadLink/detail/${id}`),
    enabled: (options?.enabled ?? true) && !!options?.enabled && id.length > 0,
  });
}

/**
 * 15. 用户远程搜索（个人链接归属人 / 指定用户，语义对齐旧页 initUserSelect：
 * POST /system/crmUser/listBase + params.fiveCons，不限定账户类型）
 */
export function useSpreadUserSearch(keyword: string) {
  return useQuery({
    queryKey: ['spreadLinkUserSearch', keyword],
    queryFn: () =>
      apiFormPostCustom<{ rows: SpreadLinkUserOption[]; total: number }>(
        '/system/crmUser/listBase',
        {
          origin: 0,
          pageNum: 1,
          pageSize: 10,
          params: { fiveCons: keyword },
        },
      ),
    enabled: keyword.trim().length > 0,
  });
}

/** 用户搜索候选（归属人下拉），展示 "name (showId)" 对齐旧页 ownerText 形态 */
export interface SpreadLinkUserOption {
  id: string;
  name: string;
  lastName?: string;
  showId: string;
  accountType?: number;
  email?: string;
}

/**
 * 15b. 链接归属人（代理）搜索——语义对齐旧页 initAgentSubSelect：
 * 同 /system/crmUser/listBase 但限定 targetAccountType=2,3,4（代理/业务/销售）。
 */
export function useSpreadOwnerSearch(keyword: string) {
  return useQuery({
    queryKey: ['spreadLinkOwnerSearch', keyword],
    queryFn: () =>
      apiFormPostCustom<{ rows: SpreadLinkUserOption[]; total: number }>(
        '/system/crmUser/listBase',
        {
          origin: 0,
          pageNum: 1,
          pageSize: 10,
          params: { fiveCons: keyword, targetAccountType: '2,3,4' },
        },
      ),
    enabled: keyword.trim().length > 0,
  });
}

/** 15c. 个人链接表单的服务器候选（旧页 add 渲染预载 MtService{status:1, serviceProperty:1}） */
export function useSpreadServerOptions(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['spreadLinkServerOptions'],
    queryFn: () =>
      apiFormPostCustom<{ id: string; aliasName: string; serviceType: number }[]>(
        '/system/mtService/servers',
        { serverProperty: 1, status: 1 },
      ),
    enabled: options?.enabled ?? true,
  });
}

/** 16. 首页显示推广链接当前值（sys_config，旧页 GET 渲染时注入） */
export function useShowPromoteLinkConfig(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['spreadShowPromoteLinkConfig'],
    queryFn: () =>
      apiGetCustom<string>('/system/config/getConfig?key=sys.promote.link.show.homepage'),
    enabled: options?.enabled ?? true,
  });
}

/** 17. 偏好设置当前值（启用个人链接开关，sys_config，CAP-31856） */
export function usePersonalLinkEnabledConfig(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['spreadPersonalLinkEnabledConfig'],
    queryFn: () =>
      apiGetCustom<string>(
        '/system/config/getConfig?key=crm.spreadPermPackage.personalLink.enabled',
      ),
    enabled: options?.enabled ?? true,
  });
}

/**
 * 18. 开户限制当前值（P3c REQ-5，后端待补：mt_account_setting KV 非 sys_config，
 * 不能走 getConfig；保存端点 mtAccountSetting/setOpenAccount 现成）
 * TODO(P3c-REQ-5)：端点落地后把 enabled 关闭态移除即可接线。
 */
export function useSpreadOpenAccountLimit(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['spreadOpenAccountLimit'],
    queryFn: () =>
      apiGet<{ spreadLinkAccountOpen: string; spreadLinkRestrictedType: string }>(
        '/system/mtAccountSetting/getOpenAccountLimit',
      ),
    enabled: (options?.enabled ?? true) && !!options?.enabled,
  });
}

/** 列表行 → 编辑弹窗兜底回显（REQ-3 detail 端点落地前的主体字段回显源） */
export function spreadLinkRowToEdit(row: SpreadLinkItem): SpreadLinkItem {
  return { ...row };
}
