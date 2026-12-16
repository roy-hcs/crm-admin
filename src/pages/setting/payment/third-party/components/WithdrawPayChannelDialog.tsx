import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm, type ControllerRenderProps, type FieldValues } from 'react-hook-form';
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
import { FormSelect } from '@/components/form/FormSelect';
import { FormRadio } from '@/components/form/FormRadio';
import { FormSwitch } from '@/components/form/FormSwitch';
import { FormMultiSelect } from '@/components/form/FormMultiSelect';
import { FormCrmRoleMultiSelect } from '@/components/form/FormCrmRoleMultiSelect';
import { FormField } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { UploadFile } from '@/components/common/UploadFile';
import { useDictType, useUploadFile } from '@/api/hooks/system/system';
import {
  parseJsonField,
  thirdPartyPaymentQueryKeys,
  useAddThirdPartyPayment,
  useCheckThirdPartyChannelName,
  useEditThirdPartyPayment,
  useThirdPartyCurrencyList,
  useThirdPartyPaymentDetail,
  useWithdrawChannelOptions,
  type AvailableTimeConfig,
  type ChannelConfigOption,
  type ChannelLanguage,
  type SpecificCurrencyCommission,
  type SpecificCurrencyLimit,
  type ThirdPartyPaymentDetail,
  type ThirdPartyPaymentListItem,
  type ThirdPartyPaymentSaveParams,
  type WithdrawChannelFormValues,
} from '@/api/hooks/setting/thirdPartyPayment';
import {
  applyInputNormalizer,
  normalizePositiveDecimalTwoPlacesInput,
} from '@/pages/marketing/shared/formValueUtils';
import { ChannelLanguageSection } from './ChannelLanguageSection';
import { CurrencyLimitSection } from './CurrencyLimitSection';
import { CommissionSection } from './CommissionSection';
import { AvailableTimeSection } from './AvailableTimeSection';
import {
  FORM_PATTERNS,
  createEmptyLanguageRow,
  normalizeAmountDigitsInput,
  normalizeSignedDecimal4Input,
  normalizeUnsignedIntegerInput,
  toAmountFormString,
  toCommissionFormString,
  toFormString,
  toOptionalNumberValue,
  toSortFormString,
  toStatusFormValue,
} from '../utils';

const WITHDRAW_REMARK_MAX = 500;

const EMPTY_FORM_VALUES: WithdrawChannelFormValues = {
  languages: [],
  payJoinType: '0',
  apiUrl: '',
  payChannel: '',
  currency: [],
  channelCategory: [],
  sort: '',
  status: '1',
  logo: '',
  restrictCurrency: '1',
  minDeposit: '',
  maxDeposit: '',
  minWithdraw: '',
  maxWithdraw: '',
  specificCurrencyLimits: [],
  exchangeRateFloat: '',
  commissionMod: '1',
  commissionRate: '',
  minCommission: '',
  maxCommission: '',
  fixCommission: '',
  specificCurrencyCommissions: [],
  timeEnabled: '0',
  availMode: 'daily',
  availStartTime: '08:00',
  availEndTime: '22:00',
  availWeekdays: [],
  needVerify: '0',
  limitSingle: '',
  limitDay: '',
  limitMonth: '',
  roleIds: [],
  amountDigits: '',
};

type LanguageOption = { value: string; label: string };

function buildLanguageRows(
  options: LanguageOption[],
  saved: ChannelLanguage[],
  fallbackName = '',
): WithdrawChannelFormValues['languages'] {
  if (options.length > 0) {
    return options.map(option => {
      const found = saved.find(item => item.language === option.value);
      return {
        id: found?.id ?? null,
        language: option.value,
        languageName: option.label,
        channelName: found?.channelName ?? '',
        remark: found?.remark ?? '',
      };
    });
  }
  if (saved.length > 0) {
    return saved.map(item => ({
      id: item.id ?? null,
      language: item.language,
      languageName: item.languageName ?? item.language,
      channelName: item.channelName ?? '',
      remark: item.remark ?? '',
    }));
  }
  return [createEmptyLanguageRow('zh-CN', '简体中文', fallbackName)];
}

