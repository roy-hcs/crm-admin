import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';
import { AlertTriangle } from 'lucide-react';
import { RrhDialog } from '@/components/common/RrhDialog';
import { RrhForm } from '@/components/form/RrhForm';
import { FormInput } from '@/components/form/FormInput';
import { RrhButton } from '@/components/common/RrhButton';
import {
  applyInputNormalizer,
  normalizePositiveDecimalInput,
  normalizePositiveIntegerInput,
} from '@/pages/marketing/shared/formValueUtils';
import {
  APPLICABLE_TYPE_VALUE_FIELDS,
  fromListItem,
  normalizeApplicableUserSettings,
  toIdList,
  useAddPersonalizedRate,
  useEditPersonalizedRate,
  type PersonalizedRateItem,
} from '@/api/hooks/setting/personalizedRate';
import type { BaseOption } from '@/components/common/RrhMultiSelect';
import { CurrencyPairSelect } from './CurrencyPairSelect';
import { ApplicableUserFields } from './ApplicableUserFields';
import { EMPTY_RATE_FORM, toRateFormValues, type PersonalizedRateFormSchema } from './formSchema';

/** 汇率输入：最多 5 位小数（旧页 `onkeyup` 正则 + 后端 BigDecimal(10,5) 口径） */
const RATE_PATTERN = /^\d+(\.\d{1,5})?$/;

