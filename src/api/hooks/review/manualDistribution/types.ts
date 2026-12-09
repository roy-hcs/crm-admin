/**
 * 出金执行（手动分发）类型定义
 *
 * 契约来源：后端 crm-admin 源码（实读，非推测）
 * - CrmThirdPaymentSettingController#getPaymentChannels  通道列表
 * - CrmWithdrawVerifyController#calculateWithdrawFeeThird  手续费试算
 * - CrmWithdrawVerifyController#initiateDeduction           打款执行
 * 老页面：templates/system/crmWithdrawVerify/detail.html
 */

/**
 * GET /system/thirdPaymentSetting/getPaymentChannels 返回的三方通道
 * （后端实体 CrmThirdPaymentSetting，此处只取页面卡片需要的字段）
 */
export interface PaymentChannel {
  id?: string | number;
  channelId?: string | number;
  channelName: string;
  payChannel: string;
  /** 1-比例 2-固定 */
  commissionMod?: number | null;
  commissionRate?: string | number | null;
  fixCommission?: string | number | null;
  balance?: string | number | null;
  minWithdraw?: string | number | null;
  maxWithdraw?: string | number | null;
  /** 0-出金币种 1-到账币种 */
  limitCurrency?: number | string | null;
  restrictCurrency?: number | string | null;
  successRate?: string | number | null;
  avgArrivalTime?: string | number | null;
  bankCode?: string | null;
}

export interface PaymentChannelQuery {
  payType: 'bank_card' | 'crypto' | 'e_wallet';
  bankName?: string;
  eWalletId?: string;
  currency: string;
  sourceCurrency: string;
}

/** 一笔可选通道：线下默认卡片 或 三方通道卡片 */
export type ChannelOption =
  | {
      kind: 'offline';
      key: 'offline';
      channelName: string;
      feeText: string;
      minWithdraw?: string;
      maxWithdraw?: string;
    }
  | { kind: 'third'; key: string; channel: PaymentChannel };

/**
 * POST /system/crmWithdrawVerify/calculateWithdrawFeeThird 入参
 * 老页面 calculateWithdrawFee()：线上给 channelId+method，线下给 customehannelId+method、channelId=null
 */
export interface CalculateWithdrawFeeThirdParams {
  withdraw: string;
  targetCurrency: string;
  targetAmount: string;
  id: string;
  method: number | string;
  /** 线上：三方通道 id；线下：null */
  channelId?: string | number | null;
  /** 线下：method=17 时的自定义渠道 id；线上：null */
  customehannelId?: string | number | null;
  walletId?: string;
  login?: string;
  serverId?: string;
}

/**
 * 试算返回。后端直接返回裸 Map（非 AjaxResult），前端按是否含 fee 字段判断。
 */
export interface CalculateWithdrawFeeThirdResult {
  fee?: string | number | null;
  feeCurrency?: string | null;
  rate?: string | number | null;
  currencyPair?: string | null;
  /** 手续费小数位 */
  commissionDigits?: number | null;
  /** 到账金额小数位 */
  amountDigits?: number | null;
  available?: boolean;
  availableTimeDesc?: string | null;
}

/**
 * POST /system/crmWithdrawVerify/initiateDeduction 入参
 * 后端形参 CrmWithdrawVerify：线下与线上提交字段不同，见老页面 paymentSubmit()/performAjaxSubmit()
 */
export interface InitiateDeductionParams {
  id: string;
  withdraw: string;
  fee: string;
  reduceFee: string;
  actualFee: string;
  feeCurrency: string;
  method: number | string;
  /** 线下：payRemark + payVoucher */
  payRemark?: string;
  payVoucher?: string;
  factWithdraw?: string;
  /** 线上：通道信息 */
  channelId?: string | number;
  channelName?: string;
  bankCode?: string;
  expectWithdraw?: string;
  withdrawCurrency?: string;
  targetCurrency?: string;
  serverId?: string;
  walletId?: string;
  login?: string;
  rate?: string;
  currencyPair?: string;
}