function toWithdrawFormValues(
  item: ThirdPartyPaymentListItem | undefined,
  mode: 'add' | 'edit',
  languageOptions: LanguageOption[],
  detail?: ThirdPartyPaymentDetail | null,
): WithdrawChannelFormValues {
  if (mode !== 'edit' || !item || !detail) {
    return {
      ...EMPTY_FORM_VALUES,
      languages: buildLanguageRows(languageOptions, []),
    };
  }
  const savedLanguages = parseJsonField<ChannelLanguage[]>(detail.languages, []);
  const limits = parseJsonField<SpecificCurrencyLimit[]>(detail.specificCurrencyLimits, []);
  const commissions = parseJsonField<SpecificCurrencyCommission[]>(
    detail.specificCurrencyCommissions,
    [],
  );
  const availableTime = parseJsonField<AvailableTimeConfig | null>(
    detail.availableTimeConfig,
    null,
  );
  const currencyList = (detail.currency ?? '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
  const categoryList = (detail.channelCategory ?? '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);

  return {
    ...EMPTY_FORM_VALUES,
    languages: buildLanguageRows(languageOptions, savedLanguages, detail.channelName ?? ''),
    payJoinType: detail.payJoinType === 2 ? '2' : '0',
    apiUrl: detail.apiUrl ?? '',
    payChannel: detail.payChannel ?? '',
    currency: currencyList,
    channelCategory: categoryList,
    sort: toSortFormString(detail.sort),
    status: toStatusFormValue(detail.status),
    logo: detail.logo && detail.logo !== '-1' ? detail.logo : '',
    restrictCurrency: detail.restrictCurrency === 2 ? '2' : '1',
    minDeposit: '',
    maxDeposit: '',
    minWithdraw: toAmountFormString(detail.minWithdraw),
    maxWithdraw: toAmountFormString(detail.maxWithdraw),
    specificCurrencyLimits: limits.map(row => ({
      currency: row.currency ?? '',
      minDeposit: '',
      maxDeposit: '',
      minWithdraw: toAmountFormString(row.minWithdraw),
      maxWithdraw: toAmountFormString(row.maxWithdraw),
    })),
    exchangeRateFloat:
      detail.exchangeRateFloat === null || detail.exchangeRateFloat === undefined
        ? ''
        : String(detail.exchangeRateFloat),
    commissionMod: detail.commissionMod === 2 ? '2' : '1',
    commissionRate: toCommissionFormString(detail.commissionRate),
    minCommission: toCommissionFormString(detail.minCommission),
    maxCommission: toCommissionFormString(detail.maxCommission),
    fixCommission: toCommissionFormString(detail.fixCommission),
    specificCurrencyCommissions: commissions.map(row => ({
      currency: row.currency ?? '',
      commissionRate: toCommissionFormString(row.commissionRate),
      minCommission: toCommissionFormString(row.minCommission),
      maxCommission: toCommissionFormString(row.maxCommission),
      fixCommission: toCommissionFormString(row.fixCommission),
    })),
    timeEnabled: Number(detail.timeEnabled) === 1 ? '1' : '0',
    availMode: availableTime?.mode === 'weekly' ? 'weekly' : 'daily',
    availStartTime: availableTime?.startTime || '08:00',
    availEndTime: availableTime?.endTime || '22:00',
    availWeekdays: (availableTime?.weekdays ?? []).map(String),
    needVerify: Number(detail.needVerify) === 1 ? '1' : '0',
    limitSingle: toAmountFormString(detail.limitSingle),
    limitDay: toAmountFormString(detail.limitDay),
    limitMonth: toAmountFormString(detail.limitMonth),
    roleIds: (detail.roleIds ?? []).map(String),
    amountDigits: toFormString(detail.amountDigits),
  };
}

/** 依据所选通道生成动态参数初始值（旧页 channelChange；编辑态非 channel 参数留空表示不修改） */
function buildChannelParamValues(
  channel: ChannelConfigOption | undefined,
  mode: 'add' | 'edit',
  savedConfig: Record<string, string>,
): Record<string, string> {
  if (!channel) return {};
  const values: Record<string, string> = {};
  (channel.params || []).forEach(param => {
    if (param.param_name === 'channel') {
      values[param.param_name] = channel.channel;
      return;
    }
    if (mode === 'edit') {
      // 后端出于安全不回显明文（已保存项用 __SAVED__ 标记），输入框留空沿用已保存值
      const saved = savedConfig[param.param_name];
      values[param.param_name] = saved && saved !== '__SAVED__' ? saved : '';
      return;
    }
    values[param.param_name] = param.default_value ?? '';
  });
  return values;
}

export const WithdrawPayChannelDialog = ({
  open: openProp,
  setOpen: onOpenChange,
  mode,
  item,
  trigger,
}: {
  open?: boolean;
  setOpen?: (open: boolean) => void;
  mode: 'add' | 'edit';
  item?: ThirdPartyPaymentListItem;
  trigger?: boolean;
}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [openLocal, setOpenLocal] = useState(false);
  const open = openProp ?? openLocal;
  const setOpen = onOpenChange ?? setOpenLocal;

  const { data: languageDict } = useDictType('sys_language', { enabled: open });
  const { data: categoryDict } = useDictType('sys_channel_category', { enabled: open });
  const { data: currencyListRes } = useThirdPartyCurrencyList(open);
  const { data: channelList, isLoading: channelsLoading } = useWithdrawChannelOptions(open);
  const {
    data: detail,
    isLoading: detailLoading,
    isError: detailError,
  } = useThirdPartyPaymentDetail(mode === 'edit' ? item?.id : undefined, {
    enabled: open && mode === 'edit',
  });

  const [channelParamValues, setChannelParamValues] = useState<Record<string, string>>({});
  const [channelParamErrors, setChannelParamErrors] = useState<Record<string, string>>({});
  const prevPayChannelRef = useRef('');

  const languageOptions = useMemo<LanguageOption[]>(
    () =>
      (languageDict || []).map(dict => ({
        value: dict.dictValue,
        label: dict.dictLabel,
      })),
    [languageDict],
  );

  const categoryOptions = useMemo(
    () =>
      (categoryDict || []).map(dict => ({
        value: dict.dictValue,
        label: dict.dictLabel,
      })),
    [categoryDict],
  );

  const currencyDictOptions = useMemo(
    () =>
      (currencyListRes?.rows || []).map(row => ({
        value: row.currencyAbbr,
        label: row.currencyAbbr,
      })),
    [currencyListRes],
  );

  const { mutateAsync: addChannel, isPending: isAddPending } = useAddThirdPartyPayment();
  const { mutateAsync: editChannel, isPending: isEditPending } = useEditThirdPartyPayment();
  const { mutateAsync: checkChannelName, isPending: isCheckNamePending } =
    useCheckThirdPartyChannelName();
  const { mutateAsync: uploadLogo, isPending: isUploadPending } = useUploadFile();
  const isPending =
    isAddPending ||
    isEditPending ||
    isCheckNamePending ||
    isUploadPending ||
    detailLoading ||
    channelsLoading ||
    detailError;

  const decimal2Field = useMemo(
    () =>
      z.string().refine(value => value === '' || FORM_PATTERNS.decimal2.test(value), {
        message: t('thirdPartyPaymentPage.decimalInvalid'),
      }),
    [t],
  );

  const decimal4Field = useMemo(
    () =>
      z.string().refine(value => value === '' || FORM_PATTERNS.decimal4.test(value), {
        message: t('thirdPartyPaymentPage.decimal4Invalid'),
      }),
    [t],
  );

  const schema = useMemo(
    () =>
      z
        .object({
          languages: z
            .array(
              z.object({
                id: z.number().nullable().optional(),
                language: z.string(),
                languageName: z.string(),
                channelName: z.string(),
                remark: z.string(),
              }),
            )
            .min(
              1,
              t('rules.required', {
                field: t('thirdPartyPaymentPage.channelName'),
              }),
            )
            .superRefine((rows, ctx) => {
              rows.forEach((row, index) => {
                if (index === 0 && !row.channelName.trim()) {
                  ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: [index, 'channelName'],
                    message: t('rules.required', {
                      field: t('thirdPartyPaymentPage.channelName'),
                    }),
                  });
                }
                if (row.channelName.length > 32) {
                  ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: [index, 'channelName'],
                    message: t('thirdPartyPaymentPage.channelNameMax'),
                  });
                }
                if (row.remark.length > WITHDRAW_REMARK_MAX) {
                  ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: [index, 'remark'],
                    message: t('thirdPartyPaymentPage.remarkTooLong', {
                      max: WITHDRAW_REMARK_MAX,
                      current: row.remark.length,
                    }),
                  });
                }
              });
            }),
          payJoinType: z.enum(['0', '2']),
          apiUrl: z.string(),
          payChannel: z.string(),
          currency: z
            .array(z.string())
            .min(1, t('rules.required', { field: t('thirdPartyPaymentPage.currency') })),
          channelCategory: z.array(z.string()),
          sort: z
            .string()
            .refine(
              value =>
                value === '' ||
                (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 999999999),
              { message: t('thirdPartyPaymentPage.sortInvalid') },
            ),
          status: z.enum(['0', '1']),
          logo: z.custom<File | string | null>(() => true),
          restrictCurrency: z.enum(['1', '2']),
          minDeposit: z.string(),
          maxDeposit: z.string(),
          minWithdraw: decimal2Field,
          maxWithdraw: decimal2Field,
          specificCurrencyLimits: z.array(
            z.object({
              currency: z.string(),
              minDeposit: z.string(),
              maxDeposit: z.string(),
              minWithdraw: decimal2Field,
              maxWithdraw: decimal2Field,
            }),
          ),
          exchangeRateFloat: z
            .string()
            .refine(value => value === '' || FORM_PATTERNS.signedDecimal4.test(value), {
              message: t('thirdPartyPaymentPage.exchangeRateFloatInvalid'),
            }),
          commissionMod: z.enum(['1', '2']),
          commissionRate: decimal4Field,
          minCommission: decimal4Field,
          maxCommission: decimal4Field,
          fixCommission: decimal4Field,
          specificCurrencyCommissions: z.array(
            z.object({
              currency: z.string(),
              commissionRate: decimal4Field,
              minCommission: decimal4Field,
              maxCommission: decimal4Field,
              fixCommission: decimal4Field,
            }),
          ),
          timeEnabled: z.enum(['0', '1']),
          availMode: z.enum(['daily', 'weekly']),
          availStartTime: z.string(),
          availEndTime: z.string(),
          availWeekdays: z.array(z.string()),
          needVerify: z.enum(['0', '1']),
          limitSingle: decimal2Field,
          limitDay: decimal2Field,
          limitMonth: decimal2Field,
          roleIds: z.array(z.string()),
          amountDigits: z.string().refine(value => value === '' || /^[0-8]$/.test(value), {
            message: t('thirdPartyPaymentPage.amountDigitsInvalid'),
          }),
        })
        .superRefine((data, ctx) => {
          if (data.payJoinType === '2' && !data.apiUrl.trim()) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['apiUrl'],
              message: t('rules.required', {
                field: t('thirdPartyPaymentPage.withdrawPushUrl'),
              }),
            });
          }
          if (data.payJoinType === '0' && !data.payChannel) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['payChannel'],
              message: t('rules.required', { field: t('thirdPartyPaymentPage.payChannel') }),
            });
          }
          if (
            data.minWithdraw !== '' &&
            data.maxWithdraw !== '' &&
            Number(data.minWithdraw) > Number(data.maxWithdraw)
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['maxWithdraw'],
              message: t('thirdPartyPaymentPage.withdrawRangeError'),
            });
          }
          const limitCurrencySet = new Set<string>();
          data.specificCurrencyLimits.forEach((row, index) => {
            if (!row.currency) return;
            if (limitCurrencySet.has(row.currency)) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['specificCurrencyLimits', index, 'currency'],
                message: t('thirdPartyPaymentPage.specificDuplicate'),
              });
            }
            limitCurrencySet.add(row.currency);
            if (
              row.minWithdraw !== '' &&
              row.maxWithdraw !== '' &&
              Number(row.minWithdraw) > Number(row.maxWithdraw)
            ) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['specificCurrencyLimits', index, 'maxWithdraw'],
                message: t('thirdPartyPaymentPage.withdrawRangeError'),
              });
            }
          });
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
          const commissionCurrencySet = new Set<string>();
          data.specificCurrencyCommissions.forEach((row, index) => {
            if (!row.currency) return;
            if (commissionCurrencySet.has(row.currency)) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['specificCurrencyCommissions', index, 'currency'],
                message: t('thirdPartyPaymentPage.specificDuplicate'),
              });
            }
            commissionCurrencySet.add(row.currency);
            if (
              data.commissionMod === '1' &&
              row.minCommission !== '' &&
              row.maxCommission !== '' &&
              Number(row.minCommission) > Number(row.maxCommission)
            ) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['specificCurrencyCommissions', index, 'maxCommission'],
                message: t('thirdPartyPaymentPage.commissionRangeError'),
              });
            }
          });
          if (data.timeEnabled === '1') {
            if (
              !data.availStartTime ||
              !data.availEndTime ||
              data.availEndTime <= data.availStartTime
            ) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['availEndTime'],
                message: t('thirdPartyPaymentPage.availableTimeEndError'),
              });
            }
          }
        }),
    [decimal2Field, decimal4Field, t],
  );

  const form = useForm<WithdrawChannelFormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_FORM_VALUES,
  });

  const payJoinType = form.watch('payJoinType');
  const payChannel = form.watch('payChannel');
  const commissionMod = form.watch('commissionMod');
  const needVerify = form.watch('needVerify');
  const exchangeRateFloat = form.watch('exchangeRateFloat');
  const prevCommissionModRef = useRef<WithdrawChannelFormValues['commissionMod']>('1');

  const selectedChannel = useMemo(
    () => (channelList || []).find(channel => channel.channel === payChannel),
    [channelList, payChannel],
  );

  // 通道下拉：若当前值不在 Mock 通道列表里（真实后端数据），补一个占位项避免回显为空
  const channelSelectOptions = useMemo(() => {
    const options = (channelList || []).map(channel => ({
      value: channel.channel,
      label: channel.channelName,
    }));
    if (payChannel && !options.some(option => option.value === payChannel)) {
      options.unshift({ value: payChannel, label: payChannel });
    }
    return options;
  }, [channelList, payChannel]);

  const currencyOptions = useMemo(() => {
    if (payJoinType === '0') {
      return (selectedChannel?.currency_list || []).map(item => ({
        value: item.currency,
        label: item.currency,
      }));
    }
    return currencyDictOptions;
  }, [currencyDictOptions, payJoinType, selectedChannel]);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && !detail) return;
    const nextValues = toWithdrawFormValues(item, mode, languageOptions, detail);
    form.reset(nextValues);
    prevCommissionModRef.current = nextValues.commissionMod;
    prevPayChannelRef.current = nextValues.payChannel;

    const savedConfig = parseJsonField<Record<string, string>>(detail?.channelConfig, {});
    const channel = (channelList || []).find(entry => entry.channel === nextValues.payChannel);
    setChannelParamValues(buildChannelParamValues(channel, mode, savedConfig));
    setChannelParamErrors({});
  }, [open, mode, item, detail, languageOptions, channelList, form]);

  // 切换手续费模式时清空另一模式字段（对齐旧页 modChange）
  // 注意：form.reset 后同一提交周期内 watch 值仍是旧快照，需读表单当前值判断，避免误清空回显值
  useEffect(() => {
    const currentCommissionMod = form.getValues('commissionMod');
    if (prevCommissionModRef.current === currentCommissionMod) return;
    prevCommissionModRef.current = currentCommissionMod;
    if (currentCommissionMod === '1') {
      form.setValue('fixCommission', '');
    } else {
      form.setValue('commissionRate', '');
      form.setValue('minCommission', '');
      form.setValue('maxCommission', '');
    }
  }, [commissionMod, form]);

  // 切换支付通道时重建动态参数并清空已选货币（旧页 channelChange 会清空 #currency）
  useEffect(() => {
    const currentPayChannel = form.getValues('payChannel');
    if (currentPayChannel === prevPayChannelRef.current) return;
    prevPayChannelRef.current = currentPayChannel;
    const channel = (channelList || []).find(entry => entry.channel === currentPayChannel);
    setChannelParamValues(buildChannelParamValues(channel, 'add', {}));
    setChannelParamErrors({});
    form.setValue('currency', []);
  }, [payChannel, channelList, form]);

  // 关闭免审时清空限额（对齐旧页 verifyChange）
  useEffect(() => {
    const values = form.getValues();
    if (values.needVerify === '1') return;
    if (values.limitSingle !== '') form.setValue('limitSingle', '');
    if (values.limitDay !== '') form.setValue('limitDay', '');
    if (values.limitMonth !== '') form.setValue('limitMonth', '');
  }, [needVerify, form]);

  const onClose = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      form.reset({ ...EMPTY_FORM_VALUES });
      prevCommissionModRef.current = '1';
      prevPayChannelRef.current = '';
      setChannelParamValues({});
      setChannelParamErrors({});
    }
  };

  const decimalInputProps = {
    onInput: (event: FormEvent<HTMLInputElement>) =>
      applyInputNormalizer(event.currentTarget, normalizePositiveDecimalTwoPlacesInput),
  };

  /** 校验通道动态参数；返回错误映射（空对象表示通过） */
  const validateChannelParams = (): Record<string, string> => {
    if (payJoinType !== '0' || !selectedChannel) return {};
    const errors: Record<string, string> = {};
    (selectedChannel.params || []).forEach(param => {
      const value = (channelParamValues[param.param_name] ?? '').trim();
      const required = Boolean(Number(param.is_require));
      const isSavedField = mode === 'edit' && param.param_name !== 'channel';
      if (required && !isSavedField && !value) {
        errors[param.param_name] = t('thirdPartyPaymentPage.channelParamRequired', {
          field: param.description || param.param_name,
        });
      }
    });
    return errors;
  };

  const onSubmit = async (data: WithdrawChannelFormValues) => {
    try {
      const paramErrors = validateChannelParams();
      if (Object.keys(paramErrors).length > 0) {
        setChannelParamErrors(paramErrors);
        return;
      }

      const firstLanguage = data.languages[0];
      const channelName = firstLanguage?.channelName.trim() ?? '';
      const remark = firstLanguage?.remark ?? '';

      const nameDuplicate = await checkChannelName({
        channelType: 2,
        channelName,
        excludeId: mode === 'edit' ? item?.id : undefined,
      });
      if (nameDuplicate) {
        form.setError('languages.0.channelName', {
          type: 'manual',
          message: t('thirdPartyPaymentPage.channelNameRepeat'),
        });
        return;
      }

      let logoUrl = '';
      if (typeof data.logo === 'string') {
        logoUrl = data.logo;
      } else if (data.logo instanceof File) {
        const uploadRes = await uploadLogo(data.logo);
        if (uploadRes?.code !== 0 || !uploadRes?.url) {
          toast.error(uploadRes?.msg || t('thirdPartyPaymentPage.logoUploadFail'));
          return;
        }
        logoUrl = uploadRes.url;
      }

      const languagesPayload = data.languages.map(row => ({
        ...(row.id !== null && row.id !== undefined ? { id: row.id } : {}),
        language: row.language,
        channelName: row.channelName.trim(),
        remark: row.remark,
      }));

      const specificLimits = data.specificCurrencyLimits
        .filter(row => row.currency)
        .map(row => ({
          currency: row.currency,
          minWithdraw: row.minWithdraw.trim(),
          maxWithdraw: row.maxWithdraw.trim(),
        }));

      const isRateMode = data.commissionMod === '1';
      const specificCommissions = data.specificCurrencyCommissions
        .filter(row => row.currency)
        .map(row =>
          isRateMode
            ? {
                currency: row.currency,
                commissionMod: 1,
                commissionRate: row.commissionRate.trim(),
                minCommission: row.minCommission.trim(),
                maxCommission: row.maxCommission.trim(),
              }
            : {
                currency: row.currency,
                commissionMod: 2,
                fixCommission: row.fixCommission.trim(),
              },
        );

      const availableTimeConfig =
        data.timeEnabled === '1'
          ? JSON.stringify({
              mode: data.availMode,
              startTime: data.availStartTime,
              endTime: data.availEndTime,
              ...(data.availMode === 'weekly'
                ? {
                    weekdays: data.availWeekdays
                      .map(Number)
                      .filter(n => Number.isFinite(n))
                      .sort((a, b) => a - b),
                  }
                : {}),
            })
          : '';

      const payJoinTypeValue = Number(data.payJoinType) as 0 | 1 | 2;
      const channelConfig: Record<string, string> = {};
      if (payJoinTypeValue === 0 && selectedChannel) {
        (selectedChannel.params || []).forEach(param => {
          const value = (channelParamValues[param.param_name] ?? '').trim();
          if (param.param_name === 'channel') {
            channelConfig[param.param_name] = value || selectedChannel.channel;
            return;
          }
          // 编辑态留空表示沿用后端已保存值（旧页只提交非空项，后端 mergeChannelConfigWithSaved）
          if (mode === 'edit' && !value) return;
          channelConfig[param.param_name] = value;
        });
      }

      const roleIds = data.roleIds
        .map(value => Number(value))
        .filter(value => Number.isFinite(value));

      const params: ThirdPartyPaymentSaveParams = {
        ...(mode === 'edit' && item ? { id: item.id } : {}),
        channelType: 2,
        channelName,
        remark,
        languages: JSON.stringify(languagesPayload),
        payJoinType: payJoinTypeValue,
        sort: toOptionalNumberValue(data.sort),
        status: data.status === '1' ? 1 : 0,
        logo: logoUrl,
        restrictCurrency: data.restrictCurrency,
        minWithdraw: toOptionalNumberValue(data.minWithdraw),
        maxWithdraw: toOptionalNumberValue(data.maxWithdraw),
        specificCurrencyLimits: specificLimits.length > 0 ? JSON.stringify(specificLimits) : '',
        exchangeRateFloat: toOptionalNumberValue(data.exchangeRateFloat),
        commissionMod: Number(data.commissionMod) as 1 | 2,
        specificCurrencyCommissions:
          specificCommissions.length > 0 ? JSON.stringify(specificCommissions) : '',
        timeEnabled: data.timeEnabled === '1' ? 1 : 0,
        availableTimeConfig,
        amountDigits: toOptionalNumberValue(data.amountDigits),
        currency: data.currency.join(','),
        needVerify: data.needVerify === '1' ? 1 : 0,
        ...(data.channelCategory.length > 0
          ? { channelCategory: data.channelCategory.join(',') }
          : {}),
        ...(roleIds.length > 0 ? { roleIds } : {}),
        ...(isRateMode
          ? {
              commissionRate: toOptionalNumberValue(data.commissionRate),
              minCommission: toOptionalNumberValue(data.minCommission),
              maxCommission: toOptionalNumberValue(data.maxCommission),
            }
          : {
              fixCommission: toOptionalNumberValue(data.fixCommission),
            }),
        ...(payJoinTypeValue === 2
          ? {
              apiUrl: data.apiUrl.trim(),
              channelConfig: JSON.stringify({}),
            }
          : {
              payChannel: data.payChannel,
              channelConfig: JSON.stringify(channelConfig),
            }),
        ...(data.needVerify === '1'
          ? {
              limitSingle: toOptionalNumberValue(data.limitSingle),
              limitDay: toOptionalNumberValue(data.limitDay),
              limitMonth: toOptionalNumberValue(data.limitMonth),
            }
          : {}),
      };

      const res = mode === 'add' ? await addChannel(params) : await editChannel(params);
      if (res.code === 0) {
        toast.success(t('common.success'));
        await queryClient.invalidateQueries({ queryKey: thirdPartyPaymentQueryKeys.all });
        onClose(false);
      } else {
        toast.error(res.msg || t('common.AnErrorOccurred'));
      }
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  const selectedParams = selectedChannel?.params || [];

  return (
    <RrhDialog
      title={
        mode === 'add'
          ? t('thirdPartyPaymentPage.addChannelTitleWithdraw')
          : t('thirdPartyPaymentPage.editChannelTitleWithdraw')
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
        {detailError && (
          <div className="text-destructive text-sm">{t('common.AnErrorOccurred')}</div>
        )}
        <section className="space-y-3">
          <div className="text-sm font-medium">{t('thirdPartyPaymentPage.channelName')}</div>
          <ChannelLanguageSection remarkMaxLength={WITHDRAW_REMARK_MAX} />
        </section>

        {/* 支付信息 */}
        <section className="space-y-4 rounded-md border p-4">
          <div className="text-sm font-medium">{t('thirdPartyPaymentPage.payInfo')}</div>
          <FormRadio
            name="payJoinType"
            label={t('thirdPartyPaymentPage.payJoinType')}
            options={[
              {
                value: '0',
                label: t('thirdPartyPaymentPage.joinType0'),
                disabled: mode === 'edit',
              },
              {
                value: '2',
                label: t('thirdPartyPaymentPage.joinType2'),
                disabled: mode === 'edit',
              },
            ]}
          />

          {payJoinType === '2' && (
            <FormInput
              name="apiUrl"
              label={t('thirdPartyPaymentPage.withdrawPushUrl')}
              placeholder={t('thirdPartyPaymentPage.withdrawPushUrlPlaceholder')}
            />
          )}
          {payJoinType === '2' && (
            <div className="text-muted-foreground text-xs">
              {t('thirdPartyPaymentPage.withdrawPushUrlTip')}
            </div>
          )}

          {payJoinType === '0' && (
            <div className="space-y-4">
              <FormSelect
                name="payChannel"
                label={t('thirdPartyPaymentPage.payChannel')}
                placeholder={t('thirdPartyPaymentPage.payChannelPlaceholder')}
                options={channelSelectOptions}
              />
              {selectedParams.length > 0 && (
                <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
                  {selectedParams.map(param => {
                    const paramValue = channelParamValues[param.param_name] ?? '';
                    const error = channelParamErrors[param.param_name];
                    const required = Boolean(Number(param.is_require));
                    const isChannelParam = param.param_name === 'channel';
                    const placeholder =
                      mode === 'edit' && !isChannelParam
                        ? t('thirdPartyPaymentPage.savedLeaveBlank')
                        : param.default_value || t('thirdPartyPaymentPage.pleaseInput');
                    return (
                      <div key={param.param_name} className="flex flex-col gap-1.5 text-sm">
                        <label className="leading-5">
                          {required && <span className="text-destructive mr-0.5">*</span>}
                          {param.description || param.param_name}
                        </label>
                        <Input
                          type={param.param_type === 'decimal' ? 'number' : 'text'}
                          value={paramValue}
                          readOnly={isChannelParam}
                          disabled={isChannelParam}
                          placeholder={placeholder}
                          onChange={event => {
                            const next = event.target.value;
                            setChannelParamValues(prev => ({
                              ...prev,
                              [param.param_name]: next,
                            }));
                            if (error) {
                              setChannelParamErrors(prev => {
                                const copy = { ...prev };
                                delete copy[param.param_name];
                                return copy;
                              });
                            }
                          }}
                        />
                        {error && <span className="text-destructive text-xs">{error}</span>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
            <FormMultiSelect
              name="currency"
              label={t('thirdPartyPaymentPage.currency')}
              placeholder={t('common.pleaseSelect')}
              options={currencyOptions}
              searchSupport
            />
            <FormMultiSelect
              name="channelCategory"
              label={t('thirdPartyPaymentPage.channelCategory')}
              placeholder={t('thirdPartyPaymentPage.channelCategoryPlaceholder')}
              options={categoryOptions}
              searchSupport
            />
            <FormInput
              name="sort"
              label={t('thirdPartyPaymentPage.sort')}
              placeholder={t('thirdPartyPaymentPage.sortPlaceholder')}
              onInput={event =>
                applyInputNormalizer(event.currentTarget, normalizeUnsignedIntegerInput)
              }
            />
            <FormSwitch name="status" label={t('table.status')} />
            <FormField
              control={form.control}
              name="logo"
              render={({ field }) => (
                <UploadFile
                  field={field as unknown as ControllerRenderProps<FieldValues, string>}
                  label={t('thirdPartyPaymentPage.logo')}
                  description={t('thirdPartyPaymentPage.logoDesc')}
                />
              )}
            />
          </div>
        </section>

        {/* 金额与汇率 */}
        <CurrencyLimitSection mode="withdraw" currencyOptions={currencyDictOptions} />
        <section className="space-y-3 rounded-md border p-4">
          <div className="text-sm font-medium">{t('thirdPartyPaymentPage.exchangeRateFloat')}</div>
          <div className="flex flex-wrap items-start gap-4">
            <div className="w-56">
              <FormInputWithUnit
                name="exchangeRateFloat"
                unit="%"
                placeholder={t('thirdPartyPaymentPage.exchangeRateFloatPlaceholder')}
                onInput={event =>
                  applyInputNormalizer(event.currentTarget, normalizeSignedDecimal4Input)
                }
              />
            </div>
            <div className="min-w-60 rounded-md border border-dashed px-4 py-2">
              <div className="text-muted-foreground text-xs">
                {t('thirdPartyPaymentPage.exchangeRateChannel')}
              </div>
              <div className="text-sm">
                {t('thirdPartyPaymentPage.exchangeRateBase')} × (1 + {exchangeRateFloat || '0'}%)
              </div>
            </div>
          </div>
          <div className="text-muted-foreground text-xs">
            {t('thirdPartyPaymentPage.exchangeRateFloatTip')}
          </div>
        </section>

        {/* 手续费 */}
        <CommissionSection mode="withdraw" currencyOptions={currencyDictOptions} />

        {/* 通道可用时间 */}
        <AvailableTimeSection />

        {/* 免审设置 */}
        <section className="space-y-4 rounded-md border p-4">
          <div>
            <div className="text-sm font-medium">{t('thirdPartyPaymentPage.withdrawVerify')}</div>
            <div className="text-muted-foreground mt-1 text-xs">
              {t('thirdPartyPaymentPage.withdrawVerifyTip')}
            </div>
          </div>
          <FormSwitch name="needVerify" label={t('thirdPartyPaymentPage.allowVerify')} />
          {needVerify === '1' && (
            <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-3">
              <FormInputWithUnit
                name="limitSingle"
                unit="USD"
                label={t('thirdPartyPaymentPage.limitSingle')}
                placeholder={t('thirdPartyPaymentPage.zeroOrNullPlaceholder')}
                {...decimalInputProps}
              />
              <FormInputWithUnit
                name="limitDay"
                unit="USD"
                label={t('thirdPartyPaymentPage.limitDay')}
                placeholder={t('thirdPartyPaymentPage.zeroOrNullPlaceholder')}
                {...decimalInputProps}
              />
              <FormInputWithUnit
                name="limitMonth"
                unit="USD"
                label={t('thirdPartyPaymentPage.limitMonth')}
                placeholder={t('thirdPartyPaymentPage.zeroOrNullPlaceholder')}
                {...decimalInputProps}
              />
            </div>
          )}
        </section>

        {/* 其他设置 */}
        <section className="space-y-4 rounded-md border p-4">
          <div className="text-sm font-medium">{t('thirdPartyPaymentPage.otherSettings')}</div>
          <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <FormCrmRoleMultiSelect<WithdrawChannelFormValues>
                verticalLabel
                name="roleIds"
                label={t('thirdPartyPaymentPage.roles')}
                placeholder={t('thirdPartyPaymentPage.rolesPlaceholder')}
                searchPlaceholder={t('common.pleaseInput', {
                  field: t('thirdPartyPaymentPage.roles'),
                })}
              />
              <span className="text-muted-foreground text-xs">
                {t('thirdPartyPaymentPage.rolesTip')}
              </span>
            </div>
            <FormInput
              name="amountDigits"
              label={t('thirdPartyPaymentPage.amountDigits')}
              placeholder={t('thirdPartyPaymentPage.amountDigitsPlaceholder')}
              onInput={event =>
                applyInputNormalizer(event.currentTarget, normalizeAmountDigitsInput)
              }
            />
          </div>
        </section>
      </RrhForm>
    </RrhDialog>
  );
};
