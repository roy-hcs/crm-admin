import { useTranslation } from 'react-i18next';
import { FormCheckBoxGroup } from '@/components/form/FormCheckBoxGroup';
import { FormRadio } from '@/components/form/FormRadio';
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
 * 口径保持一致：名单模式（1 白名单 / 2 黑名单）可切换；默认勾选「全部」，勾「全部」清掉其它类型、
 * 勾其它类型取消「全部」，勾中的类型必须选择对应对象（由弹窗 schema 的 superRefine 校验）。
 * 提交为 `applicableUserSettings` JSON 字符串，由后端 `saveForBusiness('third_deposit', ...)` 落库。
 */
export function ApplicableUserSection() {
  const { t } = useTranslation();
  const { form } = useCrmFormContext<DepositChannelFormValues>();
  const applicableMode = form.watch('applicableMode') ?? '1';
  const selectedTypes = form.watch('applicableTypes') ?? [];

  const clearTypeField = (type: string) => {
    const field = TYPE_VALUE_FIELDS[type];
    if (!field) return;
    if (field === 'applicableCountryId') {
      form.setValue('applicableCountryId', '', { shouldDirty: true });
    } else {
      form.setValue(field, [], { shouldDirty: true });
    }
    form.clearErrors(field);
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

      <FormRadio
        name="applicableMode"
        label={t('thirdPartyPaymentPage.applicableMode')}
        options={[
          { value: '1', label: t('thirdPartyPaymentPage.applicableModeWhite') },
          { value: '2', label: t('thirdPartyPaymentPage.applicableModeBlack') },
        ]}
        description={
          applicableMode === '2'
            ? t('thirdPartyPaymentPage.applicableModeBlackTip')
            : t('thirdPartyPaymentPage.applicableModeWhiteTip')
        }
      />

      <FormCheckBoxGroup<DepositChannelFormValues>
        name="applicableTypes"
        valueType="array"
        options={APPLICABLE_TYPE_OPTIONS.map(option => ({
          value: option.value,
          label: t(`thirdPartyPaymentPage.${option.labelKey}`),
        }))}
        onValueChange={(next, prev) => {
          let finalValue = next;
          if (next.includes('1') && !prev.includes('1')) {
            finalValue = ['1'];
          } else if (next.includes('1') && next.length > 1) {
            finalValue = next.filter(item => item !== '1');
          }
          prev.filter(type => !finalValue.includes(type)).forEach(clearTypeField);
          form.clearErrors('applicableTypes');
          return finalValue;
        }}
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
