/**
 * 国家管理 · API hooks
 *
 * 端点对照 `CrmCountryController.java`（prefix = /system/country）的 5 个业务端点，
 * 全部为真实后端接口且已在 atlas 快照登记，无需 Mock、无需后端补接口：
 *   - POST /system/country/list          国家列表（分页 + countryName 模糊）
 *   - POST /system/country/edit          修改保存（id / status:Boolean / sort）
 *   - POST /system/country/changeStatus  启停单个（id / status:Boolean）
 *   - POST /system/country/batchSetting  批量设置（ids 逗号串；全量覆盖：勾选启用，其余停用）
 *   - GET  /system/country/chooseCountries 按洲分组的选中数据（country=已选 id 串）
 *
 * 不迁移的视图端点（返回 Thymeleaf HTML，SPA 用弹窗替代）：
 *   GET /system/country、GET /system/country/edit/{id}、GET /system/country/batchDialog、
 *   POST /system/country/chooseCountryDialog；导出 POST /system/country/export 旧菜单未提供入口。
 *
 * URL 写成字面量全路径，供契约扫描识别。
 * ⚠️ 注释里不要写「API 函数名 + 左括号」形态，否则会被 FN_RE 当作调用点计数。
 */
import { apiFormPost, apiFormPostCustom, apiGet } from '@/api/client';
import type { ApiResponse, FormParams } from '@/api/client';
import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  CountryChangeStatusParams,
  CountryChooseData,
  CountryEditParams,
  CountryFormValues,
  CountryListParams,
  CountryListResult,
} from './types';

/** 表单值 → 后端 edit 入参：status 由 '1'/'0' 归一为 Boolean，sort 转数字 */
export function toCountryEditParams(values: CountryFormValues): CountryEditParams {
  return {
    id: values.id,
    status: values.status === '1',
    sort: Number(values.sort),
  };
}

/** 1. 国家列表（旧页 `prefix + "/list"`）
 *  staleTime=0：国家启用状态会被本页的编辑/启停/批量设置频繁改动，
 *  必须让每次激活（尤其批量弹窗的全量 query 关闭后重开）都重新请求，
 *  否则会命中全局 60s 的 fresh 缓存，导致「改完状态、再打开批量设置勾选态没变，刷新才对」。
 */
export function useCountryList(params: CountryListParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['countryList', params],
    queryFn: () =>
      apiFormPostCustom<CountryListResult>('/system/country/list', {
        pageNum: params.pageNum,
        pageSize: params.pageSize,
        countryName: params.countryName ?? '',
      }),
    enabled: options?.enabled ?? true,
    staleTime: 0,
  });
}

/** 2. 修改保存国家（旧页 `prefix + "/edit"`，后端 editSave） */
export function useEditCountry() {
  return useMutation({
    mutationFn: (values: CountryFormValues) =>
      apiFormPost('/system/country/edit', toCountryEditParams(values) as unknown as FormParams),
  });
}

/** 3. 启停单个（旧页 `prefix + "/changeStatus"`，status 为 Boolean true/false） */
export function useChangeCountryStatus() {
  return useMutation({
    mutationFn: (params: CountryChangeStatusParams) =>
      apiFormPost('/system/country/changeStatus', {
        id: params.id,
        status: params.status,
      }),
  });
}

/**
 * 4. 批量设置（旧页 `prefix + "/batchSetting"`）。
 * ids 是勾选国家的 id 逗号串；后端 batchUpdateStatus 把 ids 内置 1、其余全部置 0
 * （全量覆盖语义），因此前端必须传「当前全部勾选」而非仅增量。
 */
export function useCountryBatchSetting() {
  return useMutation({
    mutationFn: (ids: string) => apiFormPost('/system/country/batchSetting', { ids }),
  });
}

/**
 * 5. 按洲分组的选择数据（旧页 chooseCountryDialog 的数据端点）。
 * 后端 getCountries 会把每个国家的 status 改写为「id 是否在 country 串中」，
 * 供选择弹窗回显勾选态；country 为空串时全部未选中。
 */
export function useChooseCountries(selectedIds: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['countryChoose', selectedIds],
    queryFn: () =>
      apiGet<CountryChooseData>(
        `/system/country/chooseCountries?country=${encodeURIComponent(selectedIds)}`,
      ),
    enabled: options?.enabled ?? true,
  });
}

/** 兼容AjaxResult包装的取值（apiGet 返回 ApiResponse<T>） */
export type CountryChooseResponse = ApiResponse<CountryChooseData>;
