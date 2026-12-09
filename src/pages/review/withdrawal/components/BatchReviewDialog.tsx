import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import * as z from 'zod';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDialog } from '@/components/common/RrhDialog';
import { RrhForm } from '@/components/form/RrhForm';
import { LabelItem } from '@/components/common/LabelItem';
import { RrhRadioGroup } from '@/components/common/RrhRadioGroup';
import { RrhTextarea } from '@/components/common/RrhTextarea';
import { useBatchVerifyWithdraw } from '@/api/hooks/review/review';
import { classifyBatchResults, BatchSummary } from './batchReview';

type FormValues = {
  status: string;
  remark?: string;
};

export const BatchReviewDialog = ({
  onSuccess,
  open,
  setOpen,
  ids,
}: {
  onSuccess?: () => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  ids: string[];
}) => {
  const { t } = useTranslation();

  const schema = useMemo(
    () =>
      z
        .object({
          status: z.string(),
          remark: z.string().optional(),
        })
        .refine(data => data.status !== '0' || !!data.remark?.trim(), {
          message: t('rules.required', { field: t('table.remarks') }),
          path: ['remark'],
        }),
    [t],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      status: '1',
      remark: '',
    },
  });
  const { mutateAsync: batchVerifyAsync, isPending } = useBatchVerifyWithdraw();
  // 批量汇总：对齐旧版 batchAudit.html——分类计数（命中黑名单计入失败、不自动重试），全部返回后弹汇总
  const [summary, setSummary] = useState<BatchSummary | null>(null);

  const onSubmit = async (data: FormValues) => {
    try {
      const params = ids.map(id => ({
        id,
        status: data.status,
        remark: data.remark,
      }));

      const settledResults = await Promise.allSettled(params.map(param => batchVerifyAsync(param)));
      setSummary(classifyBatchResults(settledResults));
    } catch (error) {
      console.error('Error submitting form:', error);
    }
  };

  const closeSummary = () => {
    const { success } = summary || { success: 0 };
    setSummary(null);
    if (success > 0) {
      form.reset({
        status: '1',
        remark: '',
      });
      onSuccess?.();
      setOpen(false);
    }
  };

  const onCancel = () => {
    form.reset({
      status: '1',
      remark: '',
    });
    setOpen(false);
  };

  return (
    <RrhDialog
      title={t('table.batchAudit')}
      open={open}
      onOpenChange={setOpen}
      footerShow={false}
      variant="small"
      formLoading={isPending}
    >
      <RrhForm form={form} onSubmit={form.handleSubmit(onSubmit)} className="grid gap-y-6">
        <div className="text-foreground text-sm leading-5 font-medium">
          {t('netBonusRewardRecords.selectedRecords', {
            count: ids.length,
          })}
        </div>
        <div>
          <FormField
            name="status"
            render={({ field }) => (
              <LabelItem
                label={t('table.reviewStatus')}
                ContentDom={
                  <RrhRadioGroup
                    value={field.value || '1'}
                    onValueChange={v => {
                      field.onChange(v);
                    }}
                    labelClassName="font-medium"
                    radioItems={[
                      {
                        value: '1',
                        label: t('common.verifyStatus.approved'),
                      },
                      {
                        value: '0',
                        label: t('common.verifyStatus.rejected'),
                      },
                    ]}
                  />
                }
              />
            )}
          />

          <FormField
            name="remark"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('table.remarks')}</FormLabel>
                <FormControl className="shrink-0 basis-9/12">
                  <RrhTextarea
                    value={field.value}
                    onChange={field.onChange}
                    className="border-input w-full rounded-lg border px-3 py-1 text-sm"
                    placeholder={t('review.reviewRemarksPlaceholder')}
                    maxLength={500}
                  />
                </FormControl>
                <FormMessage className="text-end" />
              </FormItem>
            )}
          />
        </div>

        <div className="col-span-full -mx-6 flex justify-end px-6 py-6 sm:pb-0">
          <div className="flex justify-end gap-4">
            <RrhButton variant="outline" type="button" className="px-4 py-2" onClick={onCancel}>
              {t('common.Cancel')}
            </RrhButton>
            <RrhButton type="submit" className="px-4 py-2" disabled={isPending}>
              {t('common.Confirm')}
            </RrhButton>
          </div>
        </div>
      </RrhForm>

      {/* 批量审核汇总：分类计数展示（旧版口径：命中黑名单计入失败，只报条数不逐条展示，避免敏感命中值集中暴露） */}
      <RrhDialog
        title={t('withdrawalReview.batchSummaryTitle')}
        open={!!summary}
        onOpenChange={open => {
          if (!open) {
            closeSummary();
          }
        }}
        variant="small"
        cancelShow={false}
        confirmText={t('common.Confirm')}
        onConfirm={closeSummary}
      >
        <div className="text-foreground flex flex-col gap-2 text-sm leading-5">
          <div className="text-[#006400]">
            {t('withdrawalReview.batchSummarySuccess', { count: summary?.success ?? 0 })}
          </div>
          {(summary?.hit ?? 0) + (summary?.otherFail ?? 0) > 0 && (
            <div className="text-[#dc143c]">
              {t('withdrawalReview.batchSummaryFailed', {
                count: (summary?.hit ?? 0) + (summary?.otherFail ?? 0),
              })}
            </div>
          )}
          {!!summary?.hit && (
            <div className="ps-4 text-[#dc143c]">
              {t('withdrawalReview.batchSummaryHit', { count: summary.hit })}
            </div>
          )}
          {!!summary?.otherFail && (
            <div className="ps-4 text-[#dc143c]">
              {t('withdrawalReview.batchSummaryOtherFail', { count: summary.otherFail })}
            </div>
          )}
        </div>
      </RrhDialog>
    </RrhDialog>
  );
};
