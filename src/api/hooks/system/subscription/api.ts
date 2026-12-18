/**
 * 订阅管理 · API hooks
 *
 * 事实来源：
 *   - `SysSubscriptionController`（prefix = `/system/subscription`）
 *   - 端点 `GET /system/subscription/info`（AjaxResult<SysSubscriptionVO>，已登记 atlas 契约快照）
 *   - 旧模板 `system/subscription/subscription.html`
 */
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/api/client';
import type { SubscriptionInfo } from './types';

export const subscriptionQueryKeys = {
  info: ['system', 'subscription', 'info'] as const,
};

/** 获取订阅管理信息（data 为 null 表示暂无同步数据） */
export function useSubscriptionInfo(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: subscriptionQueryKeys.info,
    queryFn: () => apiGet<SubscriptionInfo | null>('/system/subscription/info'),
    enabled: options?.enabled ?? true,
  });
}
