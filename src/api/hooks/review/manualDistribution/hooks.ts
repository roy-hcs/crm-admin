import { useMutation, useQuery } from '@tanstack/react-query';

import { calculateWithdrawFeeThird, getPaymentChannels, initiateDeduction } from './api';
import type { PaymentChannelQuery } from './types';

/** 可用支付通道（现有接口） */
export function usePaymentChannels(query: PaymentChannelQuery | null, enabled: boolean) {
  return useQuery({
    queryKey: ['manualDistributionPaymentChannels', query],
    queryFn: () => getPaymentChannels(query!),
    enabled: enabled && !!query,
    staleTime: 5 * 60 * 1000,
  });
}

/** 手续费/汇率试算（现有接口） */
export function useCalculateWithdrawFeeThird() {
  return useMutation({ mutationFn: calculateWithdrawFeeThird });
}

/** 打款执行（现有接口） */
export function useInitiateDeduction() {
  return useMutation({ mutationFn: initiateDeduction });
}
