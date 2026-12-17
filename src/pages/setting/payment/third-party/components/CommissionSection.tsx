import { useTranslation } from 'react-i18next';
import { useFieldArray } from 'react-hook-form';
import type { FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useCrmFormContext } from '@/contexts/form';
import { FormRadio } from '@/components/form/FormRadio';
import { FormInput } from '@/components/form/FormInput';
import { FormInputWithUnit } from '@/components/form/FormInputWithUnit';
import { FormSelect } from '@/components/form/FormSelect';
import { RrhButton } from '@/components/common/RrhButton';
import type { BaseOption } from '@/components/common/RrhSelect';
import type { ChannelFormBase } from '@/api/hooks/setting/thirdPartyPayment';
import {
  applyInputNormalizer,
  normalizePositiveDecimalTwoPlacesInput,
} from '@/pages/marketing/shared/formValueUtils';

const EMPTY_COMMISSION_ROW = {
  currency: '',
  commissionRate: '',
  minCommission: '',
  maxCommission: '',
  fixCommission: '',
};

/**
 * 手续费区块：模式（比例 / 固定）、默认手续费、特定货币手续费。
 * 切换模式时清空另一模式的默认字段（对齐旧页 modChange）；特定货币行保留两组输入、
 * 按当前模式展示与提交（对齐旧页按 `currentCommMod` 取值）。
 */
export function CommissionSection({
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
    name: 'specificCurrencyCommissions',
  });
  const commissionMod = form.watch('commissionMod');
  const isRate = commissionMod !== '2';

  const decimalInputProps = {
    onInput: (event: FormEvent<HTMLInputElement>) =>
      applyInputNormalizer(event.currentTarget, normalizePositiveDecimalTwoPlacesInput),
  };

  return (
    <div className="space-y-4 rounded-md border p-4">
      <div>
        <div className="text-sm font-medium">{t('thirdPartyPaymentPage.commissionTitle')}</div>
        <div className="text-muted-foreground mt-1 text-xs">
          {mode === 'deposit'
            ? t('thirdPartyPaymentPage.commissionTitleTipDeposit')
            : t('thirdPartyPaymentPage.commissionTitleTipWithdraw')}
        </div>
      </div>

      <FormRadio
        name="commissionMod"
        label={t('thirdPartyPaymentPage.commissionModLabel')}
        options={[
          { value: '1', label: t('thirdPartyPaymentPage.commissionModeRate') },
          { value: '2', label: t('thirdPartyPaymentPage.commissionModeFixed') },
        ]}
      />

      {isRate ? (
        <div className="space-y-4">
          <FormInputWithUnit
            name="commissionRate"
            label={t('thirdPartyPaymentPage.commissionRate')}
            unit="%"
            placeholder={t('thirdPartyPaymentPage.commissionRatePlaceholder')}
            {...decimalInputProps}
          />
          <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
            <FormInput
              name="minCommission"
              label={t('thirdPartyPaymentPage.commissionMin')}
              placeholder={t('thirdPartyPaymentPage.commissionMinPlaceholder')}
              {...decimalInputProps}
            />
            <FormInput
              name="maxCommission"
              label={t('thirdPartyPaymentPage.commissionMax')}
              placeholder={t('thirdPartyPaymentPage.commissionMaxPlaceholder')}
              {...decimalInputProps}
            />
          </div>
        </div>
      ) : (
        <FormInput
          name="fixCommission"
          label={t('thirdPartyPaymentPage.commissionFix')}
          placeholder={t('thirdPartyPaymentPage.commissionFixPlaceholder')}
          {...decimalInputProps}
        />
      )}

      <section className="space-y-3 rounded-md border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium">
              {t('thirdPartyPaymentPage.specificCommission')}
            </span>
            <span className="text-muted-foreground text-xs">
              {t('thirdPartyPaymentPage.specificCommissionDesc')}
            </span>
          </div>
          <RrhButton
            type="button"
            variant="outline"
            size="sm"
            Icon={<Plus className="size-3.5" />}
            onClick={() => append({ ...EMPTY_COMMISSION_ROW })}
          >
            {t('thirdPartyPaymentPage.specificAddCurrency')}
          </RrhButton>
        </div>
        <div className="text-muted-foreground text-xs">
          {t('thirdPartyPaymentPage.specificCommissionTip')}
        </div>
        {fields.length === 0 ? (
          <div className="text-muted-foreground text-xs">
            {t('thirdPartyPaymentPage.specificCommissionEmpty')}
          </div>
        ) : (
          <div className="space-y-3">
            {fields.map((field, index) => (
              <div
                key={field.id}
                className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(150px,1fr)_repeat(3,minmax(120px,1fr))_auto]"
              >
                <FormSelect
                  name={`specificCurrencyCommissions.${index}.currency`}
                  label={t('thirdPartyPaymentPage.specificCurrency')}
                  placeholder={t('common.pleaseSelect')}
                  options={currencyOptions}
                />
                {isRate ? (
                  <>
                    <FormInputWithUnit
                      name={`specificCurrencyCommissions.${index}.commissionRate`}
                      unit="%"
                      label={t('thirdPartyPaymentPage.commissionRate')}
                      placeholder={t('thirdPartyPaymentPage.commissionRatePlaceholder')}
                      {...decimalInputProps}
                    />
                    <FormInput
                      name={`specificCurrencyCommissions.${index}.minCommission`}
                      label={t('thirdPartyPaymentPage.commissionMin')}
                      placeholder={t('thirdPartyPaymentPage.commissionMinPlaceholder')}
                      {...decimalInputProps}
                    />
                    <FormInput
                      name={`specificCurrencyCommissions.${index}.maxCommission`}
                      label={t('thirdPartyPaymentPage.commissionMax')}
                      placeholder={t('thirdPartyPaymentPage.commissionMaxPlaceholder')}
                      {...decimalInputProps}
                    />
                  </>
                ) : (
                  <FormInput
                    name={`specificCurrencyCommissions.${index}.fixCommission`}
                    label={t('thirdPartyPaymentPage.commissionFix')}
                    placeholder={t('thirdPartyPaymentPage.commissionFixPlaceholder')}
                    className="md:col-span-3"
                    {...decimalInputProps}
                  />
                )}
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