export const PersonalizedRateDialog = ({
  open,
  setOpen,
  mode,
  item,
  onSuccess,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  mode: 'add' | 'edit';
  item?: PersonalizedRateItem;
  onSuccess?: () => void;
}) => {
  const { t } = useTranslation();
  const { mutateAsync: addRate, isPending: isAdding } = useAddPersonalizedRate();
  const { mutateAsync: editRate, isPending: isEditing } = useEditPersonalizedRate();

  const [pair, setPair] = useState<{ sCurrency: string; tCurrency: string }>({
    sCurrency: '',
    tCurrency: '',
  });
  const [wipeConfirming, setWipeConfirming] = useState(false);
  const [wipeConfirmed, setWipeConfirmed] = useState(false);

  /**
   * 编辑态回显判定（后端 CAP-32170 起 `/list` 每行带回聚合后的 `applicableUserSettings`）。
   *
   * 回显正常时不做任何提示。两种退化情形仍要走「保存会覆盖原配置」的提示 + 提交前二次确认：
   *   ① 拿不到配置（老环境、或该行本来没配过）→ 表单是空的，直接保存会把原配置清掉；
   *   ② 原配置是 `applicableTypes=[1]`（不限）→ 本页不提供「不限」，用户只要勾任何一个类型，
   *      生效范围就从「全部用户」收窄成一部分，属于会静默改变资金口径的操作。
   */
  const echoedSettings = useMemo(
    () => normalizeApplicableUserSettings(item?.applicableUserSettings),
    [item],
  );
  const hasEchoedSettings = !!echoedSettings;
  const hasAllScope = toIdList(echoedSettings?.applicableTypes).includes('1');
  const needsWipeConfirm = mode === 'edit' && !!item && (!hasEchoedSettings || hasAllScope);

  const schema = useMemo(
    () =>
      z
        .object({
          exchangeRateId: z
            .string()
            .min(1, t('exchangeRateSettingPage.personalized.currencyPairRequired')),
          sort: z
            .string()
            .min(1, t('exchangeRateSettingPage.personalized.sortRequired'))
            .regex(/^\d+$/, t('exchangeRateSettingPage.personalized.sortInvalid')),
          inRate: z
            .string()
            .min(1, t('exchangeRateSettingPage.personalized.inRateRequired'))
            .regex(RATE_PATTERN, t('exchangeRateSettingPage.personalized.rateInvalid')),
          outRate: z
            .string()
            .min(1, t('exchangeRateSettingPage.personalized.outRateRequired'))
            .regex(RATE_PATTERN, t('exchangeRateSettingPage.personalized.rateInvalid')),
          applicableTypes: z
            .array(z.string())
            .min(1, t('exchangeRateSettingPage.personalized.applicableUserRequired')),
          roles: z.array(z.string()),
          tags: z.array(z.string()),
          countryId: z.string(),
          userIds: z.array(z.string()),
          userSubIds: z.array(z.string()),
          agentSubIds: z.array(z.string()),
        })
        .superRefine((data, ctx) => {
          // 勾了类型必须选值。6 类**一次性全报**：旧页是提交后逐项 alert，
          // 勾满 6 类要来回点 6 次；这里每类各挂一条错误，一次就能看到全部待填项。
          for (const field of APPLICABLE_TYPE_VALUE_FIELDS) {
            if (!data.applicableTypes.includes(field.type)) continue;
            const empty =
              field.key === 'countryId' ? !data.countryId.trim() : data[field.key].length === 0;
            if (!empty) continue;
            ctx.addIssue({
              code: 'custom',
              path: [field.key],
              message: t('exchangeRateSettingPage.personalized.typeValueRequired', {
                type: t(`exchangeRateSettingPage.personalized.${field.labelKey}`),
              }),
            });
          }
        }),
    [t],
  );

  const form = useForm<PersonalizedRateFormSchema>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_RATE_FORM,
  });

  /** 回显时把已存 id 作为选项标签（后端只回 id，没有 id→名称解析接口，见交付清单） */
  const initialOptions = useMemo<Partial<Record<string, BaseOption[]>>>(() => {
    const settings = echoedSettings;
    if (!settings) return {};
    const toOptions = (ids?: Array<string | number> | null): BaseOption[] =>
      (ids ?? []).map(id => ({ value: String(id), label: String(id) }));
    return {
      roles: toOptions(settings.roles),
      tags: toOptions(settings.tags),
      userIds: toOptions(settings.userIds),
      userSubIds: toOptions(settings.userSubIds),
      agentSubIds: toOptions(settings.agentSubIds),
      countryId: settings.countryId
        ? [{ value: settings.countryId, label: settings.countryId }]
        : [],
    };
  }, [echoedSettings]);

  useEffect(() => {
    if (!open) return;
    setWipeConfirming(false);
    setWipeConfirmed(false);
    if (mode === 'edit' && item) {
      const values = fromListItem(item);
      setPair({ sCurrency: values.sCurrency, tCurrency: values.tCurrency });
      form.reset({
        exchangeRateId: values.exchangeRateId,
        sort: values.sort,
        inRate: values.inRate,
        outRate: values.outRate,
        applicableTypes: values.applicableUserSettings.applicableTypes,
        roles: values.applicableUserSettings.roles,
        tags: values.applicableUserSettings.tags,
        countryId: values.applicableUserSettings.countryId,
        userIds: values.applicableUserSettings.userIds,
        userSubIds: values.applicableUserSettings.userSubIds,
        agentSubIds: values.applicableUserSettings.agentSubIds,
      });
      return;
    }
    setPair({ sCurrency: '', tCurrency: '' });
    form.reset(EMPTY_RATE_FORM);
  }, [open, mode, item, form]);

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) {
      form.reset(EMPTY_RATE_FORM);
      setPair({ sCurrency: '', tCurrency: '' });
      setWipeConfirming(false);
      setWipeConfirmed(false);
    }
  };

  const submit = async (values: PersonalizedRateFormSchema) => {
    const payload = toRateFormValues(values, pair, mode === 'edit' ? String(item?.id ?? '') : '');
    try {
      const res = mode === 'add' ? await addRate(payload) : await editRate(payload);
      if (res?.code === 0) {
        toast.success(t('common.success'));
        close(false);
        onSuccess?.();
        return;
      }
      // 后端错误（排序重复 / 适用用户必填）原样透出，旧页是 alertWarning(result.msg)
      toast.error(res?.msg || t('common.AnErrorOccurred'));
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  const onConfirm = form.handleSubmit(async values => {
    if (needsWipeConfirm && !wipeConfirmed) {
      setWipeConfirming(true);
      return;
    }
    await submit(values);
  });

  /**
   * 覆盖确认后的续跑：直接提交，不再走一次 handleSubmit。
   * 必须这样写——`setWipeConfirmed(true)` 是异步的，若再调 onConfirm 会读到旧的
   * `wipeConfirmed=false`，又弹回确认框（死循环）。校验在上一次 handleSubmit 已通过。
   */
  const onConfirmWipe = async () => {
    setWipeConfirmed(true);
    setWipeConfirming(false);
    await submit(form.getValues());
  };

  const pairLabel = mode === 'edit' && item ? `${pair.sCurrency}/${pair.tCurrency}` : undefined;

  return (
    <RrhDialog
      title={
        mode === 'add'
          ? t('common.addField', { field: t('exchangeRateSettingPage.tabPersonalized') })
          : t('common.modify', { field: t('exchangeRateSettingPage.tabPersonalized') })
      }
      open={open}
      onOpenChange={close}
      onCancel={() => close(false)}
      onConfirm={onConfirm}
      isConfirmDisabled={isAdding || isEditing}
      formLoading={isAdding || isEditing}
      variant="large"
      // 勾满 6 类适用用户后内容接近 900px，默认 large 的 53vh 会挤成一小条反复滚动
      className="!max-h-[85vh]"
      type="submit"
    >
      <RrhForm
        form={form}
        onSubmit={onConfirm}
        // 只保留这一层滚动：外层 DialogContent 负责定高，表单自身不再设 max-h，
        // 否则 max-h-[70vh] > 弹窗可视高度，会出现内外两层滚动条
        className="flex flex-col gap-4 px-1"
      >
        {needsWipeConfirm && (
          <div
            data-testid={
              hasAllScope ? 'personalized-rate-all-scope' : 'personalized-rate-settings-missing'
            }
            className="flex gap-2 rounded-md border border-amber-500 bg-amber-50 p-3 text-xs text-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>
              {hasAllScope
                ? t('exchangeRateSettingPage.personalized.allScopeTip')
                : t('exchangeRateSettingPage.personalized.settingsMissingTip')}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <CurrencyPairSelect<PersonalizedRateFormSchema>
            name="exchangeRateId"
            label={t('exchangeRateSettingPage.personalized.currencyPair')}
            placeholder={t('exchangeRateSettingPage.personalized.currencyPairPlaceholder')}
            displayLabel={pairLabel}
            onPairChange={setPair}
          />
          <FormInput
            name="sort"
            label={t('exchangeRateSettingPage.personalized.sort')}
            placeholder={t('exchangeRateSettingPage.personalized.sortPlaceholder')}
            onInput={event =>
              applyInputNormalizer(event.currentTarget, normalizePositiveIntegerInput)
            }
          />
        </div>

        <ApplicableUserFields initialOptions={initialOptions} />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormInput
            name="inRate"
            label={t('exchangeRateSettingPage.personalized.inRate')}
            placeholder={t('exchangeRateSettingPage.personalized.ratePlaceholder')}
            onInput={event =>
              applyInputNormalizer(event.currentTarget, value =>
                normalizePositiveDecimalInput(value, 5),
              )
            }
          />
          <FormInput
            name="outRate"
            label={t('exchangeRateSettingPage.personalized.outRate')}
            placeholder={t('exchangeRateSettingPage.personalized.ratePlaceholder')}
            onInput={event =>
              applyInputNormalizer(event.currentTarget, value =>
                normalizePositiveDecimalInput(value, 5),
              )
            }
          />
        </div>

        {wipeConfirming && (
          <div
            data-testid="personalized-rate-wipe-confirm"
            className="rounded-md border border-amber-500 bg-amber-50 p-3 text-sm dark:bg-amber-950/30"
          >
            <p className="mb-2 text-amber-700 dark:text-amber-300">
              {t('exchangeRateSettingPage.personalized.wipeConfirmMessage')}
            </p>
            <div className="flex justify-end gap-2">
              <RrhButton
                type="button"
                variant="outline"
                size="sm"
                data-testid="personalized-rate-wipe-cancel"
                onClick={() => setWipeConfirming(false)}
              >
                {t('common.Cancel')}
              </RrhButton>
              <RrhButton
                type="button"
                size="sm"
                data-testid="personalized-rate-wipe-continue"
                onClick={() => void onConfirmWipe()}
              >
                {t('exchangeRateSettingPage.personalized.wipeConfirmContinue')}
              </RrhButton>
            </div>
          </div>
        )}
      </RrhForm>
    </RrhDialog>
  );
};
