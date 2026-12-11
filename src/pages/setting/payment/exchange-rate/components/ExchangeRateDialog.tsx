import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';
import { RefreshCcw } from 'lucide-react';
import { RrhDialog } from '@/components/common/RrhDialog';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhForm } from '@/components/form/RrhForm';
import { FormInput } from '@/components/form/FormInput';
import { FormRadio } from '@/components/form/FormRadio';
import { useEditExchangeRate, useLatestExchangePrice } from '@/api/hooks/setting/payment';
import type { ExchangeRateItem } from '@/api/hooks/setting/types';

/** 汇率：正数、最多 5 位小数（旧页 `parseFloat(x).toFixed(5)` 同口径） */
const RATE_PATTERN = /^\d+(\.\d{1,5})?$/;

const EMPTY_FORM = {
  updateType: '1',
  marketPrice: '',
  buyRateFloat: '',
  inRate: '',
  sellRateRise: '',
  outRate: '',
};

type FormValues = typeof EMPTY_FORM;

/** 空串 / NaN → undefined（`apiFormPost` 会跳过 undefined，等价于旧页 disabled 的字段不提交） */
function toNumber(value: string): number | undefined {
  const trimmed = (value ?? '').trim();
  if (trimmed === '') return undefined;
  const num = Number(trimmed);
  return Number.isNaN(num) ? undefined : num;
}

/** 下浮 / 上浮归一：0~100，保留 2 位小数（旧页 blur 里 `toFixed(2)` + 上下限夹取） */
function clampPercent(value: string): number {
  const num = Number((value ?? '').trim());
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, num));
}

/**
 * 常规汇率编辑弹窗。
 *
 * 对齐当前后端仓库 `templates/system/exchangeRate/edit.html`：
 *   - 货币是**只读文本**（旧页是 `<label>`，不参与提交，`s_currency/t_currency` 不会被 update）；
 *   - 「更新方式」是单选：1-手动更新 / 2-自动更新；
 *   - **手动模式**：只有买入/卖出汇率可填；市场价格、下浮、上浮整块隐藏且 disabled（不提交）；
 *   - **自动模式**：市场价格只读 + 「获取最新价格」，下浮/上浮可填，
 *     买入/卖出汇率变成只读并由 `市场价 × (1 ∓ 百分比)` 自动算出；
 *     进入自动模式时旧页会立刻拉一次最新价并重算（`typeChange(2)` → `getLatestPrice()`）。
 *   - 下浮/上浮失焦：夹到 0~100、保留 2 位，再用市场价格重算两个汇率；
 *     买入/卖出失焦：保留 5 位小数。
 */
