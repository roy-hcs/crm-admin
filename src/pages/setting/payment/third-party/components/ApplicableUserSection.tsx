import { useTranslation } from 'react-i18next';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import { FormCrmRoleMultiSelect } from '@/components/form/FormCrmRoleMultiSelect';
import { FormCrmUserMultiSelect } from '@/components/form/FormCrmUserMultiSelect';
import { FormCrmTagMultiSelect } from '@/components/form/FormCrmTagMultiSelect';
import { FormCountrySelect } from '@/components/form/FormCountrySelect';
import { useCrmFormContext } from '@/contexts/form';
import type { DepositChannelFormValues } from '@/api/hooks/setting/thirdPartyPayment';

const APPLICABLE_TYPE_OPTIONS = [
  { value: '1', labelKey: 'applicableType1' },
  { value: '2', labelKey: 'applicableType2' },
  { value: '3', labelKey: 'applicableType3' },
  { value: '4', labelKey: 'applicableType4' },
  { value: '5', labelKey: 'applicableType5' },
  { value: '6', labelKey: 'applicableType6' },
  { value: '7', labelKey: 'applicableType7' },
] as const;

/** 取消勾选时需清空的表单字段（按适用类型） */
const TYPE_VALUE_FIELDS: Record<string, keyof DepositChannelFormValues> = {
  '2': 'applicableRoles',
  '3': 'applicableUserIds',
  '4': 'applicableUserSubIds',
  '5': 'applicableAgentSubIds',
  '6': 'applicableCountryId',
  '7': 'applicableTags',
};

/**
 * 入金通道 · 适用用户配置区（旧页 `openApplicableUserSettingModal('third_deposit', ...)`）。
 *
 * 旧页是独立弹窗（`crmApplicableUserSettings/edit.html` 片段），现代页面收进表单内联展示；
 * 口径保持一致：默认勾选「全部」，勾「全部」清掉其它类型、勾其它类型取消「全部」，
 * 勾中的类型必须选择对应对象（由弹窗 schema 的 superRefine 校验）。
 * 提交为 `applicableUserSettings` JSON 字符串，由后端 `saveForBusiness('third_deposit', ...)` 落库。
 */
export function ApplicableUserSection() {
  const { t } = useTranslation();
  const { form } = useCrmFormContext<DepositChannelFormValues>();
  const selectedTypes = form.watch('applicableTypes') ?? [];

  const toggleType = (value: string, onChange: (next: string[]) => void) => {
    const checked = selectedTypes.includes(value);
    let next: string[];
    if (!checked) {
      next = value === '1' ? ['1'] : [...selectedTypes.filter(item => item !== '1'), value];
    } else {
      next = selectedTypes.filter(item => item !== value);
    }
    onChange(next);

    if (checked) {
      const field = TYPE_VALUE_FIELDS[value];
      if (!field) return;
      if (field === 'applicableCountryId') {
        form.setValue('applicableCountryId', '', { shouldDirty: true });
      } else {
        form.setValue(field, [], { shouldDirty: true });
      }
      form.clearErrors(field);
    }
    form.clearErrors('applicableTypes');
  };

  return (
    <div className="space-y-3 rounded-md border p-4" data-testid="deposit-applicable-user">
      <div>
        <div className="text-sm font-medium">{t('thirdPartyPaymentPage.applicableUser')}</div>
        <div className="text-muted-foreground mt-1 text-xs">
          {t('thirdPartyPaymentPage.applicableUserTip')} ·{' '}
          {t('thirdPartyPaymentPage.applicableMultiTip')}
        </div>
      </div>

      <FormField
        control={form.control}
        name="applicableTypes"
        render={({ field }) => (
          <FormItem>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {APPLICABLE_TYPE_OPTIONS.map(option => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-1.5 text-sm"
                >
                  <input
                    type="checkbox"
                    className="size-4 cursor-pointer"
                    value={option.value}
                    data-testid={`deposit-applicable-type-${option.value}`}
                    checked={selectedTypes.includes(option.value)}
                    onChange={() =>
                      toggleType(option.value, field.onChange as (next: string[]) => void)
                    }
                  />
                  {t(`thirdPartyPaymentPage.${option.labelKey}`)}
                </label>
              ))}
            </div>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="flex flex-col gap-4">
        {selectedTypes.includes('2') && (
          <FormCrmRoleMultiSelect<DepositChannelFormValues>
            verticalLabel
            name="applicableRoles"
            label={t('thirdPartyPaymentPage.applicableType2')}
            placeholder={t('common.pleaseSelect')}
            searchPlaceholder={t('common.pleaseInput', {
              field: t('thirdPartyPaymentPage.applicableType2'),
            })}
          />
        )}
        {selectedTypes.includes('3') && (
          <FormCrmUserMultiSelect<DepositChannelFormValues>
            verticalLabel
            name="applicableUserIds"
            label={t('thirdPartyPaymentPage.applicableType3')}
            placeholder={t('common.pleaseSelect')}
            searchPlaceholder={t('common.pleaseInput', {
              field: t('thirdPartyPaymentPage.applicableType3'),
            })}
          />
        )}
        {selectedTypes.includes('4') && (
          <FormCrmUserMultiSelect<DepositChannelFormValues>
            verticalLabel
            name="applicableUserSubIds"
            label={t('thirdPartyPaymentPage.applicableType4')}
            placeholder={t('common.pleaseSelect')}
            searchPlaceholder={t('common.pleaseInput', {
              field: t('thirdPartyPaymentPage.applicableType4'),
            })}
          />
        )}
        {selectedTypes.includes('5') && (
          <FormCrmUserMultiSelect<DepositChannelFormValues>
            verticalLabel
            name="applicableAgentSubIds"
            label={t('thirdPartyPaymentPage.applicableType5')}
            placeholder={t('common.pleaseSelect')}
            searchPlaceholder={t('common.pleaseInput', {
              field: t('thirdPartyPaymentPage.applicableType5'),
            })}
          />
        )}
        {selectedTypes.includes('6') && (
          <FormCountrySelect<DepositChannelFormValues>
            verticalLabel
            name="applicableCountryId"
            label={t('thirdPartyPaymentPage.applicableType6')}
            placeholder={t('common.pleaseSelect')}
            searchPlaceholder={t('common.pleaseInput', {
              field: t('thirdPartyPaymentPage.applicableType6'),
            })}
          />
        )}
        {selectedTypes.includes('7') && (
          <FormCrmTagMultiSelect<DepositChannelFormValues>
            verticalLabel
            name="applicableTags"
            label={t('thirdPartyPaymentPage.applicableType7')}
            placeholder={t('common.pleaseSelect')}
            searchPlaceholder={t('common.pleaseInput', {
              field: t('thirdPartyPaymentPage.applicableType7'),
            })}
          />
        )}
      </div>
    </div>
  );
}
