/**
 * 黑名单管理 · API hooks
 *
 * 端点对照 `SysBlacklistController`（prefix = /system/blacklist）与旧页
 * `templates/system/blacklist/*.html`，均为真实后端接口（已在 atlas 契约快照登记）：
 *   - POST /system/blacklist/list                  列表（表单参数，分页）
 *   - POST /system/blacklist/add                   新增（表单参数，content 支持多值）
 *   - POST /system/blacklist/edit                  编辑（表单参数）
 *   - POST /system/blacklist/remove                删除（表单参数 ids）
 *   - POST /system/blacklist/enableUniversal       通用黑名单开关（表单参数 enableUniversal）
 *   - POST /system/blacklist/importExcel           Excel 批量导入（multipart）
 *   - POST /system/blacklist/clearImportResult     清理 Session 导入结果（JSON body）
 *   - GET  /system/config/getConfig                读取通用黑名单开关配置（纯文本）
 *   - GET  /system/currency/getCurrencyNetworks    按币种查询网络候选
 *
 * 失败明细下载 `GET /system/blacklist/downloadImportResult` 返回文件流，沿用旧页
 * 浏览器直链下载方式（见 getBlacklistImportErrorDownloadUrl），不走接口函数。
 * 视图端点 GET /system/blacklist、/add、/edit/{id}、/batchImport 返回 Thymeleaf HTML，
 * SPA 用弹窗替代，不迁移。
 */
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  API_BASE_URL,
  apiFormPost,
  apiFormPostCustom,
  apiGetCustom,
  apiGetText,
  apiPost,
  apiPostFormData,
  type ApiResponse,
} from '@/api/client';
import type {
  BlacklistAddParams,
  BlacklistEditParams,
  BlacklistImportResult,
  BlacklistListParams,
  BlacklistListResult,
  CurrencyNetworksResult,
} from './types';

/** 通用黑名单开关配置键（sys_config：1-开启，0-关闭） */
export const BLACKLIST_UNIVERSAL_CONFIG_KEY = 'blacklist.general.enabled';

export const blacklistQueryKeys = {
  all: ['blacklist'] as const,
  list: (params: BlacklistListParams) => ['blacklist', 'list', params] as const,
  universalEnabled: ['blacklist', 'universalEnabled'] as const,
  currencyNetworks: (currency: string) => ['blacklist', 'currencyNetworks', currency] as const,
};

/** 查询黑名单列表（POST 表单，分页） */
export function useBlacklistList(params: BlacklistListParams) {
  return useQuery({
    queryKey: blacklistQueryKeys.list(params),
    queryFn: () =>
      apiFormPostCustom<BlacklistListResult>('/system/blacklist/list', {
        pageNum: params.pageNum,
        pageSize: params.pageSize,
        keyword: params.keyword || undefined,
        btype: params.btype || undefined,
        source: params.source || undefined,
      }),
  });
}

/** 新增黑名单（content 支持换行/逗号/分号多值批量录入） */
export function useAddBlacklist() {
  return useMutation({
    mutationFn: (params: BlacklistAddParams) =>
      apiFormPost<string>('/system/blacklist/add', {
        btype: params.btype,
        matchMethod: params.matchMethod,
        content: params.content,
        reason: params.reason || undefined,
        currency: params.currency || undefined,
        network: params.network || undefined,
      }),
  });
}

/** 编辑黑名单 */
export function useEditBlacklist() {
  return useMutation({
    mutationFn: (params: BlacklistEditParams) =>
      apiFormPost<number>('/system/blacklist/edit', {
        id: params.id,
        btype: params.btype,
        matchMethod: params.matchMethod,
        bvalue: params.bvalue,
        standardValue: params.standardValue || undefined,
        reason: params.reason ?? '',
        currency: params.currency || undefined,
        network: params.network || undefined,
      }),
  });
}

/** 删除黑名单（ids 逗号串） */
export function useRemoveBlacklist() {
  return useMutation({
    mutationFn: (params: { ids: string }) =>
      apiFormPost<number>('/system/blacklist/remove', { ids: params.ids }),
  });
}

/** 读取通用黑名单开关（sys_config blacklist.general.enabled，纯文本 '1' / '0'） */
export function useUniversalBlacklistEnabled() {
  return useQuery({
    queryKey: blacklistQueryKeys.universalEnabled,
    queryFn: () =>
      apiGetText<string>(`/system/config/getConfig?key=${BLACKLIST_UNIVERSAL_CONFIG_KEY}`).then(
        value => String(value ?? '').trim() === '1',
      ),
  });
}

/** 保存通用黑名单开关 */
export function useSetUniversalBlacklist() {
  return useMutation({
    mutationFn: (params: { enableUniversal: boolean }) =>
      apiFormPost<string>('/system/blacklist/enableUniversal', {
        enableUniversal: params.enableUniversal,
      }),
  });
}

/** 批量导入黑名单（Excel 文件） */
export function useImportBlacklist() {
  return useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return apiPostFormData<ApiResponse<BlacklistImportResult>>(
        '/system/blacklist/importExcel',
        formData,
      );
    },
  });
}

/** 清理 Session 中的导入结果（JSON body：{ errorDataId }） */
export function useClearImportResult() {
  return useMutation({
    mutationFn: (params: { errorDataId: string }) =>
      apiPost('/system/blacklist/clearImportResult', { errorDataId: params.errorDataId }),
  });
}

/** 按币种查询网络候选（type=1 表示加密币种） */
export function useCurrencyNetworks(currency: string) {
  return useQuery({
    queryKey: blacklistQueryKeys.currencyNetworks(currency),
    queryFn: () =>
      apiGetCustom<CurrencyNetworksResult>(
        `/system/currency/getCurrencyNetworks?type=1&currency=${encodeURIComponent(currency)}`,
      ),
    enabled: Boolean(currency),
  });
}

/** 导入失败明细下载地址（浏览器直链，携带会话 Cookie） */
export function getBlacklistImportErrorDownloadUrl(fileId: string) {
  return `${API_BASE_URL}/system/blacklist/downloadImportResult?fileId=${encodeURIComponent(fileId)}`;
}
