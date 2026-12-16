/**
 * 第三方支付设置（入金通道 / 出金通道）· API 层
 *
 * 后端事实来源：`CrmThirdPaymentSettingController`（`/system/thirdPaymentSetting`），
 * 旧页 `templates/system/crmThirdPaymentSetting/*.html`。
 *
 * 真实对接端点：
 *   - POST /system/thirdPaymentSetting/list             列表（分页，表单参数，channelType 区分入金/出金）
 *   - GET  /system/thirdPaymentSetting/detail/{id}      编辑回显详情（JSON 聚合主表/多语言/角色/适用用户/通道配置掩码）
 *   - POST /system/thirdPaymentSetting/add              新增保存（JSON body，`@RequestBody`）
 *   - POST /system/thirdPaymentSetting/edit             修改保存（JSON body，`@RequestBody`）
 *   - PUT  /system/thirdPaymentSetting/change-status    启停（status=1/0, id）
 *   - PUT  /system/thirdPaymentSetting/reset-key        重置 Key（id）
 *   - POST /system/thirdPaymentSetting/remove           删除（表单 ids 逗号串）
 *   - GET  /system/thirdPaymentSetting/check-name       名称查重（channelType/channelName/id，data=true 重复）
 *   - GET  /system/thirdPaymentSetting/check-in-remark  入金备注查重（inRemark/id，data=true 重复）
 *   - GET  /system/thirdPaymentSetting/channels         出金通道配置下拉（下划线字段由后端 fastjson2 序列化）
 */
import { apiFormPost, apiFormPostCustom, apiGet, apiPost, apiPut } from '@/api/client';
import type { CurrencyListResponse } from '@/api/hooks/system/types';
import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  ChannelConfigOption,
  ChannelType,
  ThirdPartyPaymentDetail,
  ThirdPartyPaymentDuplicateCheckParams,
  ThirdPartyPaymentInRemarkCheckParams,
  ThirdPartyPaymentListParams,
  ThirdPartyPaymentListRes,
  ThirdPartyPaymentRemoveParams,
  ThirdPartyPaymentResetKeyParams,
  ThirdPartyPaymentSaveParams,
  ThirdPartyPaymentStatusParams,
} from './types';

export const thirdPartyPaymentQueryKeys = {
  all: ['thirdPartyPayment'] as const,
  list: (params: ThirdPartyPaymentListParams) => ['thirdPartyPayment', 'list', params] as const,
  detail: (id: number | undefined) => ['thirdPartyPayment', 'detail', id] as const,
  channels: ['thirdPartyPayment', 'channels'] as const,
};

/** 查询入金 / 出金通道列表 */
export function useThirdPartyPaymentList(
  params: ThirdPartyPaymentListParams,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: thirdPartyPaymentQueryKeys.list(params),
    queryFn: () =>
      apiFormPostCustom<ThirdPartyPaymentListRes>('/system/thirdPaymentSetting/list', {
        pageNum: params.pageNum,
        pageSize: params.pageSize,
        orderByColumn: params.orderByColumn ?? '',
        isAsc: params.isAsc ?? '',
        channelType: params.channelType,
      }),
    enabled: options?.enabled ?? true,
  });
}

/** 查询编辑回显详情（仅编辑弹窗打开时请求） */
export function useThirdPartyPaymentDetail(
  id: number | undefined,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: thirdPartyPaymentQueryKeys.detail(id),
    queryFn: async () => {
      const res = await apiGet<ThirdPartyPaymentDetail>(`/system/thirdPaymentSetting/detail/${id}`);
      if (res.code !== 0 || !res.data) {
        throw new Error(res.msg || 'Failed to load third party payment detail');
      }
      return res.data;
    },
    enabled: (options?.enabled ?? true) && Boolean(id),
  });
}

/** 新增通道（JSON body，旧页 `$.ajax contentType: application/json`） */
export function useAddThirdPartyPayment() {
  return useMutation({
    mutationFn: (params: ThirdPartyPaymentSaveParams) =>
      apiPost('/system/thirdPaymentSetting/add', params as unknown as Record<string, unknown>),
  });
}

