/**
 * CRM 客户详情「推广」tab · API hooks（P3c 批 2）
 *
 * 端点对照 `CrmUserSpreadController.java`（prefix = /system/crmUserSpread）：
 * - GET /oneUserSpreadInfo/{userId}：推广 tab 整页视图端点，不迁移（React 用
 *   AgentTabsPage 的 tab + CrmUserSpreadPage 组件承接）；
 * - 其余 6 个业务端点 1:1 落地（bound/search 走 GET——后端 @GetMapping，apiGet；
 *   bind/unbind/list/preference 为 POST 表单，apiFormPost/apiFormPostCustom）。
 * 统计口径：链接行的点击/注册/开户/入金计数随 oneUserSpreadInfo/list 返回
 * （实时计算，无独立统计端点）。
 *
 * ⚠️ 注释纪律：同 spreadLink.ts 文件头。
 */
import { apiFormPost, apiFormPostCustom, apiGet } from '@/api/client';
import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  BoundPermPackageItem,
  CrmSpreadPermPackageLite,
  SpreadAggregateDetail,
  UserSpreadLinkRow,
} from './spreadLinkTypes';

/**
 * 1. 已绑权限包（旧页 manage_spread.html:898 type:"get"；后端 CrmUserSpreadController
 * @GetMapping "/permPackage/bound/{userId}"，AjaxResult<List<Map>>）——必须 GET，POST 会 405
 */
export function useBoundPermPackages(userId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['crmUserSpreadBoundPermPackages', userId],
    queryFn: () =>
      apiGet<BoundPermPackageItem[]>(`/system/crmUserSpread/permPackage/bound/${userId}`),
    enabled: (options?.enabled ?? true) && userId.length > 0,
  });
}

/**
 * 2. 权限包搜索（管理弹窗添加用，仅启用状态；旧页 manage_spread.html:963 type:"get"，
 * 后端 @GetMapping "/permPackage/search" + @RequestParam keyword）——必须 GET
 */
export function useSearchPermPackages(keyword: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['crmUserSpreadPermPackageSearch', keyword],
    queryFn: () =>
      apiGet<CrmSpreadPermPackageLite[]>(
        `/system/crmUserSpread/permPackage/search?keyword=${encodeURIComponent(keyword)}`,
      ),
    enabled: (options?.enabled ?? true) && keyword.length > 0,
  });
}

/** 3. 绑定权限包（= 分配给代理，纯追加；`prefix + "/permPackage/bind"`） */
export function useBindPermPackage() {
  return useMutation({
    mutationFn: (params: { userId: string; permPackageId: string }) =>
      apiFormPost('/system/crmUserSpread/permPackage/bind', params),
  });
}

/** 4. 解绑（仅移除该包下"指定用户"记录；`prefix + "/permPackage/unbind"`） */
export function useUnbindPermPackage() {
  return useMutation({
    mutationFn: (params: { userId: string; permPackageId: string }) =>
      apiFormPost('/system/crmUserSpread/permPackage/unbind', params),
  });
}

/** 5. 该用户推广链接列表（平台/个人双 tab 共用，内存分页；`prefix + "/oneUserSpreadInfo/list/{userId}"`） */
export function useUserSpreadLinkList(
  params: {
    userId: string;
    belongType: string;
    linkType?: string;
    keyword?: string;
    pageNum: number;
    pageSize: number;
  },
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ['crmUserSpreadLinkList', params],
    queryFn: () =>
      apiFormPostCustom<{ rows: UserSpreadLinkRow[]; total: number }>(
        `/system/crmUserSpread/oneUserSpreadInfo/list/${params.userId}`,
        {
          belongType: params.belongType,
          linkType: params.linkType ?? '',
          keyword: params.keyword ?? '',
          pageNum: params.pageNum,
          pageSize: params.pageSize,
        },
      ),
    enabled: (options?.enabled ?? true) && params.userId.length > 0,
  });
}

/** 6. 偏好设置保存（启用个人链接开关，@RequestParam 表单提交；`prefix + "/preference"`） */
export function useSaveSpreadPreference() {
  return useMutation({
    mutationFn: (personalLinkEnabled: string) =>
      apiFormPost('/system/crmUserSpread/preference', { personalLinkEnabled }),
  });
}

/** 7. 开户限制保存（旧页 setOpenAccount 弹窗 → mtAccountSetting，非本 controller） */
export function useSaveSpreadOpenAccountLimit() {
  return useMutation({
    mutationFn: (params: { spreadLinkAccountOpen: boolean; spreadLinkRestrictedType: string }) =>
      apiFormPost('/system/mtAccountSetting/setOpenAccount', {
        spreadLinkAccountOpen: params.spreadLinkAccountOpen,
        spreadLinkRestrictedType: params.spreadLinkRestrictedType,
      }),
  });
}

/**
 * 8. 推广 tab 权限聚合（P3c REQ-6，后端待补：现有聚合只在 GET 页面渲染 Model 里）
 * TODO(P3c-REQ-6)：端点落地后把 enabled 关闭态移除即可接线。
 */
export function useUserSpreadAggregate(userId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['crmUserSpreadAggregate', userId],
    queryFn: () =>
      apiFormPost<SpreadAggregateDetail>(
        `/system/crmUserSpread/oneUserSpreadInfo/aggregate/${userId}`,
        {},
      ),
    enabled: (options?.enabled ?? true) && !!options?.enabled && userId.length > 0,
  });
}
