/**
 * 出金执行接口层（实读后端 crm-admin 源码，全部为现有端点，无 Mock）
 *
 * - GET  /system/thirdPaymentSetting/getPaymentChannels   可用支付通道
 * - POST /system/crmWithdrawVerify/calculateWithdrawFeeThird  手续费试算（返回裸 Map，非 AjaxResult）
 * - POST /system/crmWithdrawVerify/initiateDeduction           打款执行
 */
import { apiFormPostCustom, apiGetCustom, type ApiResponse, type FormParams } from '@/api/client';
import type {
  CalculateWithdrawFeeThirdParams,
  CalculateWithdrawFeeThirdResult,
  InitiateDeductionParams,
  PaymentChannel,
  PaymentChannelQuery,
} from './types';

/** 可用支付通道 GET /system/thirdPaymentSetting/getPaymentChannels */
export async function getPaymentChannels(query: PaymentChannelQuery) {
  const { payType, bankName, eWalletId, currency, sourceCurrency } = query;
  const qs = new URLSearchParams({
    payType,
    currency,
    sourceCurrency,
    ...(bankName ? { bankName } : {}),
    ...(eWalletId ? { eWalletId } : {}),
  });
  return apiGetCustom<ApiResponse<PaymentChannel[]>>(
    `/system/thirdPaymentSetting/getPaymentChannels?${qs.toString()}`,
  );
}

/**
 * 手续费试算。后端 @ResponseBody 直接返回 Map<String,Object>（不是 AjaxResult），
 * 故用 Custom 客户端拿原始响应，UI 侧按是否含 fee 判断成功。
 */
export async function calculateWithdrawFeeThird(
  params: CalculateWithdrawFeeThirdParams,
): Promise<CalculateWithdrawFeeThirdResult> {
  return apiFormPostCustom<CalculateWithdrawFeeThirdResult>(
    '/system/crmWithdrawVerify/calculateWithdrawFeeThird',
    params as unknown as FormParams,
  );
}

/** 打款执行 POST /system/crmWithdrawVerify/initiateDeduction */
export async function initiateDeduction(params: InitiateDeductionParams) {
  return apiFormPostCustom<ApiResponse<unknown>>(
    '/system/crmWithdrawVerify/initiateDeduction',
    params as unknown as FormParams,
  );
}
