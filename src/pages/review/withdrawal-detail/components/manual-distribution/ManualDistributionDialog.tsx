import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { useUploadFile } from '@/api/hooks/system/system';
import {
  calculateActualFeeByCurrency,
  convertFeeAmount,
  formatFeeValue,
  normalizeFeeAmount,
} from '@/api/hooks/review/feeReduction';
import {
  useCalculateWithdrawFeeThird,
  useInitiateDeduction,
  usePaymentChannels,
  type CalculateWithdrawFeeThirdResult,
  type ChannelOption,
  type PaymentChannelQuery,
} from '@/api/hooks/review/manualDistribution';
import type { withdrawalDetailItem } from '@/api/hooks/review/types';
import { InfoItem } from '@/components/common/InfoItem';
import { LabelItem } from '@/components/common/LabelItem';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDialog } from '@/components/common/RrhDialog';
import { RrhInputWithUnit } from '@/components/common/RrhInputWithUnit';
import { cn } from '@/lib/utils';

/**
 * 出金执行（老页面 withdrawChannelInfoDiv / paymentSubmit）。
 * 契约全部来自后端现有接口，无 Mock：
 * - 通道卡片：getPaymentChannels
 * - 选中试算：calculateWithdrawFeeThird
 * - 打款执行：initiateDeduction
 */
