import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { RefreshCcw, Search } from 'lucide-react';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhForm } from '@/components/form/RrhForm';
import { FormInput } from '@/components/form/FormInput';
import { FormSelect } from '@/components/form/FormSelect';
import { EMPTY_MATERIAL_FILTER, type MaterialFilterValues } from '../materialUtils';

/**
 * 推广素材筛选抽屉表单。
 * 字段与旧页 `promotional_materials.html` 搜索区一致：素材名称 / 分类 / 状态 / 尺寸。
 */
export const MaterialFilterDrawer = ({
  values,
  onSubmit,
  onReset,
  loading = false,
}: {
  values: MaterialFilterValues;
  onSubmit: (values: MaterialFilterValues) => void;
  onReset: () => void;
  loading?: boolean;
}) => {
  const { t } = useTranslation();
  const form = useForm<MaterialFilterValues>({ defaultValues: values });

  useEffect(() => {
    form.reset(values);
  }, [values, form]);

  const categoryOptions = useMemo(
    () =>
      (['1', '2', '3', '4', '5'] as const).map(value => ({
        value,
        label: t(`promotionalMaterialPage.category${value}`),
      })),
    [t],
  );

  const statusOptions = useMemo(
    () =>
      (['1', '2', '3'] as const).map(value => ({
        value,
        label: t(`promotionalMaterialPage.status${value}`),
      })),
    [t],
  );

  const sizeOptions = useMemo(
    () =>
      (['1', '2', '3', '4', '5'] as const).map(value => ({
        value,
        label: t(`promotionalMaterialPage.size${value}`),
      })),
    [t],
  );

  const handleReset = () => {
    form.reset(EMPTY_MATERIAL_FILTER);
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
        name="name"
        label={t('promotionalMaterialPage.name')}
        placeholder={t('promotionalMaterialPage.namePlaceholder')}
        data-testid="promotional-material-name-input"
      />
      <div data-testid="promotional-material-category-select">
        <FormSelect
          name="category"
          label={t('promotionalMaterialPage.category')}
          options={categoryOptions}
          placeholder={t('common.pleaseSelect')}
          showRowValue={false}
        />
      </div>
      <div data-testid="promotional-material-status-select">
        <FormSelect
          name="status"
          label={t('promotionalMaterialPage.status')}
          options={statusOptions}
          placeholder={t('common.pleaseSelect')}
          showRowValue={false}
        />
      </div>
      <div data-testid="promotional-material-type-select">
        <FormSelect
          name="type"
          label={t('promotionalMaterialPage.size')}
          options={sizeOptions}
          placeholder={t('common.pleaseSelect')}
          showRowValue={false}
        />
      </div>

      <div className="bg-background absolute inset-x-0 bottom-0 flex justify-end gap-4 p-4">
        <RrhButton
          type="reset"
          variant="outline"
          data-testid="promotional-material-reset-button"
          onClick={handleReset}
        >
          <RefreshCcw className="size-3.5" />
          <span>{t('common.Reset')}</span>
        </RrhButton>
        <RrhButton type="submit" loading={loading} data-testid="promotional-material-search-button">
          <Search className="size-3.5" />
          <span>{t('common.Search')}</span>
        </RrhButton>
      </div>
    </RrhForm>
  );
};
