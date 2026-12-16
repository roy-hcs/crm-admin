/**
 * 快捷支付设置 · API hooks
 *
 * 后端事实来源：`CrmQuickPaymentSettingController`（`/system/quickPaySet`），
 * 对应旧页 `templates/system/crmQuickPaymentSetting/*.html`。
 * 全部为真实后端接口，无 Mock、无待补接口：
 *   - POST /system/quickPaySet/list          列表（分页，表单参数）
 *   - POST /system/quickPaySet/add           新增保存（表单参数绑定实体，后端生成 platformId）
 *   - POST /system/quickPaySet/edit          修改保存（表单参数绑定实体）
 *   - POST /system/quickPaySet/remove        删除（ids 逗号串）
 *   - PUT  /system/quickPaySet/change-status 启停（status=1/0, id）
 *
 * 唯一性预校验：后端仓库另有 `GET /system/quickPaySet/check-name` / `check-key`
 * （返回 `data=true` 表示重复），但这两条 GET 未登记在 `src/test/contract/admin-paths.json`
 * 契约快照中，按契约门禁前端不调用未登记端点；改为复用已登记的 list 接口实现等价校验：
 * 分别按 platformName（后端 LIKE 模糊，前端再做精确比对）/ platformKey（后端精确等值）查询后排除自身。
 */
import { apiFormPost, apiFormPostCustom, apiPut } from '@/api/client';
import type { FormParams } from '@/api/client';
import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  QuickPayDuplicateCheckParams,
  QuickPayDuplicateCheckResult,
  QuickPayListParams,
  QuickPayListRes,
  QuickPaySaveParams,
  QuickPayStatusParams,
} from './types';

export const quickPaySettingQueryKeys = {
  all: ['quickPaySettingList'] as const,
  list: (params: QuickPayListParams) => ['quickPaySettingList', params] as const,
};

/** 查询快捷支付设置列表 */
export function useQuickPaySettingList(
  params: QuickPayListParams,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: quickPaySettingQueryKeys.list(params),
    queryFn: () =>
      apiFormPostCustom<QuickPayListRes>('/system/quickPaySet/list', {
        pageNum: params.pageNum,
        pageSize: params.pageSize,
        orderByColumn: params.orderByColumn ?? '',
        isAsc: params.isAsc ?? '',
        platformName: params.platformName,
        platformKey: params.platformKey,
      }),
    enabled: options?.enabled ?? true,
  });
}

/** 新增快捷支付设置（旧页 `prefix + "/add"`） */
export function useAddQuickPaySetting() {
  return useMutation({
    mutationFn: (params: QuickPaySaveParams) =>
      apiFormPost('/system/quickPaySet/add', params as unknown as FormParams),
  });
}

/** 修改快捷支付设置（旧页 `prefix + "/edit"`） */
export function useEditQuickPaySetting() {
  return useMutation({
    mutationFn: (params: QuickPaySaveParams) =>
      apiFormPost('/system/quickPaySet/edit', params as unknown as FormParams),
  });
}

/** 删除快捷支付设置（旧页 `prefix + "/remove"`，ids 为逗号串） */
export function useRemoveQuickPaySetting() {
  return useMutation({
    mutationFn: (params: { ids: string }) =>
      apiFormPost('/system/quickPaySet/remove', { ids: params.ids }),
  });
}

/** 启用 / 停用快捷支付设置（旧页 `$.operate.put(prefix + "/change-status?status=..&id=..")`） */
export function useChangeQuickPaySettingStatus() {
  return useMutation({
    mutationFn: (params: QuickPayStatusParams) =>
      apiPut(`/system/quickPaySet/change-status?status=${params.status}&id=${params.id}`),
  });
}

/**
 * 平台名称 / 平台key 唯一性预校验。
 * 复用已登记的 list 接口（见文件头注），一次提交并行查两次后返回是否重复。
 */
export function useCheckQuickPayDuplicate() {
  return useMutation({
    mutationFn: async (
      params: QuickPayDuplicateCheckParams,
    ): Promise<QuickPayDuplicateCheckResult> => {
      const baseQuery = { pageNum: 1, pageSize: 1000, orderByColumn: '', isAsc: '' };
      const [nameRes, keyRes] = await Promise.all([
        apiFormPostCustom<QuickPayListRes>('/system/quickPaySet/list', {
          ...baseQuery,
          platformName: params.platformName,
        }),
        apiFormPostCustom<QuickPayListRes>('/system/quickPaySet/list', {
          ...baseQuery,
          platformKey: params.platformKey,
        }),
      ]);
      return {
        nameDuplicate: (nameRes.rows || []).some(
          row => row.platformName === params.platformName && row.id !== params.excludeId,
        ),
        keyDuplicate: (keyRes.rows || []).some(
          row => row.platformKey === params.platformKey && row.id !== params.excludeId,
        ),
      };
    },
  });
}
