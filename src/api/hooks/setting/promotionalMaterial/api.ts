/**
 * 推广素材管理 · API hooks
 *
 * 后端事实来源：`CrmPromotionalMaterialsController`（`/system/marketing/material`），
 * 对应旧页 `templates/system/crmPromotionalMaterials/*.html`。
 * 已对接的真实端点（均已在 `src/test/contract/admin-paths.json` 登记）：
 *   - POST /system/marketing/material/list               列表（表单参数，分页）
 *   - POST /system/marketing/material/add                新增/编辑保存（@RequestBody JSON）
 *   - POST /system/marketing/material/remove             删除（表单参数 ids）
 *   - POST /system/marketing/material/batchUpdateStatus  批量上架/下架（表单参数 ids,status）
 *   - POST /system/marketing/material/toggleStatus       单条上架/下架（表单参数 id,status）
 *
 * 缺口说明（详见 `.workbuddy-ai/docs/推广素材-待后端确认接口清单.md`）：
 * - 编辑回显：后端无 JSON 详情接口（`GET /add?id=` 返回 Thymeleaf 视图），前端复用列表行
 *   `imgList` + `sizeList` 重建图片行，`type` 按预设宽高推断（自定义尺寸等预设时可能误判，
 *   需后端补详情接口或确认）。
 */
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiFormPost, apiFormPostCustom, apiPost } from '@/api/client';
import type {
  MaterialBatchStatusParams,
  MaterialListParams,
  MaterialListRes,
  MaterialSaveParams,
  MaterialToggleStatusParams,
} from './types';

export const promotionalMaterialQueryKeys = {
  all: ['promotionalMaterial'] as const,
  list: (params: MaterialListParams) => ['promotionalMaterial', 'list', params] as const,
};

/** 查询推广素材列表（POST 表单，分页） */
export function usePromotionalMaterialList(
  params: MaterialListParams,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: promotionalMaterialQueryKeys.list(params),
    queryFn: () =>
      apiFormPostCustom<MaterialListRes>('/system/marketing/material/list', {
        pageNum: params.pageNum,
        pageSize: params.pageSize,
        orderByColumn: params.orderByColumn ?? '',
        isAsc: params.isAsc ?? '',
        name: params.name || undefined,
        category: params.category || undefined,
        status: params.status || undefined,
        type: params.type || undefined,
      }),
    enabled: options?.enabled ?? true,
  });
}

/** 新增推广素材（旧页 POST /add，@RequestBody JSON） */
export function useAddPromotionalMaterial() {
  return useMutation({
    mutationFn: (params: MaterialSaveParams) => apiPost('/system/marketing/material/add', params),
  });
}

/** 编辑推广素材（复用 POST /add，带 id） */
export function useEditPromotionalMaterial() {
  return useMutation({
    mutationFn: (params: MaterialSaveParams) => apiPost('/system/marketing/material/add', params),
  });
}

/** 删除推广素材（旧页 `$.operate.remove`，表单参数 ids 为单个 id） */
export function useRemovePromotionalMaterial() {
  return useMutation({
    mutationFn: (params: { ids: string }) =>
      apiFormPost('/system/marketing/material/remove', { ids: params.ids }),
  });
}

/** 批量上架/下架（表单参数 ids 逗号串 + status） */
export function useBatchUpdateMaterialStatus() {
  return useMutation({
    mutationFn: (params: MaterialBatchStatusParams) =>
      apiFormPost('/system/marketing/material/batchUpdateStatus', {
        ids: params.ids,
        status: params.status,
      }),
  });
}

/** 单条上架/下架（表单参数 id + status） */
export function useToggleMaterialStatus() {
  return useMutation({
    mutationFn: (params: MaterialToggleStatusParams) =>
      apiFormPost('/system/marketing/material/toggleStatus', {
        id: params.id,
        status: params.status,
      }),
  });
}