export const ExchangeRateDialog = ({
  open,
  setOpen,
  item,
  onSuccess,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  item?: ExchangeRateItem;
  onSuccess?: () => void;
}) => {
  const { t } = useTranslation();
  const { mutateAsync: edit, isPending } = useEditExchangeRate();
  const { mutateAsync: fetchLatestPrice, isPending: isLatestPriceLoading } =
    useLatestExchangePrice();

  const sCurrency = item?.sCurrency ?? item?.scurrency ?? '';
  const tCurrency = item?.tCurrency ?? item?.tcurrency ?? '';
  const pairLabel = sCurrency || tCurrency ? `${sCurrency || '-'}/${tCurrency || '-'}` : '-';

  const updateTypeOptions = useMemo(
    () => [
      { value: '1', label: t('exchangeRateSettingPage.updateTypeManual') },
      { value: '2', label: t('exchangeRateSettingPage.updateTypeAuto') },
    ],
    [t],
  );

  const schema = useMemo(
    () =>
      z.object({
        updateType: z
          .string()
          .min(1, t('rules.required', { field: t('exchangeRateSettingPage.updateType') })),
        marketPrice: z.string(),
        buyRateFloat: z.string(),
        inRate: z
          .string()
          .min(1, t('rules.required', { field: t('exchangeRateSettingPage.inRate') }))
          .regex(RATE_PATTERN, t('exchangeRateSettingPage.rateInvalid')),
        sellRateRise: z.string(),
        outRate: z
          .string()
          .min(1, t('rules.required', { field: t('exchangeRateSettingPage.outRate') }))
          .regex(RATE_PATTERN, t('exchangeRateSettingPage.rateInvalid')),
      }),
    [t],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_FORM,
  });

  const updateType = form.watch('updateType');
  const isAuto = updateType === '2';

  /** 用市场价 + 下浮/上浮重算买入、卖出汇率（旧页 `calculateRate`） */
  const recalculate = (price: number) => {
    const buyFloat = clampPercent(form.getValues('buyRateFloat'));
    const sellRise = clampPercent(form.getValues('sellRateRise'));
    form.setValue('inRate', (price * (1 - buyFloat / 100)).toFixed(5));
    form.setValue('outRate', (price * (1 + sellRise / 100)).toFixed(5));
  };

  /**
   * 拉最新市场价并重算。
   * `withToast`：用户主动点按钮 / 切到自动模式时给成功提示；打开弹窗时的自动拉取保持静默
   * （旧页打开也弹成功框，这里只是少一次噪音，数据行为一致）。
   */
  const applyLatestPrice = async (withToast: boolean) => {
    if (!sCurrency || !tCurrency) {
      toast.error(t('exchangeRateSettingPage.latestPriceNeedPair'));
      return;
    }
    try {
      const res = await fetchLatestPrice({ sCurrency, tCurrency });
      if (res.code === 0 && res.data !== null && res.data !== undefined) {
        const price = Number(res.data);
        if (Number.isNaN(price)) {
          toast.error(t('exchangeRateSettingPage.latestPriceError'));
          return;
        }
        form.setValue('marketPrice', price.toFixed(5));
        recalculate(price);
        if (withToast) toast.success(t('exchangeRateSettingPage.latestPriceSuccess'));
        return;
      }
      toast.error(res.msg || t('exchangeRateSettingPage.latestPriceError'));
    } catch {
      toast.error(t('exchangeRateSettingPage.latestPriceError'));
    }
  };

  useEffect(() => {
    if (!open) return;
    if (!item) return;
    form.reset({
      updateType: String(item.updateType ?? '1'),
      marketPrice:
        item.marketPrice === null || item.marketPrice === undefined ? '' : String(item.marketPrice),
      buyRateFloat:
        item.buyRateFloat === null || item.buyRateFloat === undefined
          ? ''
          : String(item.buyRateFloat),
      inRate: item.inRate === null || item.inRate === undefined ? '' : String(item.inRate),
      sellRateRise:
        item.sellRateRise === null || item.sellRateRise === undefined
          ? ''
          : String(item.sellRateRise),
      outRate: item.outRate === null || item.outRate === undefined ? '' : String(item.outRate),
    });
    // item 只用于初始化，回显后用户改动不应被覆盖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item]);

  /**
   * 进入自动模式时自动拉一次最新价（旧页 `typeChange(2)` → `getLatestPrice()`）。
   * 用 token 去重：打开弹窗、换行、1→2 切换都会触发，但同一次打开只拉一次。
   */
  const handledTokenRef = useRef('');
  useEffect(() => {
    const token = `${open ? 'open' : 'closed'}|${item?.id ?? ''}|${updateType}`;
    if (handledTokenRef.current === token) return;
    handledTokenRef.current = token;
    if (!open || updateType !== '2') return;
    void applyLatestPrice(false);
    // applyLatestPrice 依赖 form / 当前行币种，随 token 变化已覆盖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.id, updateType]);

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) form.reset(EMPTY_FORM);
  };

  /** 下浮/上浮失焦：归一 0~100 保留 2 位，再用市场价重算（旧页 blur 逻辑） */
  const onPercentBlur = (field: 'buyRateFloat' | 'sellRateRise') => () => {
    form.setValue(field, clampPercent(form.getValues(field)).toFixed(2));
    const price = toNumber(form.getValues('marketPrice'));
    if (price !== undefined) recalculate(price);
  };

  /** 买入/卖出失焦：保留 5 位小数（旧页 blur 逻辑） */
  const onRateBlur = (field: 'inRate' | 'outRate') => () => {
    const value = (form.getValues(field) ?? '').trim();
    if (!value) return;
    const num = Number(value);
    if (Number.isNaN(num)) return;
    form.setValue(field, num.toFixed(5));
  };

  const onSubmit = async (data: FormValues) => {
    const base = { id: Number(item?.id), updateType: Number(data.updateType) };
    /**
     * 手动模式下市场价/下浮/上浮在旧页是 disabled，不会被 serialize 提交；
     * 这里同样不传（`apiFormPost` 会跳过 undefined），后端 `updateExchangeRate` 的
     * `<if test="marketPrice != null">` 就不会把它们清空。
     */
    const params =
      data.updateType === '1'
        ? {
            ...base,
            inRate: toNumber(data.inRate),
            outRate: toNumber(data.outRate),
          }
        : {
            ...base,
            marketPrice: toNumber(data.marketPrice),
            buyRateFloat: toNumber(data.buyRateFloat),
            inRate: toNumber(data.inRate),
            sellRateRise: toNumber(data.sellRateRise),
            outRate: toNumber(data.outRate),
          };

    try {
      const res = await edit(params);
      if (res.code === 0) {
        toast.success(t('common.success'));
        close(false);
        onSuccess?.();
      } else {
        toast.error(res.msg || t('common.AnErrorOccurred'));
      }
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  return (
    <RrhDialog
      title={t('common.modify', { field: t('exchangeRateSettingPage.title') })}
      open={open}
      onOpenChange={close}
      onCancel={() => close(false)}
      onConfirm={form.handleSubmit(onSubmit)}
      isConfirmDisabled={isPending}
      formLoading={isPending}
      variant="large"
      type="submit"
    >
      <RrhForm form={form} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
        {/* 货币：只读展示，不参与提交（旧页是 label，不是 input） */}
        <div className="flex flex-col gap-2">
          <span className="text-sm leading-5 font-medium">
            {t('exchangeRateSettingPage.currencyPair')}
          </span>
          <div
            data-testid="exchange-rate-pair"
            className="bg-muted/40 flex h-10 items-center rounded-md border px-2 text-sm"
          >
            {pairLabel}
          </div>
        </div>

        <FormRadio
          name="updateType"
          label={t('exchangeRateSettingPage.updateType')}
          options={updateTypeOptions}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {isAuto && (
            <div className="flex items-end gap-2 md:col-span-2">
              <FormInput
                name="marketPrice"
                label={t('exchangeRateSettingPage.marketPrice')}
                placeholder="-"
                disabled
                className="flex-1"
              />
              <RrhButton
                variant="outline"
                type="button"
                className="mb-[2px] flex items-center gap-1"
                onClick={() => void applyLatestPrice(true)}
                disabled={isLatestPriceLoading}
              >
                <RefreshCcw className="size-3.5" />
                {t('exchangeRateSettingPage.fetchLatestPrice')}
              </RrhButton>
            </div>
          )}

          {isAuto && (
            <FormInput
              name="buyRateFloat"
              label={t('exchangeRateSettingPage.buyRateFloat')}
              placeholder={t('exchangeRateSettingPage.buyRateFloatPlaceholder')}
              onBlur={onPercentBlur('buyRateFloat')}
            />
          )}
          <FormInput
            name="inRate"
            label={t('exchangeRateSettingPage.inRate')}
            placeholder={t('common.pleaseInput', { field: t('exchangeRateSettingPage.inRate') })}
            disabled={isAuto}
            onBlur={onRateBlur('inRate')}
          />

          {isAuto && (
            <FormInput
              name="sellRateRise"
              label={t('exchangeRateSettingPage.sellRateRise')}
              placeholder={t('exchangeRateSettingPage.sellRateRisePlaceholder')}
              onBlur={onPercentBlur('sellRateRise')}
            />
          )}
          <FormInput
            name="outRate"
            label={t('exchangeRateSettingPage.outRate')}
            placeholder={t('common.pleaseInput', { field: t('exchangeRateSettingPage.outRate') })}
            disabled={isAuto}
            onBlur={onRateBlur('outRate')}
          />
        </div>
      </RrhForm>
    </RrhDialog>
  );
};
