import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { RefreshCcw, Search } from 'lucide-react';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhForm } from '@/components/form/RrhForm';
import { FormInput } from '@/components/form/FormInput';
import { FormSelect } from '@/components/form/FormSelect';
import {
  BLACKLIST_FILTER_ALL,
  BLACKLIST_SOURCE_CODES,
  BLACKLIST_TYPE_CODES,
  EMPTY_BLACKLIST_FILTER,
  type BlacklistFilterValues,
} from '../blacklistUtils';

/**
 * 黑名单列表筛选抽屉表单。
 * 字段与旧页 `blacklist.html` 搜索区一致：关键词 / 类型 / 来源。
 */
export const BlacklistFilterDrawer = ({
  values,
  onSubmit,
  onReset,
  loading = false,
}: {
  values: BlacklistFilterValues;
  onSubmit: (values: BlacklistFilterValues) => void;
  onReset: () => void;
  loading?: boolean;
}) => {
  const { t } = useTranslation();
  const form = useForm<BlacklistFilterValues>({ defaultValues: values });

  useEffect(() => {
    form.reset(values);
  }, [values, form]);

  const typeOptions = useMemo(
    () => [
      { value: BLACKLIST_FILTER_ALL, label: t('blacklistPage.search.typeAll') },
      ...BLACKLIST_TYPE_CODES.map(code => ({
        value: String(code),
        label: t(`blacklistPage.type.${code}`),
      })),
    ],
    [t],
  );

  const sourceOptions = useMemo(
    () => [
      { value: BLACKLIST_FILTER_ALL, label: t('blacklistPage.search.sourceAll') },
      ...BLACKLIST_SOURCE_CODES.map(code => ({
        value: String(code),
        label: t(`blacklistPage.source.${code}`),
      })),
    ],
    [t],
  );

  const handleReset = () => {
    form.reset(EMPTY_BLACKLIST_FILTER);
    onReset();
  };

  return (
    <RrhForm
      form={form}
      onSubmit={form.handleSubmit(onSubmit)}
      onReset={handleReset}
      onKeyDown={e => {
        if (e.key === 'Enter' && !e.shiftKey) {
          if (e.target instanceof HTMLTextAreaElement) return;
          e.preventDefault();
          form.handleSubmit(onSubmit)();
        }
      }}
      className="flex flex-col gap-4 overflow-auto px-4 pt-4 pb-20 md:px-12 md:pt-12"
    >
      <FormInput
        name="keyword"
        label={t('blacklistPage.search.keyword')}
        placeholder={t('blacklistPage.search.keywordPlaceholder')}
        data-testid="blacklist-filter-keyword-input"
      />
      <div data-testid="blacklist-filter-type-select">
        <FormSelect
          name="btype"
          label={t('blacklistPage.col.type')}
          options={typeOptions}
          placeholder={t('common.pleaseSelect')}
          showRowValue={false}
        />
      </div>
      <div data-testid="blacklist-filter-source-select">
        <FormSelect
          name="source"
          label={t('blacklistPage.col.source')}
          options={sourceOptions}
          placeholder={t('common.pleaseSelect')}
          showRowValue={false}
        />
      </div>

      <div className="bg-background absolute inset-x-0 bottom-0 flex justify-end gap-4 p-4">
        <RrhButton
          type="reset"
          variant="outline"
          data-testid="blacklist-filter-reset-button"
          onClick={handleReset}
        >
          <RefreshCcw className="size-3.5" />
          <span>{t('common.Reset')}</span>
        </RrhButton>
        <RrhButton type="submit" loading={loading} data-testid="blacklist-filter-search-button">
          <Search className="size-3.5" />
          <span>{t('common.Search')}</span>
        </RrhButton>
      </div>
    </RrhForm>
  );
};
