import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { RrhDialog } from '@/components/common/RrhDialog';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhForm } from '@/components/form/RrhForm';
import { FormInput } from '@/components/form/FormInput';
import { FormInputWithUnit } from '@/components/form/FormInputWithUnit';
import { FormSwitch } from '@/components/form/FormSwitch';
import { FormRadio } from '@/components/form/FormRadio';
import {
  applyInputNormalizer,
  normalizePositiveDecimalInput,
  normalizePositiveDecimalTwoPlacesInput,
  normalizePositiveIntegerInput,
  toOptionalNumber,
} from '@/pages/marketing/shared/formValueUtils';
import {
  quickPaySettingQueryKeys,
  useAddQuickPaySetting,
  useCheckQuickPayDuplicate,
  useEditQuickPaySetting,
} from '@/api/hooks/setting/quickPay';
import type {
  QuickPayFormValues,
  QuickPaySaveParams,
  QuickPaySettingItem,
} from '@/api/hooks/setting/quickPay';

const DECIMAL_2_PATTERN = /^\d+(\.\d{0,2})?$/;
const DECIMAL_4_PATTERN = /^\d+(\.\d{0,4})?$/;
const INTEGER_PATTERN = /^\d+$/;

const EMPTY_FORM_VALUES: QuickPayFormValues = {
  platformName: '',
  platformKey: '',
  updateUrl: '',
  sort: '',
  status: '1',
  singleMinDeposit: '',
  singleMaxDeposit: '',
  userDailyDepositAmount: '',
  userDailyDepositCount: '',
  platformDailyDepositAmount: '',
  platformDailyDepositCount: '',
  singleMinWithdraw: '',
  singleMaxWithdraw: '',
  userDailyWithdrawAmount: '',
  userDailyWithdrawCount: '',
  platformDailyWithdrawAmount: '',
  platformDailyWithdrawCount: '',
  commissionMod: '1',
  commissionRate: '',
  minCommission: '',
  maxCommission: '',
  fixCommission: '',
  amountDigits: '',
};

/** 整数/空值 → 表单字符串 */
function toFormString(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}

/**
 * 金额类字段（库表 decimal(16,2)）→ 表单字符串。
 * 后端 BigDecimal 序列化为 JSON 数字后浏览器会丢尾随零（100.00 → 100），
 * 编辑回显按库表精度固定保留 2 位小数，与旧页 th:field 输出一致。
 */
function toAmountFormString(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const num = Number(value);
  return Number.isFinite(num) ? num.toFixed(2) : '';
}

/** 手续费类字段（库表 decimal(16,4)）→ 表单字符串，回显固定保留 4 位小数 */
function toCommissionFormString(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const num = Number(value);
  return Number.isFinite(num) ? num.toFixed(4) : '';
}

/** 后端 Boolean status（兼容历史数据里的 1/0）→ 表单 '1' | '0' */
function toStatusFormValue(status: QuickPaySettingItem['status']): '0' | '1' {
  return status === true || Number(status) === 1 ? '1' : '0';
}

function toFormValues(item: QuickPaySettingItem): QuickPayFormValues {
  return {
    platformName: item.platformName ?? '',
    platformKey: item.platformKey ?? '',
    updateUrl: item.updateUrl ?? '',
    sort: toFormString(item.sort),
    status: toStatusFormValue(item.status),
    singleMinDeposit: toAmountFormString(item.singleMinDeposit),
    singleMaxDeposit: toAmountFormString(item.singleMaxDeposit),
    userDailyDepositAmount: toAmountFormString(item.userDailyDepositAmount),
    userDailyDepositCount: toFormString(item.userDailyDepositCount),
    platformDailyDepositAmount: toAmountFormString(item.platformDailyDepositAmount),
    platformDailyDepositCount: toFormString(item.platformDailyDepositCount),
    singleMinWithdraw: toAmountFormString(item.singleMinWithdraw),
    singleMaxWithdraw: toAmountFormString(item.singleMaxWithdraw),
    userDailyWithdrawAmount: toAmountFormString(item.userDailyWithdrawAmount),
    userDailyWithdrawCount: toFormString(item.userDailyWithdrawCount),
    platformDailyWithdrawAmount: toAmountFormString(item.platformDailyWithdrawAmount),
    platformDailyWithdrawCount: toFormString(item.platformDailyWithdrawCount),
    commissionMod: item.commissionMod === 2 ? '2' : '1',
    commissionRate: toCommissionFormString(item.commissionRate),
    minCommission: toCommissionFormString(item.minCommission),
    maxCommission: toCommissionFormString(item.maxCommission),
    fixCommission: toCommissionFormString(item.fixCommission),
    amountDigits: toFormString(item.amountDigits),
  };
}

