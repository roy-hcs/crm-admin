import type { Dispatch, SetStateAction } from 'react';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import FormDateRangeInput from '@/components/form/FormDateRangeInput';
import { useForm } from 'react-hook-form';

import { FormInput } from '@/components/form/FormInput';
import { FormMultiSelect } from '@/components/form/FormMultiSelect';
import { RrhButton } from '@/components/common/RrhButton';
import { RefreshCcw, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/lib/utils';
import { RrhForm } from '@/components/form/RrhForm';
import type { SelectOption } from '@/api/types';
import type { TradingAccountSnapshotParams } from './types';

type FilterParams = TradingAccountSnapshotParams['params'];
type CommonParams = Pick<TradingAccountSnapshotParams, 'account'>;

type FormValues = {
  servers: string[];
  account: string;
  triggeringEvent: string[];
  createTime: { from: string; to: string };
  mtTime: { from: string; to: string };
};

interface TransactionAccountSnapshotFormProps {
  setParams: Dispatch<SetStateAction<FilterParams>>;
  setCommonParams: Dispatch<SetStateAction<CommonParams>>;
  reset: () => void;
  params: FilterParams;
  commonParams: CommonParams;
  serverOptions: SelectOption[];
  triggeringEventOptions: SelectOption[];
}

const toArray = (value?: string): string[] =>
  value
    ? value
        .split(',')
        .map(item => item.trim())
        .filter(Boolean)
    : [];

export const TransactionAccountSnapshotForm = ({
  setParams,
  setCommonParams,
  reset,
  params,
  commonParams,
  serverOptions,
  triggeringEventOptions,
}: TransactionAccountSnapshotFormProps) => {
  const { t } = useTranslation();
  const form = useForm<FormValues>({
    defaultValues: {
      servers: toArray(params.servers),
      account: commonParams.account || '',
      triggeringEvent: toArray(params.triggeringEvent),
      createTime: { from: params.createTimeStart || '', to: params.createTimeEnd || '' },
      mtTime: { from: params.mtTimeStart || '', to: params.mtTimeEnd || '' },
    },
  });

  const onSubmit = (data: FormValues) => {
    reset();
    setParams({
      servers: data.servers.join(','),
      triggeringEvent: data.triggeringEvent.join(','),
      createTimeStart: formatDate(data.createTime.from),
      createTimeEnd: formatDate(data.createTime.to),
      mtTimeStart: formatDate(data.mtTime.from),
      mtTimeEnd: formatDate(data.mtTime.to),
    });
    setCommonParams({ account: data.account });
  };
  const onReset = () => {
    reset();
    form.reset();
  };

  const dateRangeField = (name: 'createTime' | 'mtTime', label: string) => (
    <FormField
      name={name}
      render={() => (
        <FormItem className="flex flex-col gap-2 text-sm">
          <FormLabel className="basis-3/12">{label}</FormLabel>
          <FormControl className="basis-9/12">
            <FormDateRangeInput name={name} control={form.control} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <RrhForm
      form={form}
      onSubmit={form.handleSubmit(onSubmit)}
      onReset={onReset}
      className="flex flex-col gap-4 overflow-auto px-4 pt-4 pb-20 md:px-12 md:pt-12"
    >
      <FormMultiSelect
        name="servers"
        label={t('transactionAccountSnapshotPage.serverName')}
        placeholder={t('common.pleaseSelect')}
        showRowValue={false}
        options={serverOptions}
      />
      <FormInput
        name="account"
        label={t('transactionAccountSnapshotPage.account')}
        placeholder={t('common.pleaseInput', {
          field: t('transactionAccountSnapshotPage.account'),
        })}
      />
      <FormMultiSelect
        name="triggeringEvent"
        label={t('transactionAccountSnapshotPage.event')}
        placeholder={t('common.pleaseSelect')}
        showRowValue={false}
        options={triggeringEventOptions}
      />
      {dateRangeField('createTime', t('transactionAccountSnapshotPage.snapshotTime'))}
      {dateRangeField('mtTime', t('transactionAccountSnapshotPage.mtTime'))}
      <div className="bg-background absolute inset-x-0 bottom-0 flex justify-end gap-4 p-4">
        <RrhButton type="reset" variant={'outline'} onClick={onReset}>
          <RefreshCcw className="size-3.5" />
          <span>{t('common.Reset')}</span>
        </RrhButton>
        <RrhButton type="submit">
          <Search className="size-3.5" />
          <span>{t('common.Search')}</span>
        </RrhButton>
      </div>
    </RrhForm>
  );
};
