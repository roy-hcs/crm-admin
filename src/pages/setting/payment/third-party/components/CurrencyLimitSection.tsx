import { useTranslation } from 'react-i18next';
import { useFieldArray } from 'react-hook-form';
import type { FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useCrmFormContext } from '@/contexts/form';
import { FormRadio } from '@/components/form/FormRadio';
import { FormInput } from '@/components/form/FormInput';
import { FormSelect } from '@/components/form/FormSelect';
import { RrhButton } from '@/components/common/RrhButton';
import type { BaseOption } from '@/components/common/RrhSelect';
import type { ChannelFormBase } from '@/api/hooks/setting/thirdPartyPayment';
import {
  applyInputNormalizer,
  normalizePositiveDecimalTwoPlacesInput,
} from '@/pages/marketing/shared/formValueUtils';

const EMPTY_LIMIT_ROW = {
  currency: '',
  minDeposit: '',
  maxDeposit: '',
  minWithdraw: '',
  maxWithdraw: '',
};

/**
 * 金额与汇率 · 限制货币 / 默认单笔限额 / 特定货币限制。
 * 入金使用 minDeposit/maxDeposit 字段，出金使用 minWithdraw/maxWithdraw 字段。
 */
export function CurrencyLimitSection({
  mode,
  currencyOptions,
}: {
  mode: 'deposit' | 'withdraw';
  currencyOptions: BaseOption[];
}) {
  const { t } = useTranslation();
  const { form } = useCrmFormContext<ChannelFormBase>();
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'specificCurrencyLimits',
  });

  const isDeposit = mode === 'deposit';
  const minField = isDeposit ? 'minDeposit' : 'minWithdraw';
  const maxField = isDeposit ? 'maxDeposit' : 'maxWithdraw';

  const decimalInputProps = {
    onInput: (event: FormEvent<HTMLInputElement>) =>
      applyInputNormalizer(event.currentTarget, normalizePositiveDecimalTwoPlacesInput),
  };

  return (
    <div className="space-y-5">
      <section className="space-y-4 rounded-md border p-4">
        <div>
          <div className="text-sm font-medium">{t('thirdPartyPaymentPage.amountRate')}</div>
          <div className="text-muted-foreground mt-1 text-xs">
            {t('thirdPartyPaymentPage.amountRateTip')}
          </div>
        </div>
        <FormRadio
          name="restrictCurrency"
          label={t('thirdPartyPaymentPage.restrictCurrency')}
          options={[
            { value: '1', label: t('thirdPartyPaymentPage.restrictCurrencyAccount') },
            { value: '2', label: t('thirdPartyPaymentPage.restrictCurrencyPay') },
          ]}
        />
        <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
          <FormInput
            name={minField}
            label={
              isDeposit
                ? t('thirdPartyPaymentPage.defaultMinDeposit')
                : t('thirdPartyPaymentPage.defaultMinWithdraw')
            }
            placeholder={t('thirdPartyPaymentPage.zeroOrNullPlaceholder')}
            {...decimalInputProps}
          />
          <FormInput
            name={maxField}
            label={
              isDeposit
                ? t('thirdPartyPaymentPage.defaultMaxDeposit')
                : t('thirdPartyPaymentPage.defaultMaxWithdraw')
            }
            placeholder={t('thirdPartyPaymentPage.zeroOrNullPlaceholder')}
            {...decimalInputProps}
          />
        </div>
      </section>

      <section className="space-y-3 rounded-md border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium">
              {t('thirdPartyPaymentPage.specificCurrencyLimit')}
            </span>
            <span className="text-muted-foreground text-xs">
              {t('thirdPartyPaymentPage.specificCurrencyDesc')}
            </span>
          </div>
          <RrhButton
            type="button"
            variant="outline"
            size="sm"
            Icon={<Plus className="size-3.5" />}
            onClick={() => append({ ...EMPTY_LIMIT_ROW })}
          >
            {t('thirdPartyPaymentPage.specificAddCurrency')}
          </RrhButton>
        </div>
        <div className="text-muted-foreground text-xs">
          {isDeposit
            ? t('thirdPartyPaymentPage.specificCurrencyTipDeposit')
            : t('thirdPartyPaymentPage.specificCurrencyTipWithdraw')}
        </div>
        {fields.length > 0 && (
          <div className="space-y-3">
            {fields.map((field, index) => (
              <div
                key={field.id}
                className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(160px,1fr)_1fr_1fr_auto]"
              >
                <FormSelect
                  name={`specificCurrencyLimits.${index}.currency`}
                  label={t('thirdPartyPaymentPage.specificCurrency')}
                  placeholder={t('common.pleaseSelect')}
                  options={currencyOptions}
                />
                <FormInput
                  name={`specificCurrencyLimits.${index}.${minField}`}
                  label={
                    isDeposit
                      ? t('thirdPartyPaymentPage.specificMinDeposit')
                      : t('thirdPartyPaymentPage.specificMinWithdraw')
                  }
                  placeholder={t('thirdPartyPaymentPage.zeroOrNullPlaceholder')}
                  {...decimalInputProps}
                />
                <FormInput
                  name={`specificCurrencyLimits.${index}.${maxField}`}
                  label={
                    isDeposit
                      ? t('thirdPartyPaymentPage.specificMaxDeposit')
                      : t('thirdPartyPaymentPage.specificMaxWithdraw')
                  }
                  placeholder={t('thirdPartyPaymentPage.zeroOrNullPlaceholder')}
                  {...decimalInputProps}
                />
                <RrhButton
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mb-0.5"
                  Icon={<Trash2 className="size-3.5" />}
                  onClick={() => remove(index)}
                >
                  {t('thirdPartyPaymentPage.specificDelete')}
                </RrhButton>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