/** 支付金额小数位精度：旧页仅允许单个 0-8 数字，其它输入清空 */
function normalizeAmountDigitsInput(value: string): string {
  const matched = value.match(/^[0-8]$/);
  return matched ? matched[0] : '';
}

export const QuickPayDialog = ({
  open: openProp,
  setOpen: onOpenChange,
  mode,
  item,
  trigger,
}: {
  open?: boolean;
  setOpen?: (open: boolean) => void;
  mode: 'add' | 'edit';
  item?: QuickPaySettingItem;
  trigger?: boolean;
}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [openLocal, setOpenLocal] = useState(false);
  const open = openProp ?? openLocal;
  const setOpen = onOpenChange ?? setOpenLocal;

  const { mutateAsync: addQuickPay, isPending: isAddPending } = useAddQuickPaySetting();
  const { mutateAsync: editQuickPay, isPending: isEditPending } = useEditQuickPaySetting();
  const { mutateAsync: checkDuplicate, isPending: isCheckPending } = useCheckQuickPayDuplicate();
  const isPending = isAddPending || isEditPending || isCheckPending;

  const decimalField = useMemo(
    () =>
      z.string().refine(value => value === '' || DECIMAL_2_PATTERN.test(value), {
        message: t('thirdPartyPaymentPage.decimalInvalid'),
      }),
    [t],
  );

  const decimal4Field = useMemo(
    () =>
      z.string().refine(value => value === '' || DECIMAL_4_PATTERN.test(value), {
        message: t('thirdPartyPaymentPage.decimal4Invalid'),
      }),
    [t],
  );

  const integerField = useMemo(
    () =>
      z.string().refine(value => value === '' || INTEGER_PATTERN.test(value), {
        message: t('thirdPartyPaymentPage.integerInvalid'),
      }),
    [t],
  );

  const schema = useMemo(
    () =>
      z
        .object({
          platformName: z
            .string()
            .trim()
            .min(1, t('rules.required', { field: t('thirdPartyPaymentPage.platformName') }))
            .max(20, t('thirdPartyPaymentPage.platformNameMax')),
          platformKey: z
            .string()
            .trim()
            .min(1, t('rules.required', { field: t('thirdPartyPaymentPage.platformKey') })),
          updateUrl: z
            .string()
            .trim()
            .min(1, t('rules.required', { field: t('thirdPartyPaymentPage.updateUrl') })),
          sort: z
            .string()
            .refine(
              value =>
                value === '' ||
                (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 999999999),
              { message: t('thirdPartyPaymentPage.sortInvalid') },
            ),
          status: z.enum(['0', '1']),
          singleMinDeposit: decimalField,
          singleMaxDeposit: decimalField,
          userDailyDepositAmount: decimalField,
          userDailyDepositCount: integerField,
          platformDailyDepositAmount: decimalField,
          platformDailyDepositCount: integerField,
          singleMinWithdraw: decimalField,
          singleMaxWithdraw: decimalField,
          userDailyWithdrawAmount: decimalField,
          userDailyWithdrawCount: integerField,
          platformDailyWithdrawAmount: decimalField,
          platformDailyWithdrawCount: integerField,
          commissionMod: z.enum(['1', '2']),
          commissionRate: decimal4Field,
          minCommission: decimal4Field,
          maxCommission: decimal4Field,
          fixCommission: decimal4Field,
          amountDigits: z.string().refine(value => value === '' || /^[0-8]$/.test(value), {
            message: t('thirdPartyPaymentPage.amountDigitsInvalid'),
          }),
        })
        .superRefine((data, ctx) => {
          if (
            data.singleMinDeposit !== '' &&
            data.singleMaxDeposit !== '' &&
            Number(data.singleMinDeposit) > Number(data.singleMaxDeposit)
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['singleMaxDeposit'],
              message: t('thirdPartyPaymentPage.singleDepositError'),
            });
          }
          if (
            data.singleMinWithdraw !== '' &&
            data.singleMaxWithdraw !== '' &&
            Number(data.singleMinWithdraw) > Number(data.singleMaxWithdraw)
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['singleMaxWithdraw'],
              message: t('thirdPartyPaymentPage.singleWithdrawError'),
            });
          }
          if (
            data.commissionMod === '1' &&
            data.minCommission !== '' &&
            data.maxCommission !== '' &&
            Number(data.minCommission) > Number(data.maxCommission)
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['maxCommission'],
              message: t('thirdPartyPaymentPage.commissionRangeError'),
            });
          }
        }),
    [decimal4Field, decimalField, integerField, t],
  );

  const form = useForm<QuickPayFormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_FORM_VALUES,
  });

  const commissionMod = form.watch('commissionMod');
  const prevCommissionModRef = useRef<QuickPayFormValues['commissionMod']>('1');

  // 打开弹窗时回填：编辑用列表行数据（列表 SQL 已返回全字段），新增用空表单
  useEffect(() => {
    if (!open) return;
    const nextValues = mode === 'edit' && item ? toFormValues(item) : { ...EMPTY_FORM_VALUES };
    form.reset(nextValues);
    prevCommissionModRef.current = nextValues.commissionMod;
  }, [open, mode, item, form]);

  // 切换手续费模式时清空另一模式字段（对齐旧页 modChange）
  useEffect(() => {
    if (prevCommissionModRef.current === commissionMod) return;
    prevCommissionModRef.current = commissionMod;
    if (commissionMod === '1') {
      form.setValue('fixCommission', '');
    } else {
      form.setValue('commissionRate', '');
      form.setValue('minCommission', '');
      form.setValue('maxCommission', '');
    }
  }, [commissionMod, form]);

  const onClose = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      form.reset({ ...EMPTY_FORM_VALUES });
      prevCommissionModRef.current = '1';
    }
  };

  const onSubmit = async (data: QuickPayFormValues) => {
    try {
      // 平台名称 / 平台key 唯一性预校验（复用 list 接口，见 api.ts 头注）
      const duplicate = await checkDuplicate({
        platformName: data.platformName,
        platformKey: data.platformKey,
        excludeId: mode === 'edit' ? item?.id : undefined,
      });
      let hasDuplicate = false;
      if (duplicate.nameDuplicate) {
        form.setError('platformName', {
          type: 'manual',
          message: t('thirdPartyPaymentPage.nameRepeat'),
        });
        hasDuplicate = true;
      }
      if (duplicate.keyDuplicate) {
        form.setError('platformKey', {
          type: 'manual',
          message: t('thirdPartyPaymentPage.keyRepeat'),
        });
        hasDuplicate = true;
      }
      if (hasDuplicate) return;

      const isRateMode = data.commissionMod === '1';
      const params: QuickPaySaveParams = {
        ...(mode === 'edit' && item ? { id: item.id } : {}),
        platformName: data.platformName,
        platformKey: data.platformKey,
        updateUrl: data.updateUrl,
        sort: toOptionalNumber(data.sort),
        status: data.status === '1' ? 1 : 0,
        singleMinDeposit: toOptionalNumber(data.singleMinDeposit),
        singleMaxDeposit: toOptionalNumber(data.singleMaxDeposit),
        userDailyDepositAmount: toOptionalNumber(data.userDailyDepositAmount),
        userDailyDepositCount: toOptionalNumber(data.userDailyDepositCount),
        platformDailyDepositAmount: toOptionalNumber(data.platformDailyDepositAmount),
        platformDailyDepositCount: toOptionalNumber(data.platformDailyDepositCount),
        singleMinWithdraw: toOptionalNumber(data.singleMinWithdraw),
        singleMaxWithdraw: toOptionalNumber(data.singleMaxWithdraw),
        userDailyWithdrawAmount: toOptionalNumber(data.userDailyWithdrawAmount),
        userDailyWithdrawCount: toOptionalNumber(data.userDailyWithdrawCount),
        platformDailyWithdrawAmount: toOptionalNumber(data.platformDailyWithdrawAmount),
        platformDailyWithdrawCount: toOptionalNumber(data.platformDailyWithdrawCount),
        commissionMod: Number(data.commissionMod),
        ...(isRateMode
          ? {
              commissionRate: toOptionalNumber(data.commissionRate),
              minCommission: toOptionalNumber(data.minCommission),
              maxCommission: toOptionalNumber(data.maxCommission),
            }
          : {
              fixCommission: toOptionalNumber(data.fixCommission),
            }),
        amountDigits: toOptionalNumber(data.amountDigits),
      };

      const res = mode === 'add' ? await addQuickPay(params) : await editQuickPay(params);
      if (res.code === 0) {
        toast.success(t('common.success'));
        await queryClient.invalidateQueries({ queryKey: quickPaySettingQueryKeys.all });
        onClose(false);
      } else {
        toast.error(res.msg || t('common.AnErrorOccurred'));
      }
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  const decimalInputProps = {
    onInput: (event: FormEvent<HTMLInputElement>) =>
      applyInputNormalizer(event.currentTarget, normalizePositiveDecimalTwoPlacesInput),
  };

  const decimal4InputProps = {
    onInput: (event: FormEvent<HTMLInputElement>) =>
      applyInputNormalizer(event.currentTarget, value => normalizePositiveDecimalInput(value, 4)),
  };

  const integerInputProps = {
    onInput: (event: FormEvent<HTMLInputElement>) =>
      applyInputNormalizer(event.currentTarget, normalizePositiveIntegerInput),
  };

  return (
    <RrhDialog
      title={
        mode === 'add' ? t('thirdPartyPaymentPage.addTitle') : t('thirdPartyPaymentPage.editTitle')
      }
      trigger={
        mode === 'add' && trigger ? (
          <RrhButton type="button" Icon={<Plus className="size-3.5" />}>
            {t('common.add')}
          </RrhButton>
        ) : null
      }
      isConfirmDisabled={isPending}
      open={open}
      onOpenChange={onClose}
      onCancel={() => onClose(false)}
      onConfirm={form.handleSubmit(onSubmit)}
      variant="large"
      type="submit"
      formLoading={isPending}
    >
      <RrhForm form={form} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5">
        {/* 平台信息 */}
        <section className="space-y-4">
          <div className="text-sm font-medium">{t('thirdPartyPaymentPage.platformInfo')}</div>
          <div className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
            <FormInput
              name="platformName"
              label={t('thirdPartyPaymentPage.platformName')}
              placeholder={t('thirdPartyPaymentPage.platformNamePlaceholder')}
              maxLength={20}
            />
            <FormInput
              name="platformKey"
              label={t('thirdPartyPaymentPage.platformKey')}
              placeholder={t('thirdPartyPaymentPage.platformKeyPlaceholder')}
            />
            <FormInput
              name="updateUrl"
              label={t('thirdPartyPaymentPage.updateUrl')}
              placeholder={t('thirdPartyPaymentPage.updateUrlPlaceholder')}
            />
            <FormInput
              name="sort"
              label={t('thirdPartyPaymentPage.sort')}
              placeholder={t('thirdPartyPaymentPage.sortPlaceholder')}
              {...integerInputProps}
            />
            <FormSwitch name="status" label={t('table.status')} />
          </div>
        </section>

        {/* 入金限制 */}
        <section className="space-y-4 rounded-md border p-4">
          <div>
            <div className="text-sm font-medium">{t('thirdPartyPaymentPage.depositTitle')}</div>
            <div className="text-muted-foreground mt-1 text-xs">
              {t('thirdPartyPaymentPage.depositTip')}
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-sm">{t('thirdPartyPaymentPage.singleDepositLimit')}</div>
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <FormInputWithUnit
                  name="singleMinDeposit"
                  unit="USD"
                  placeholder={t('thirdPartyPaymentPage.minAmount')}
                  {...decimalInputProps}
                />
              </div>
              <span className="text-muted-foreground pt-2.5">-</span>
              <div className="flex-1">
                <FormInputWithUnit
                  name="singleMaxDeposit"
                  unit="USD"
                  placeholder={t('thirdPartyPaymentPage.maxAmount')}
                  {...decimalInputProps}
                />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
            <div className="text-sm font-medium md:col-span-2">
              {t('thirdPartyPaymentPage.depositUser')}
            </div>
            <FormInputWithUnit
              name="userDailyDepositAmount"
              label={t('thirdPartyPaymentPage.depositAmount')}
              unit="USD"
              placeholder={t('thirdPartyPaymentPage.amountPlaceholder')}
              {...decimalInputProps}
            />
            <FormInputWithUnit
              name="userDailyDepositCount"
              label={t('thirdPartyPaymentPage.depositCount')}
              unit={t('thirdPartyPaymentPage.unitCount')}
              placeholder={t('thirdPartyPaymentPage.countPlaceholder')}
              {...integerInputProps}
            />
            <div className="text-sm font-medium md:col-span-2">
              {t('thirdPartyPaymentPage.depositPlatform')}
            </div>
            <FormInputWithUnit
              name="platformDailyDepositAmount"
              label={t('thirdPartyPaymentPage.depositAmount')}
              unit="USD"
              placeholder={t('thirdPartyPaymentPage.amountPlaceholder')}
              {...decimalInputProps}
            />
            <FormInputWithUnit
              name="platformDailyDepositCount"
              label={t('thirdPartyPaymentPage.depositCount')}
              unit={t('thirdPartyPaymentPage.unitCount')}
              placeholder={t('thirdPartyPaymentPage.countPlaceholder')}
              {...integerInputProps}
            />
          </div>
        </section>

        {/* 出金限制 */}
        <section className="space-y-4 rounded-md border p-4">
          <div>
            <div className="text-sm font-medium">{t('thirdPartyPaymentPage.withdrawTitle')}</div>
            <div className="text-muted-foreground mt-1 text-xs">
              {t('thirdPartyPaymentPage.withdrawTip')}
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-sm">{t('thirdPartyPaymentPage.singleWithdrawLimit')}</div>
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <FormInputWithUnit
                  name="singleMinWithdraw"
                  unit="USD"
                  placeholder={t('thirdPartyPaymentPage.minAmount')}
                  {...decimalInputProps}
                />
              </div>
              <span className="text-muted-foreground pt-2.5">-</span>
              <div className="flex-1">
                <FormInputWithUnit
                  name="singleMaxWithdraw"
                  unit="USD"
                  placeholder={t('thirdPartyPaymentPage.maxAmount')}
                  {...decimalInputProps}
                />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
            <div className="text-sm font-medium md:col-span-2">
              {t('thirdPartyPaymentPage.withdrawUser')}
            </div>
            <FormInputWithUnit
              name="userDailyWithdrawAmount"
              label={t('thirdPartyPaymentPage.withdrawAmount')}
              unit="USD"
              placeholder={t('thirdPartyPaymentPage.amountPlaceholder')}
              {...decimalInputProps}
            />
            <FormInputWithUnit
              name="userDailyWithdrawCount"
              label={t('thirdPartyPaymentPage.withdrawCount')}
              unit={t('thirdPartyPaymentPage.unitCount')}
              placeholder={t('thirdPartyPaymentPage.countPlaceholder')}
              {...integerInputProps}
            />
            <div className="text-sm font-medium md:col-span-2">
              {t('thirdPartyPaymentPage.withdrawPlatform')}
            </div>
            <FormInputWithUnit
              name="platformDailyWithdrawAmount"
              label={t('thirdPartyPaymentPage.withdrawAmount')}
              unit="USD"
              placeholder={t('thirdPartyPaymentPage.amountPlaceholder')}
              {...decimalInputProps}
            />
            <FormInputWithUnit
              name="platformDailyWithdrawCount"
              label={t('thirdPartyPaymentPage.withdrawCount')}
              unit={t('thirdPartyPaymentPage.unitCount')}
              placeholder={t('thirdPartyPaymentPage.countPlaceholder')}
              {...integerInputProps}
            />
          </div>
        </section>

        {/* 手续费及其他设置 */}
        <section className="space-y-4 rounded-md border p-4">
          <div>
            <div className="text-sm font-medium">{t('thirdPartyPaymentPage.commissionOther')}</div>
            <div className="text-muted-foreground mt-1 text-xs">
              {t('thirdPartyPaymentPage.commissionOtherTip')}
            </div>
          </div>
          <FormRadio
            name="commissionMod"
            label={t('thirdPartyPaymentPage.commissionMod')}
            options={[
              { value: '1', label: t('thirdPartyPaymentPage.commissionModeRate') },
              { value: '2', label: t('thirdPartyPaymentPage.commissionModeFixed') },
            ]}
          />
          {commissionMod === '1' ? (
            <div className="space-y-4">
              <FormInputWithUnit
                name="commissionRate"
                label={t('thirdPartyPaymentPage.commissionRate')}
                unit="%"
                placeholder={t('thirdPartyPaymentPage.commissionRatePlaceholder')}
                {...decimal4InputProps}
              />
              <div className="space-y-2">
                <div className="text-sm">{t('thirdPartyPaymentPage.commissionRange')}</div>
                <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
                  <FormInput
                    name="minCommission"
                    label={t('thirdPartyPaymentPage.minCommission')}
                    placeholder={t('thirdPartyPaymentPage.minCommissionPlaceholder')}
                    {...decimal4InputProps}
                  />
                  <FormInput
                    name="maxCommission"
                    label={t('thirdPartyPaymentPage.maxCommission')}
                    placeholder={t('thirdPartyPaymentPage.maxCommissionPlaceholder')}
                    {...decimal4InputProps}
                  />
                </div>
              </div>
            </div>
          ) : (
            <FormInput
              name="fixCommission"
              label={t('thirdPartyPaymentPage.fixCommission')}
              placeholder={t('thirdPartyPaymentPage.fixCommissionPlaceholder')}
              {...decimal4InputProps}
            />
          )}
          <FormInput
            name="amountDigits"
            label={t('thirdPartyPaymentPage.amountDigits')}
            placeholder={t('thirdPartyPaymentPage.amountDigitsPlaceholder')}
            onInput={event => applyInputNormalizer(event.currentTarget, normalizeAmountDigitsInput)}
          />
        </section>
      </RrhForm>
    </RrhDialog>
  );
};
