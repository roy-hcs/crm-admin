import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { RefreshCcw, Search } from 'lucide-react';
import { RrhForm } from '@/components/form/RrhForm';
import { RrhButton } from '@/components/common/RrhButton';
import { FormCrmUserSelect } from '@/components/form/FormCrmUserSelect';
import { FormCrmRoleSelect } from '@/components/form/FormCrmRoleSelect';
import { FormCrmTagMultiSelect } from '@/components/form/FormCrmTagMultiSelect';
import { FormCountrySelect } from '@/components/form/FormCountrySelect';
import { CurrencyPairSelect } from './CurrencyPairSelect';
import { EMPTY_RATE_FILTERS, type PersonalizedRateFilterValues } from './filterTypes';

/**
 * 个性化汇率筛选抽屉内容（旧页 `#formId` 的 7 个 select2）。
 *
 * 布局与交互照 `pamm/agreements/AgreementsForm.tsx`：竖排字段 + 底部吸底「重置 / 搜索」，
 * 由外层 `RrhDrawer`（Funnel 图标触发、桌面右侧滑出）承载。
 *
 * 后端把 `params[userId] / params[agentSubId] / params[tagId] / params[roleId] /
 * params[userSubType] / params[countryId]` 当作「命中任一即算适用」的过滤条件，
 * 空值一律不提交（空串会被后端当成「勾了该类型」，见 api.ts 的说明）。
 */
export const PersonalizedRateFilterForm = ({
  values,
  loading,
  onSubmit,
  onReset,
}: {
  values: PersonalizedRateFilterValues;
  loading: boolean;
  onSubmit: (values: PersonalizedRateFilterValues) => void;
  onReset: () => void;
}) => {
  const { t } = useTranslation();
  const form = useForm<PersonalizedRateFilterValues>({ defaultValues: values });

  const submit = (data: PersonalizedRateFilterValues) => {
    onSubmit({
      exchangeRateId: data.exchangeRateId ?? '',
      userId: data.userId ?? '',
      agentSubId: data.agentSubId ?? '',
      userSubId: data.userSubId ?? '',
      roleId: data.roleId ?? '',
      tagIds: data.tagIds ?? [],
      countryId: data.countryId ?? '',
    });
  };

  const reset = () => {
    form.reset(EMPTY_RATE_FILTERS);
    onReset();
  };

  return (
    <RrhForm
      form={form}
      onSubmit={form.handleSubmit(submit)}
      onReset={reset}
      onKeyDown={e => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          form.handleSubmit(submit)();
        }
      }}
      className="flex flex-col gap-4 overflow-auto px-4 pt-4 pb-20 md:px-12 md:pt-12"
    >
      <CurrencyPairSelect<PersonalizedRateFilterValues>
        name="exchangeRateId"
        label={t('exchangeRateSettingPage.personalized.currencyPair')}
        placeholder={t('common.pleaseSelect')}
      />
      <FormCrmUserSelect<PersonalizedRateFilterValues>
        name="userId"
        label={t('exchangeRateSettingPage.personalized.filterUser')}
        verticalLabel
      />
      <FormCrmUserSelect<PersonalizedRateFilterValues>
        name="agentSubId"
        label={t('exchangeRateSettingPage.personalized.filterAgentSub')}
        verticalLabel
      />
      <FormCrmTagMultiSelect<PersonalizedRateFilterValues>
        name="tagIds"
        label={t('exchangeRateSettingPage.personalized.tags')}
        placeholder={t('common.pleaseSelect')}
        verticalLabel
      />
      <FormCrmRoleSelect<PersonalizedRateFilterValues>
        name="roleId"
        label={t('exchangeRateSettingPage.personalized.filterRole')}
        placeholder={t('common.pleaseSelect')}
        verticalLabel
      />
      <FormCrmUserSelect<PersonalizedRateFilterValues>
        name="userSubId"
        label={t('exchangeRateSettingPage.personalized.filterUserSub')}
        verticalLabel
      />
      <FormCountrySelect<PersonalizedRateFilterValues>
        name="countryId"
        label={t('exchangeRateSettingPage.personalized.filterCountry')}
        placeholder={t('common.pleaseSelect')}
        verticalLabel
      />

      <div className="bg-background absolute inset-x-0 bottom-0 flex justify-end gap-4 p-4">
        <RrhButton type="reset" variant="outline" onClick={reset}>
          <RefreshCcw className="size-3.5" />
          <span>{t('common.Reset')}</span>
        </RrhButton>
        <RrhButton type="submit" loading={loading}>
          <Search className="size-3.5" />
          <span>{t('common.Search')}</span>
        </RrhButton>
      </div>
    </RrhForm>
  );
};