/** 修改通道（JSON body） */
export function useEditThirdPartyPayment() {
  return useMutation({
    mutationFn: (params: ThirdPartyPaymentSaveParams) =>
      apiPost('/system/thirdPaymentSetting/edit', params as unknown as Record<string, unknown>),
  });
}

/** 启用 / 停用通道 */
export function useChangeThirdPartyPaymentStatus() {
  return useMutation({
    mutationFn: (params: ThirdPartyPaymentStatusParams) =>
      apiPut(`/system/thirdPaymentSetting/change-status?status=${params.status}&id=${params.id}`),
  });
}

/** 重置 Key */
export function useResetThirdPartyPaymentKey() {
  return useMutation({
    mutationFn: (params: ThirdPartyPaymentResetKeyParams) =>
      apiPut(`/system/thirdPaymentSetting/reset-key?id=${params.id}`),
  });
}

/** 删除通道（表单 `ids` 逗号串） */
export function useRemoveThirdPartyPayment() {
  return useMutation({
    mutationFn: (params: ThirdPartyPaymentRemoveParams) =>
      apiFormPost('/system/thirdPaymentSetting/remove', { ids: params.ids }),
  });
}

/** 通道名称唯一性校验（后端 `data=true` 表示已存在重复） */
export function useCheckThirdPartyChannelName() {
  return useMutation({
    mutationFn: async (params: ThirdPartyPaymentDuplicateCheckParams) => {
      const query = new URLSearchParams({
        channelType: String(params.channelType),
        channelName: params.channelName,
      });
      if (params.excludeId != null) query.set('id', String(params.excludeId));
      const res = await apiGet<boolean>(
        `/system/thirdPaymentSetting/check-name?${query.toString()}`,
      );
      return Boolean(res.data);
    },
  });
}

/**
 * 入金自定义注释唯一性校验（后端 `data=true` 表示已存在重复）。
 * 空值或 `-1`（需要审核时后端写入的占位值）不判重，与后端 check-in-remark 口径一致。
 */
export function useCheckThirdPartyInRemark() {
  return useMutation({
    mutationFn: async (params: ThirdPartyPaymentInRemarkCheckParams) => {
      const value = params.inRemark.trim();
      if (!value || value === '-1') return false;
      const query = new URLSearchParams({ inRemark: value });
      if (params.excludeId != null) query.set('id', String(params.excludeId));
      const res = await apiGet<boolean>(
        `/system/thirdPaymentSetting/check-in-remark?${query.toString()}`,
      );
      return Boolean(res.data);
    },
  });
}

/** 出金通道配置下拉（含动态参数与可选货币，仅弹窗打开时请求） */
export function useWithdrawChannelOptions(enabled = true) {
  return useQuery({
    queryKey: thirdPartyPaymentQueryKeys.channels,
    queryFn: async () => {
      const res = await apiGet<ChannelConfigOption[]>('/system/thirdPaymentSetting/channels');
      return res.data ?? [];
    },
    enabled,
  });
}

/** 货币列表（出金 payJoinType=2 时的货币多选选项；仅在弹窗打开时请求） */
export function useThirdPartyCurrencyList(enabled: boolean) {
  return useQuery({
    queryKey: ['thirdPartyPaymentCurrencyList'],
    queryFn: () => apiFormPostCustom<CurrencyListResponse>('/system/currency/list', {}),
    enabled,
  });
}

/** 解析 JSON 字段（后端可能返回字符串或已解析对象/数组；坏数据按空处理） */
export function parseJsonField<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw);
      return (parsed ?? fallback) as T;
    } catch {
      return fallback;
    }
  }
  return raw as T;
}

/** 兼容后端 Boolean / 0|1 / true|false 的状态判断 */
export function isChannelEnabled(status: unknown): boolean {
  return status === true || Number(status) === 1;
}

/** 渠道类型判断辅助（避免调用方重复写 channelType 魔法数） */
export const CHANNEL_TYPE = {
  DEPOSIT: 1 as ChannelType,
  WITHDRAW: 2 as ChannelType,
} as const;
