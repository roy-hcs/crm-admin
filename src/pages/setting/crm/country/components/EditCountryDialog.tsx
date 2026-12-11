import { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import * as z from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { RrhDialog } from '@/components/common/RrhDialog';
import { RrhForm } from '@/components/form/RrhForm';
import { FormInput } from '@/components/form/FormInput';
import { FormSwitch } from '@/components/form/FormSwitch';
import { useEditCountry } from '@/api/hooks/setting/country/api';
import type { CountryFormValues, CountryItem } from '@/api/hooks/setting/country/types';
import { normalizePositiveIntegerInput } from '@/pages/marketing/shared/formValueUtils';

/**
 * 修改国家弹窗
 * 对齐旧页 `system/crmCountry/edit.html`：
 * - 国家名只读展示（后端实体 countryName，编辑页不允许改）
 * - 状态开关（后端 status:Boolean；FormSwitch 用 '1'/'0' 承载）
 * - 排序正整数（旧页 type=number min=1，onkeyup 拦截非 [1-9]\d{0,8}）
 * - 提交 POST /system/country/edit
 */
export const EditCountryDialog = ({
  open,
  setOpen,
  item,
  onSuccess,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  item?: CountryItem;
  onSuccess?: () => void;
}) => {
  const { t } = useTranslation();
  const { mutateAsync: editCountry, isPending } = useEditCountry();

  const schema = useMemo(
    () =>
      z.object({
        id: z.number(),
        countryName: z.string(),
        status: z.enum(['1', '0']),
        sort: z
          .string()
          .min(1, t('rules.required', { field: t('countryPage.sort') }))
          .regex(/^[1-9]\d{0,8}$/, t('countryPage.sortInvalid')),
      }),
    [t],
  );

  const form = useForm<CountryFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { id: 0, countryName: '', status: '1', sort: '1' },
  });

  useEffect(() => {
    if (!open || !item) return;
    form.reset({
      id: item.id,
      countryName: item.countryName ?? '',
      status: item.status ? '1' : '0',
      sort: String(item.sort ?? 1),
    });
  }, [open, item, form]);

  const onClose = useCallback(() => {
    setOpen(false);
    form.reset();
  }, [setOpen, form]);

  const onSubmit = useCallback(
    async (values: CountryFormValues) => {
      try {
        const res = await editCountry(values);
        // edit 走 apiFormPost：HTTP 200 + code≠0（如脏 id 更新 0 行）不抛错，必须判 code，
        // 否则会误报成功并关窗（对齐仓内表单弹窗先例）
        if (res.code !== 0) {
          toast.error(res.msg || t('common.AnErrorOccurred'));
          return;
        }
        toast.success(t('common.success'));
        onClose();
        onSuccess?.();
      } catch {
        toast.error(t('common.AnErrorOccurred'));
      }
    },
    [editCountry, onClose, onSuccess, t],
  );

  return (
    <RrhDialog
      title={t('countryPage.editCountry')}
      open={open}
      onOpenChange={next => !next && onClose()}
      onCancel={onClose}
      onConfirm={form.handleSubmit(onSubmit)}
      isConfirmDisabled={isPending}
      formLoading={isPending}
      type="submit"
      variant="default"
    >
      <RrhForm form={form} onSubmit={form.handleSubmit(onSubmit)}>
        <div className="grid gap-5">
          <FormInput
            name="countryName"
            label={t('countryPage.countryName')}
            placeholder=""
            disabled
          />
          <FormSwitch name="status" label={t('countryPage.status')} />
          <FormInput
            name="sort"
            label={t('countryPage.sort')}
            placeholder={t('countryPage.sortPlaceholder')}
            inputMode="numeric"
            onChange={event => {
              const normalized = normalizePositiveIntegerInput(event.target.value);
              form.setValue('sort', normalized, { shouldValidate: true });
            }}
          />
        </div>
      </RrhForm>
    </RrhDialog>
  );
};