export const ManualDistributionDialog = ({
  open,
  onOpenChange,
  detail,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  detail: withdrawalDetailItem;
  onSuccess?: () => void;
}) => {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string>('offline');
  const [reduceFee, setReduceFee] = useState<string>('');
  const [payRemark, setPayRemark] = useState<string>('');
  const [payVoucher, setPayVoucher] = useState<string>('');
  const [calc, setCalc] = useState<CalculateWithdrawFeeThirdResult | null>(null);

  const upload = useUploadFile();
  const { mutateAsync: calculateFee, isPending: calculating } = useCalculateWithdrawFeeThird();
  const { mutateAsync: initiate, isPending: submitting } = useInitiateDeduction();

  // 老页面 loadPaymentChannels()：按 method + 收款账户形态决定 payType
  // 1/13/17→不查(仅线下)；15→e_wallet；6/有加密地址→crypto；2→bank_card；
  // 5→按加密地址/钱包/银行卡细分
  const channelQuery = useMemo<PaymentChannelQuery | null>(() => {
    const method = detail.method;
    let payType: PaymentChannelQuery['payType'] | null = null;
    let bankName = '';
    const cryptoAddr = detail.withdrawBankAddress || '';
    const eWallet = detail.eWallet || '';
    if (method === 15) {
      payType = 'e_wallet';
      bankName = detail.eWalletName || '';
    } else if (method === 6 || cryptoAddr) {
      payType = 'crypto';
      bankName = detail.withdrawBank || '';
    } else if (method === 2) {
      payType = 'bank_card';
      bankName = detail.accountBank || '';
    } else if (method === 5) {
      if (cryptoAddr) {
        payType = 'crypto';
        bankName = detail.withdrawBank || '';
      } else if (eWallet) {
        payType = 'e_wallet';
        bankName = detail.eWalletName || '';
      } else {
        payType = 'bank_card';
        bankName = detail.accountBank || '';
      }
    }
    if (!payType) return null;
    return {
      payType,
      bankName,
      currency: detail.targetCurrency,
      sourceCurrency: detail.withdrawCurrency,
      ...(eWallet ? { eWalletId: eWallet } : {}),
    };
  }, [detail]);

  const { data: channelsRes } = usePaymentChannels(channelQuery, open);
  const thirdChannels = useMemo(
    () => (channelsRes?.code === 0 ? (channelsRes.data ?? []) : []),
    [channelsRes],
  );

  // 老页面离线卡片手续费来自 offLineFeeMap，前端只有 detail.fee 可用，作为初始展示
  const offlineCard: ChannelOption = useMemo(
    () => ({
      kind: 'offline',
      key: 'offline',
      channelName: t('manualDistribution.offlineChannel'),
      feeText: `${detail.fee || '0'} ${detail.feeCurrency || ''}`.trim(),
    }),
    [detail.fee, detail.feeCurrency, t],
  );
  const options: ChannelOption[] = useMemo(
    () => [
      offlineCard,
      ...thirdChannels.map<ChannelOption>(channel => ({
        kind: 'third',
        key: String(channel.id ?? channel.channelId ?? channel.channelName),
        channel,
      })),
    ],
    [offlineCard, thirdChannels],
  );

  const current = options.find(option => option.key === selected) ?? offlineCard;
  const isOffline = current.kind === 'offline';

  // 老页面 checkChannelAmountRange()：按 restrictCurrency 决定比对出金金额还是到账金额
  // restrictCurrency=1 用 withdraw，=2 用 factWithdraw；limitCurrency 用于提示币种
  const amountRange = useMemo(() => {
    const channel = current.kind === 'third' ? current.channel : null;
    if (!channel) return null;
    const min =
      channel.minWithdraw == null || channel.minWithdraw === ''
        ? null
        : Number(channel.minWithdraw);
    const max =
      channel.maxWithdraw == null || channel.maxWithdraw === ''
        ? null
        : Number(channel.maxWithdraw);
    if (min === null && max === null) return null;
    const restrict = Number(channel.restrictCurrency ?? 1);
    const amount = Number(restrict === 2 ? detail.factWithdraw : detail.withdraw);
    const currency = restrict === 2 ? detail.targetCurrency : detail.withdrawCurrency;
    const outOfRange =
      (!Number.isNaN(amount) && min !== null && amount < min) ||
      (!Number.isNaN(amount) && max !== null && amount > max);
    const rangeText = `${min ?? 0} ~ ${max ?? '-'} ${currency}`;
    return { outOfRange, rangeText, min, max };
  }, [current, detail]);

  // 打开时按老页面初始化：减免默认取 detail.reduceFee，凭证/备注回填
  useEffect(() => {
    if (!open) return;
    setReduceFee(detail.reduceFee != null ? String(detail.reduceFee) : '0');
    setPayRemark(detail.remark ?? '');
    setPayVoucher('');
    setCalc(null);
    setSelected('offline');
  }, [open, detail]);

  // 选中通道即试算（老页面 selectPaymentChannel → calculateWithdrawFee）
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const channelId =
      isOffline || current.kind !== 'third'
        ? null
        : (current.channel.id ?? current.channel.channelId ?? null);
    const customChannelId = isOffline && detail.method === 17 ? detail.channelId : null;
    void calculateFee({
      id: detail.id,
      withdraw: detail.withdraw,
      targetCurrency: detail.targetCurrency,
      targetAmount: String(detail.factWithdraw ?? ''),
      method: detail.method,
      channelId: isOffline ? null : channelId,
      customehannelId: isOffline ? customChannelId : null,
      ...(detail.walletId ? { walletId: detail.walletId } : {}),
      ...(detail.login ? { login: detail.login, serverId: detail.serverId } : {}),
    })
      .then(result => {
        if (cancelled) return;
        setCalc(result);
      })
      .catch(() => {
        if (!cancelled) toast.error(t('manualDistribution.feeCalcFailed'));
      });
    return () => {
      cancelled = true;
    };
  }, [open, selected, isOffline, current, detail, calculateFee, t]);

  const feeCurrency = calc?.feeCurrency || detail.feeCurrency || '';
  const reduceFeeCurrency = detail.reduceFeeCurrency || feeCurrency;
  const standardFee = calc?.fee ?? detail.fee ?? null;
  const reduceFeeText = reduceFee.trim();
  const rate = calc?.rate ?? detail.rate;
  const currencyPair = calc?.currencyPair ?? detail.currencyPair;

  // 减免手续费是资金字段：必须为非负数字；同币种下不得超过标准手续费。
  // 跨币种时先把标准手续费换算到减免币种再比较，避免直接按数字大小误判。
  const reduceFeeError = useMemo(() => {
    if (reduceFeeText === '') return t('manualDistribution.reduceFeeInvalid');
    const reduceNum = Number(reduceFeeText);
    if (!Number.isFinite(reduceNum) || reduceNum < 0) {
      return t('manualDistribution.reduceFeeInvalid');
    }
    const standardNum = Number(standardFee);
    if (!Number.isFinite(standardNum) || standardNum < 0) return null;
    const standardInReduceCurrency = convertFeeAmount(
      standardNum,
      feeCurrency,
      reduceFeeCurrency,
      rate,
      currencyPair,
    );
    if (standardInReduceCurrency !== null && reduceNum > standardInReduceCurrency) {
      return t('manualDistribution.reduceFeeExceedsStandard');
    }
    return null;
  }, [currencyPair, feeCurrency, rate, reduceFeeCurrency, reduceFeeText, standardFee, t]);

  const actualFee = reduceFeeError
    ? null
    : calculateActualFeeByCurrency({
        fee: standardFee,
        reduceFee: reduceFeeText,
        feeCurrency,
        reduceFeeCurrency,
        rate,
        currencyPair,
      });

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const res = await upload.mutateAsync(file);
      if (res.code !== 0 || !res.url) {
        toast.error(res.msg || t('common.AnErrorOccurred'));
        return;
      }
      setPayVoucher(res.url);
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  const handleSubmit = async () => {
    const submitFee = calc?.fee ?? detail.fee;
    if (submitFee == null || submitFee === '') {
      toast.error(t('manualDistribution.feeCalcFirst'));
      return;
    }
    if (calc?.available === false) {
      toast.error(t('manualDistribution.channelUnavailable'));
      return;
    }
    if (amountRange?.outOfRange) {
      toast.error(`${t('manualDistribution.amountOutOfRange')}：${amountRange.rangeText}`);
      return;
    }
    if (reduceFeeError) {
      toast.error(reduceFeeError);
      return;
    }
    // 老页面 paymentSubmit()：手续费需非负且小于本金，否则拒绝提交。
    // 本金基准与旧页一致：手续费币种 == 收款币种时用 targetWithdraw（期望到账），
    // 否则用 withdraw（出金金额）。
    const feeNum = Number(submitFee);
    const principal =
      feeCurrency === detail.targetCurrency
        ? Number(detail.expectWithdraw ?? detail.factWithdraw)
        : Number(detail.withdraw);
    if (!Number.isFinite(feeNum) || feeNum < 0) {
      toast.error(t('manualDistribution.feeInvalid'));
      return;
    }
    if (Number.isFinite(principal) && feeNum >= principal) {
      toast.error(t('manualDistribution.feeExceedsPrincipal'));
      return;
    }
    const submitActualFee = calculateActualFeeByCurrency({
      fee: submitFee,
      reduceFee: reduceFeeText,
      feeCurrency,
      reduceFeeCurrency,
      rate,
      currencyPair,
    });
    if (submitActualFee == null) {
      toast.error(t('manualDistribution.feeInvalid'));
      return;
    }

    const base: Parameters<typeof initiate>[0] = {
      id: detail.id,
      withdraw: detail.withdraw,
      fee: String(submitFee),
      reduceFee: reduceFeeText || '0',
      actualFee: submitActualFee,
      feeCurrency,
      method: detail.method,
    };

    let params: Parameters<typeof initiate>[0];
    if (isOffline) {
      // 老页面 paymentSubmit()：method=5 时按收款账户细分为 6/15/2
      let finalMethod = detail.method;
      if (detail.method === 5) {
        finalMethod = detail.withdrawBankAddress ? 6 : detail.eWallet ? 15 : 2;
      }
      params = {
        ...base,
        method: finalMethod,
        payRemark,
        payVoucher,
        factWithdraw: String(detail.factWithdraw ?? ''),
      };
    } else if (current.kind === 'third') {
      // 老页面线上分支：method 固定 5，带通道信息
      const channel = current.channel;
      params = {
        ...base,
        method: 5,
        channelId: channel.id ?? channel.channelId ?? '',
        channelName: channel.channelName,
        bankCode: channel.bankCode ?? '',
        expectWithdraw: String(detail.expectWithdraw ?? ''),
        factWithdraw: String(detail.factWithdraw ?? ''),
        withdrawCurrency: detail.withdrawCurrency,
        targetCurrency: detail.targetCurrency,
        serverId: detail.serverId,
        walletId: detail.walletId ?? '',
        login: detail.login,
        rate: String(calc?.rate ?? detail.rate ?? ''),
        currencyPair: calc?.currencyPair ?? detail.currencyPair,
      };
    } else {
      return;
    }

    try {
      const res = await initiate(params);
      if (res.code !== 0) {
        toast.error(res.msg || t('common.AnErrorOccurred'));
        return;
      }
      toast.success(t('manualDistribution.submitSuccess'));
      onOpenChange(false);
      onSuccess?.();
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  return (
    <RrhDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('manualDistribution.title')}
      variant="large"
      footerShow={false}
    >
      <div className="flex flex-col gap-5">
        {/* 订单信息 */}
        <div className="grid grid-cols-2 gap-x-4">
          <LabelItem
            label={t('table.orderNumber')}
            ContentDom={<InfoItem info={detail.orderNum || '-'} />}
          />
          <LabelItem
            label={t('manualDistribution.payAmount')}
            ContentDom={<InfoItem info={`${detail.withdraw} ${detail.withdrawCurrency}`.trim()} />}
          />
        </div>

        {/* 通道卡片 */}
        <div>
          <h3 className="mb-2 text-sm font-semibold">{t('manualDistribution.selectChannel')}</h3>
          <div className="flex flex-wrap gap-3">
            {options.map(option => {
              const active = option.key === selected;
              const name =
                option.kind === 'offline' ? option.channelName : option.channel.channelName;
              const feeText =
                option.kind === 'offline'
                  ? option.feeText
                  : option.channel.commissionMod === 1
                    ? `${option.channel.commissionRate ?? 0}%`
                    : `${option.channel.fixCommission ?? 0} ${detail.withdrawCurrency}`;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setSelected(option.key)}
                  className={cn(
                    'w-44 rounded-lg border p-3 text-left text-sm transition-colors',
                    active
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50',
                  )}
                >
                  <div className="mb-1 font-medium">{name}</div>
                  <div className="text-muted-foreground text-xs">
                    {t('table.commission')}: {feeText}
                  </div>
                  {option.kind === 'third' && (
                    <>
                      {(option.channel.minWithdraw != null ||
                        option.channel.maxWithdraw != null) && (
                        <div className="text-muted-foreground mt-1 text-xs">
                          {t('manualDistribution.amountRange')}: {option.channel.minWithdraw ?? 0} ~{' '}
                          {option.channel.maxWithdraw ?? '-'}{' '}
                          {Number(option.channel.restrictCurrency ?? 1) === 2
                            ? detail.targetCurrency
                            : detail.withdrawCurrency}
                        </div>
                      )}
                      <div className="text-muted-foreground mt-1 text-xs">
                        {t('manualDistribution.bankCode')}: {option.channel.bankCode || '-'}
                      </div>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 手续费三列 + 试算 */}
        <div className="bg-muted/40 rounded-lg p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{t('manualDistribution.feeInfo')}</h3>
            <span className="text-destructive flex gap-3 text-xs">
              {calc?.available === false && (
                <span>
                  {t('manualDistribution.channelUnavailable')}
                  {calc?.availableTimeDesc ? `：${calc.availableTimeDesc}` : ''}
                </span>
              )}
              {amountRange?.outOfRange && (
                <span>
                  {t('manualDistribution.amountOutOfRange')}：{amountRange.rangeText}
                </span>
              )}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <LabelItem
              label={t('feeReduction.standard')}
              ContentDom={
                <InfoItem
                  info={formatFeeValue(normalizeFeeAmount(calc?.fee ?? detail.fee), feeCurrency)}
                />
              }
            />
            <LabelItem
              label={t('feeReduction.reduced')}
              ContentDom={
                <RrhInputWithUnit
                  unit={reduceFeeCurrency}
                  value={reduceFee}
                  onChange={event => setReduceFee(event.target.value)}
                />
              }
            />
            <LabelItem
              label={t('feeReduction.actual')}
              ContentDom={<InfoItem info={formatFeeValue(actualFee, feeCurrency)} />}
            />
          </div>
          {reduceFeeError && <div className="text-destructive mt-2 text-xs">{reduceFeeError}</div>}
          {calc?.rate != null && (
            <div className="text-muted-foreground mt-2 text-xs">
              {t('manualDistribution.rate')}: {String(calc.rate)}
              {calc.currencyPair ? ` (${calc.currencyPair})` : ''}
            </div>
          )}
        </div>

        {/* 线下：凭证 + 备注；线上：通道信息 */}
        {isOffline ? (
          <div className="flex flex-col gap-3">
            <LabelItem
              label={t('manualDistribution.vouchers')}
              ContentDom={
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    onChange={event => void handleUpload(event.target.files?.[0])}
                  />
                  {upload.isPending && <span className="text-muted-foreground text-xs">...</span>}
                  {payVoucher && (
                    <a
                      href={payVoucher}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary text-xs underline"
                    >
                      {t('manualDistribution.voucherZoom')}
                    </a>
                  )}
                </div>
              }
            />
            <LabelItem
              label={t('manualDistribution.remark')}
              ContentDom={
                <textarea
                  className="border-input bg-background min-h-20 w-full rounded-md border p-2 text-sm"
                  maxLength={500}
                  value={payRemark}
                  onChange={event => setPayRemark(event.target.value)}
                />
              }
            />
          </div>
        ) : (
          <div className="bg-muted/40 rounded-lg p-3 text-sm">
            <div>
              {t('manualDistribution.selectedChannel')}:{' '}
              {current.kind === 'third' ? current.channel.channelName : '-'}
            </div>
            <div className="text-muted-foreground mt-1">
              {t('manualDistribution.bankCode')}:{' '}
              {current.kind === 'third' ? current.channel.bankCode || '-' : '-'}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <RrhButton type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </RrhButton>
          <RrhButton
            type="button"
            disabled={submitting || calculating || !!reduceFeeError}
            onClick={() => void handleSubmit()}
          >
            {t('manualDistribution.distribute')}
          </RrhButton>
        </div>
      </div>
    </RrhDialog>
  );
};
