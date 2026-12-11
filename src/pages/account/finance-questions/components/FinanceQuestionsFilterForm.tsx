import { RefreshCcw, Search } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { RrhButton } from '@/components/common/RrhButton';
import { FormInput } from '@/components/form/FormInput';
import { RrhForm } from '@/components/form/RrhForm';
import type { FinanceQuestionQuery } from '@/api/hooks/account/financeQuestion';

/** 抽屉内筛选表单，四个筛选项与老页 select-list 一一对应 */
export const FinanceQuestionsFilterForm = ({
  params,
  onSubmit,
  onReset,
  loading,
}: {
  params: FinanceQuestionQuery;
  onSubmit: (params: FinanceQuestionQuery) => void;
  onReset: () => void;
  loading: boolean;
}) => {
  const { t } = useTranslation();
  const form = useForm<FinanceQuestionQuery>({
    defaultValues: {
      userId: params.userId ?? '',
      monthsDealExp: params.monthsDealExp ?? '',
      lastDealCounts: params.lastDealCounts ?? '',
      lastOtc: params.lastOtc ?? '',
    },
  });

  return (
    <RrhForm
      form={form}
      onSubmit={form.handleSubmit(values =>
        onSubmit({
          userId: values.userId ?? '',
          monthsDealExp: values.monthsDealExp ?? '',
          lastDealCounts: values.lastDealCounts ?? '',
          lastOtc: values.lastOtc ?? '',
        }),
      )}
      className="flex flex-col gap-4 overflow-auto px-4 pt-4 pb-20 md:px-12 md:pt-12"
    >
      <FormInput
        name="userId"
        label={t('financeQuestions.userId')}
        placeholder={t('common.pleaseInput', { field: t('financeQuestions.userId') })}
      />
      <FormInput
        name="monthsDealExp"
        label={t('financeQuestions.monthsDealExp')}
        placeholder={t('common.pleaseInput', { field: t('financeQuestions.monthsDealExp') })}
      />
      <FormInput
        name="lastDealCounts"
        label={t('financeQuestions.lastDealCounts')}
        placeholder={t('common.pleaseInput', { field: t('financeQuestions.lastDealCounts') })}
      />
      <FormInput
        name="lastOtc"
        label={t('financeQuestions.lastOtc')}
        placeholder={t('common.pleaseInput', { field: t('financeQuestions.lastOtc') })}
      />
      <div className="bg-background absolute inset-x-0 bottom-0 flex justify-end gap-4 p-4">
        <RrhButton
          type="reset"
          variant="outline"
          onClick={() => {
            form.reset({ userId: '', monthsDealExp: '', lastDealCounts: '', lastOtc: '' });
            onReset();
          }}
        >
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
