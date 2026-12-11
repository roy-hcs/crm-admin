import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { useAddFinanceQuestion, useEditFinanceQuestion } from '@/api/hooks/account/financeQuestion';
import type { FinanceQuestionFormValues } from '@/api/hooks/account/financeQuestion';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDialog } from '@/components/common/RrhDialog';
import { FormInput } from '@/components/form/FormInput';
import { RrhForm } from '@/components/form/RrhForm';

/**
 * 新增/编辑财务安全问题弹窗。
 * 三个「是否」问题后端是自由文本 String，沿用 FormInput 输入，不臆造字典值。
 * 编辑回显来自列表行数据（后端无 JSON 详情端点）。
 * 不设必填校验：旧 add/edit.html 的 validate 规则名是占位的 xxxx，实际无必填；
 * 后端 addSave/editSave 也无字段校验。加必填会拦住 userId 为空的历史行编辑，属行为回归。
 */
export const FinanceQuestionDialog = ({
  mode,
  onSuccess,
  initialValues,
  open: openProp,
  onOpenChange,
}: {
  mode: 'add' | 'edit';
  onSuccess?: () => void;
  initialValues?: FinanceQuestionFormValues;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) => {
  const { t } = useTranslation();
  const [openLocal, setOpenLocal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const open = openProp ?? openLocal;
  const setOpen = onOpenChange ?? setOpenLocal;

  const { mutateAsync: addQuestion } = useAddFinanceQuestion();
  const { mutateAsync: editQuestion } = useEditFinanceQuestion();

  // 五个字段全是自由文本，无必填/格式约束（与旧表单、后端实体一致）
  const schema = z.object({
    id: z.string(),
    userId: z.string(),
    monthsDealExp: z.string(),
    lastDealCounts: z.string(),
    lastOtc: z.string(),
  });

  const form = useForm<FinanceQuestionFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      id: initialValues?.id ?? '',
      userId: initialValues?.userId ?? '',
      monthsDealExp: initialValues?.monthsDealExp ?? '',
      lastDealCounts: initialValues?.lastDealCounts ?? '',
      lastOtc: initialValues?.lastOtc ?? '',
    },
  });

  const onSubmit = async (values: FinanceQuestionFormValues) => {
    try {
      setIsSubmitting(true);
      const params: FinanceQuestionFormValues = {
        id: mode === 'edit' ? (initialValues?.id ?? values.id) : '',
        userId: values.userId.trim(),
        monthsDealExp: values.monthsDealExp?.trim() ?? '',
        lastDealCounts: values.lastDealCounts?.trim() ?? '',
        lastOtc: values.lastOtc?.trim() ?? '',
      };
      const res = mode === 'add' ? await addQuestion(params) : await editQuestion(params);
      // apiFormPost：HTTP 200 + code≠0（如脏 id 更新 0 行）不抛错，必须判 code，否则会误报成功并关窗
      if (res?.code === 0) {
        toast.success(t('common.success'));
        form.reset();
        setOpen(false);
        onSuccess?.();
      } else {
        toast.error(res?.msg ?? t('common.AnErrorOccurred'));
      }
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const onCancel = () => {
    form.reset();
    setOpen(false);
  };

  const onClose = (next: boolean) => {
    setOpen(next);
    if (!next) form.reset();
  };

  return (
    <RrhDialog
      trigger={
        mode === 'add' ? (
          <RrhButton type="button" Icon={<Plus className="size-3.5" />}>
            {t('financeQuestions.add')}
          </RrhButton>
        ) : undefined
      }
      title={mode === 'add' ? t('financeQuestions.add') : t('financeQuestions.edit')}
      isConfirmDisabled={isSubmitting}
      open={open}
      onOpenChange={onClose}
      onCancel={onCancel}
      onConfirm={form.handleSubmit(onSubmit)}
      variant="small"
      type="submit"
      formLoading={isSubmitting}
    >
      <RrhForm form={form} onSubmit={form.handleSubmit(onSubmit)} className="grid gap-y-6">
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
      </RrhForm>
    </RrhDialog>
  );
};
