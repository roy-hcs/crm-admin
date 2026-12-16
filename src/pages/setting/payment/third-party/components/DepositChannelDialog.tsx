import { useEffect, useMemo, useRef, useState } from 'react';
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
import { FormField } from '@/components/ui/form';
import { UploadFile } from '@/components/common/UploadFile';
import { useDictType, useUploadFile } from '@/api/hooks/system/system';
import {
  parseJsonField,
  thirdPartyPaymentQueryKeys,
  useAddThirdPartyPayment,
  useCheckThirdPartyChannelName,
  useCheckThirdPartyInRemark,
  useEditThirdPartyPayment,
  useThirdPartyPaymentDetail,
  type ApplicableUserSettings,
  type AvailableTimeConfig,
  type ChannelLanguage,
  type DepositChannelFormValues,
  type SpecificCurrencyCommission,
  type SpecificCurrencyLimit,
  type ThirdPartyPaymentDetail,
  type ThirdPartyPaymentListItem,
  type ThirdPartyPaymentSaveParams,
} from '@/api/hooks/setting/thirdPartyPayment';
import { applyInputNormalizer } from '@/pages/marketing/shared/formValueUtils';
import { ChannelLanguageSection } from './ChannelLanguageSection';
import { CurrencyLimitSection } from './CurrencyLimitSection';
import { CommissionSection } from './CommissionSection';
import { AvailableTimeSection } from './AvailableTimeSection';
import { ApplicableUserSection } from './ApplicableUserSection';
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

const DEPOSIT_REMARK_MAX = 2000;

const EMPTY_FORM_VALUES: DepositChannelFormValues = {
  languages: [],
  payJoinType: '2',
  currency: '',
  payUrl: '',
  apiUrl: '',
  payWay: '1',
  mchId: '',
  enterSecret: '',
  backSecret: '',
  payType: '8201',
  sort: '',
  status: '1',
  logo: '',
  cashierOpenScheme: '1',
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
  applicableTypes: ['1'],
  applicableRoles: [],
  applicableTags: [],
  applicableCountryId: '',
  applicableUserIds: [],
  applicableUserSubIds: [],
  applicableAgentSubIds: [],
  amountDigits: '',
  needVerify: '0',
  digitsCompensate: '0',
  inRemark: '',
  forClientId: '',
};

type LanguageOption = { value: string; label: string };

/** 按字典语言顺序拼装语言行（与旧页一致：保存值按 language 对齐，缺省补空行） */
function buildLanguageRows(
  options: LanguageOption[],
  saved: ChannelLanguage[],
  fallbackName = '',
): DepositChannelFormValues['languages'] {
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

function toDepositFormValues(
  item: ThirdPartyPaymentListItem | undefined,
  mode: 'add' | 'edit',
  languageOptions: LanguageOption[],
  detail?: ThirdPartyPaymentDetail | null,
): DepositChannelFormValues {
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
  const applicable = parseJsonField<ApplicableUserSettings | null>(
    detail.applicableUserSettings,
    null,
  );
  const payWay = detail.payWay === 2 ? '2' : '1';
  const applicableTypes = (applicable?.applicableTypes ?? ['1']).map(String);
  const toIdList = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

  return {
    ...EMPTY_FORM_VALUES,
    languages: buildLanguageRows(languageOptions, savedLanguages, detail.channelName ?? ''),
    payJoinType: detail.payJoinType === 1 ? '1' : detail.payJoinType === 0 ? '0' : '2',
    currency: detail.currency ?? '',
    payUrl: detail.payUrl ?? '',
    apiUrl: detail.apiUrl ?? '',
    payWay,
    mchId: detail.mchId ?? '',
    enterSecret: detail.enterSecret ?? '',
    backSecret: detail.backSecret ?? '',
    payType: detail.payType ? String(detail.payType) : payWay === '2' ? '1' : '8201',
    sort: toSortFormString(detail.sort),
    status: toStatusFormValue(detail.status),
    logo: detail.logo && detail.logo !== '-1' ? detail.logo : '',
    cashierOpenScheme: detail.cashierOpenScheme === 2 ? '2' : '1',
    restrictCurrency: detail.restrictCurrency === 2 ? '2' : '1',
    minDeposit: toAmountFormString(detail.minDeposit),
    maxDeposit: toAmountFormString(detail.maxDeposit),
    minWithdraw: '',
    maxWithdraw: '',
    specificCurrencyLimits: limits.map(row => ({
      currency: row.currency ?? '',
      minDeposit: toAmountFormString(row.minDeposit),
      maxDeposit: toAmountFormString(row.maxDeposit),
      minWithdraw: '',
      maxWithdraw: '',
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
    applicableTypes,
    applicableRoles: toIdList(applicable?.roles),
    applicableTags: toIdList(applicable?.tags),
    applicableCountryId: applicable?.countryId ? String(applicable.countryId) : '',
    applicableUserIds: toIdList(applicable?.userIds),
    applicableUserSubIds: toIdList(applicable?.userSubIds),
    applicableAgentSubIds: toIdList(applicable?.agentSubIds),
    amountDigits: toFormString(detail.amountDigits),
    needVerify: Number(detail.needVerify) === 1 ? '1' : '0',
    digitsCompensate:
      detail.digitsCompensate === true || Number(detail.digitsCompensate) === 1 ? '1' : '0',
    inRemark: detail.inRemark && detail.inRemark !== '-1' ? detail.inRemark : '',
    forClientId: detail.forClientId ?? '',
  };
}

export const DepositChannelDialog = ({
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
  const { data: currencyDict } = useDictType('sys_currency', { enabled: open });
  const {
    data: detail,
    isLoading: detailLoading,
    isError: detailError,
  } = useThirdPartyPaymentDetail(mode === 'edit' ? item?.id : undefined, {
    enabled: open && mode === 'edit',
  });

  const languageOptions = useMemo<LanguageOption[]>(
    () =>
      (languageDict || []).map(item => ({
        value: item.dictValue,
        label: item.dictLabel,
      })),
    [languageDict],
  );

  const currencyOptions = useMemo(
    () =>
      (currencyDict || []).map(item => ({
        value: item.dictValue,
        label: item.dictLabel,
      })),
    [currencyDict],
  );

  const { mutateAsync: addChannel, isPending: isAddPending } = useAddThirdPartyPayment();
  const { mutateAsync: editChannel, isPending: isEditPending } = useEditThirdPartyPayment();
  const { mutateAsync: checkChannelName, isPending: isCheckNamePending } =
    useCheckThirdPartyChannelName();
  const { mutateAsync: checkInRemark, isPending: isCheckRemarkPending } =
    useCheckThirdPartyInRemark();
  const { mutateAsync: uploadLogo, isPending: isUploadPending } = useUploadFile();
  const isPending =
    isAddPending ||
    isEditPending ||
    isCheckNamePending ||
    isCheckRemarkPending ||
    isUploadPending ||
    detailLoading ||
    detailError;

  const decimal2Field = useMemo(
    () =>
      z.string().refine(value => value === '' || FORM_PATTERNS.decimal2.test(value), {
        message: t('thirdPartyPaymentPage.decimalInvalid'),
      }),
    [t],
  );

  // 手续费字段放宽到 4 位小数：兼容编辑回显的库表 decimal(16,4) 标度值（如 1.5000），
  // 输入侧仍按旧页限制 2 位小数。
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
                if (row.remark.length > DEPOSIT_REMARK_MAX) {
                  ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: [index, 'remark'],
                    message: t('thirdPartyPaymentPage.remarkTooLong', {
                      max: DEPOSIT_REMARK_MAX,
                      current: row.remark.length,
                    }),
                  });
                }
              });
            }),
          payJoinType: z.enum(['0', '1', '2']),
          currency: z
            .string()
            .min(1, t('rules.required', { field: t('thirdPartyPaymentPage.currency') })),
          payUrl: z.string(),
          apiUrl: z.string(),
          payWay: z.enum(['1', '2']),
          mchId: z.string(),
          enterSecret: z.string(),
          backSecret: z.string(),
          payType: z.string(),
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
          cashierOpenScheme: z.enum(['1', '2']),
          restrictCurrency: z.enum(['1', '2']),
          minDeposit: decimal2Field,
          maxDeposit: decimal2Field,
          minWithdraw: z.string(),
          maxWithdraw: z.string(),
          specificCurrencyLimits: z.array(
            z.object({
              currency: z.string(),
              minDeposit: decimal2Field,
              maxDeposit: decimal2Field,
              minWithdraw: z.string(),
              maxWithdraw: z.string(),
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
          applicableTypes: z.array(z.string()),
          applicableRoles: z.array(z.string()),
          applicableTags: z.array(z.string()),
          applicableCountryId: z.string(),
          applicableUserIds: z.array(z.string()),
          applicableUserSubIds: z.array(z.string()),
          applicableAgentSubIds: z.array(z.string()),
          amountDigits: z.string().refine(value => value === '' || /^[0-8]$/.test(value), {
            message: t('thirdPartyPaymentPage.amountDigitsInvalid'),
          }),
          needVerify: z.enum(['0', '1']),
          digitsCompensate: z.enum(['0', '1']),
          inRemark: z.string().max(10, t('thirdPartyPaymentPage.inRemarkMax')),
          forClientId: z
            .string()
            .max(
              128,
              t('thirdPartyPaymentPage.fieldMaxLength', { field: 'forClientId', max: 128 }),
            ),
        })
        .superRefine((data, ctx) => {
          if (data.payJoinType === '1') {
            if (!data.payUrl.trim()) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['payUrl'],
                message: t('rules.required', { field: t('thirdPartyPaymentPage.payUrl') }),
              });
            } else if (data.payUrl.length > 128) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['payUrl'],
                message: t('thirdPartyPaymentPage.fieldMaxLength', {
                  field: t('thirdPartyPaymentPage.payUrl'),
                  max: 128,
                }),
              });
            }
          }
          if (data.payJoinType === '1') {
            if (!data.payUrl.trim()) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['payUrl'],
                message: t('rules.required', { field: t('thirdPartyPaymentPage.payUrl') }),
              });
            } else if (data.payUrl.length > 128) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['payUrl'],
                message: t('thirdPartyPaymentPage.fieldMaxLength', {
                  field: t('thirdPartyPaymentPage.payUrl'),
                  max: 128,
                }),
              });
            }
          }
          if (data.payJoinType === '2') {
            if (!data.apiUrl.trim()) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['apiUrl'],
                message: t('rules.required', { field: t('thirdPartyPaymentPage.apiUrl') }),
              });
            } else if (data.apiUrl.length > 128) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['apiUrl'],
                message: t('thirdPartyPaymentPage.fieldMaxLength', {
                  field: t('thirdPartyPaymentPage.apiUrl'),
                  max: 128,
                }),
              });
            }
          }
          if (data.payJoinType === '0') {
            const requiredFields: Array<[keyof DepositChannelFormValues, string, number]> = [
              ['mchId', t('thirdPartyPaymentPage.mchId'), 32],
              ['apiUrl', t('thirdPartyPaymentPage.apiUrl'), 64],
              ['enterSecret', t('thirdPartyPaymentPage.enterSecret'), 64],
              ['backSecret', t('thirdPartyPaymentPage.backSecret'), 64],
            ];
            requiredFields.forEach(([field, label, max]) => {
              const value = String(data[field] ?? '').trim();
              if (!value) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: [field],
                  message: t('rules.required', { field: label }),
                });
              } else if (value.length > max) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: [field],
                  message: t('thirdPartyPaymentPage.fieldMaxLength', { field: label, max }),
                });
              }
            });
            if (!data.payType) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['payType'],
                message: t('rules.required', { field: t('thirdPartyPaymentPage.payType') }),
              });
            }
          }
          if (
            data.minDeposit !== '' &&
            data.maxDeposit !== '' &&
            Number(data.minDeposit) > Number(data.maxDeposit)
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['maxDeposit'],
              message: t('thirdPartyPaymentPage.depositRangeError'),
            });
          }
          data.specificCurrencyLimits.forEach((row, index) => {
            if (!row.currency) return;
            if (
              row.minDeposit !== '' &&
              row.maxDeposit !== '' &&
              Number(row.minDeposit) > Number(row.maxDeposit)
            ) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['specificCurrencyLimits', index, 'maxDeposit'],
                message: t('thirdPartyPaymentPage.depositRangeError'),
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
          data.specificCurrencyCommissions.forEach((row, index) => {
            if (!row.currency) return;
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
          if (data.applicableTypes.length === 0) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['applicableTypes'],
              message: t('thirdPartyPaymentPage.applicableTypeRequired'),
            });
          } else {
            const requiredValueFields: Array<[string, keyof DepositChannelFormValues]> = [
              ['2', 'applicableRoles'],
              ['3', 'applicableUserIds'],
              ['4', 'applicableUserSubIds'],
              ['5', 'applicableAgentSubIds'],
              ['6', 'applicableCountryId'],
              ['7', 'applicableTags'],
            ];
            requiredValueFields.forEach(([type, field]) => {
              if (!data.applicableTypes.includes(type)) return;
              const value = data[field];
              const isEmpty = Array.isArray(value)
                ? value.length === 0
                : !String(value ?? '').trim();
              if (isEmpty) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: [field],
                  message: t('thirdPartyPaymentPage.applicableTypeValueRequired'),
                });
              }
            });
          }
        }),
    [decimal2Field, decimal4Field, t],
  );

  const form = useForm<DepositChannelFormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_FORM_VALUES,
  });

  const payJoinType = form.watch('payJoinType');
  const payWay = form.watch('payWay');
  const commissionMod = form.watch('commissionMod');
  const needVerify = form.watch('needVerify');
  const exchangeRateFloat = form.watch('exchangeRateFloat');
  const prevCommissionModRef = useRef<DepositChannelFormValues['commissionMod']>('1');

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && !detail) return;
    const nextValues = toDepositFormValues(item, mode, languageOptions, detail);
    form.reset(nextValues);
    prevCommissionModRef.current = nextValues.commissionMod;
  }, [open, mode, item, detail, languageOptions, form]);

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

  // 切换支付方式时把支付类型重置为该方式下的默认选项（对齐旧页 payWayChange 切换两套 select）
  useEffect(() => {
    const validOptions = payWay === '1' ? ['8201', '8111', '8203'] : ['1', '2', '3'];
    const current = form.getValues('payType');
    if (!validOptions.includes(current)) {
      form.setValue('payType', payWay === '1' ? '8201' : '1');
    }
  }, [payWay, form]);

  const onClose = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      form.reset({ ...EMPTY_FORM_VALUES });
      prevCommissionModRef.current = '1';
    }
  };

  const onSubmit = async (data: DepositChannelFormValues) => {
    try {
      const firstLanguage = data.languages[0];
      const channelName = firstLanguage?.channelName.trim() ?? '';
      const remark = firstLanguage?.remark ?? '';

      // 通道名称唯一性预校验（复用 list，见 api.ts 头注）
      const nameDuplicate = await checkChannelName({
        channelType: 1,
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

      // 自定义注释唯一性预校验（需要审核时后端强制写入 -1，不参与判重）
      if (data.needVerify !== '1') {
        const remarkDuplicate = await checkInRemark({
          inRemark: data.inRemark.trim(),
          excludeId: mode === 'edit' ? item?.id : undefined,
        });
        if (remarkDuplicate) {
          form.setError('inRemark', {
            type: 'manual',
            message: t('thirdPartyPaymentPage.inRemarkRepeat'),
          });
          return;
        }
      }

      // logo 上传（与旧页 uploadPic 一致：未更换沿用原 URL）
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
          minDeposit: row.minDeposit.trim(),
          maxDeposit: row.maxDeposit.trim(),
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

      const hasType = (type: string) => data.applicableTypes.includes(type);
      const applicableUserSettings = {
        applicableMode: 1,
        applicableTypes: data.applicableTypes,
        roles: hasType('2') ? data.applicableRoles : [],
        userIds: hasType('3') ? data.applicableUserIds : [],
        userSubIds: hasType('4') ? data.applicableUserSubIds : [],
        agentSubIds: hasType('5') ? data.applicableAgentSubIds : [],
        countryId: hasType('6') ? data.applicableCountryId : '',
        tags: hasType('7') ? data.applicableTags : [],
      };

      const payJoinTypeValue = Number(data.payJoinType) as 0 | 1 | 2;
      const params: ThirdPartyPaymentSaveParams = {
        ...(mode === 'edit' && item ? { id: item.id } : {}),
        channelType: 1,
        channelName,
        remark,
        languages: JSON.stringify(languagesPayload),
        payJoinType: payJoinTypeValue,
        currency: data.currency,
        sort: toOptionalNumberValue(data.sort),
        status: data.status === '1' ? 1 : 0,
        logo: logoUrl,
        cashierOpenScheme: Number(data.cashierOpenScheme),
        restrictCurrency: data.restrictCurrency,
        minDeposit: toOptionalNumberValue(data.minDeposit),
        maxDeposit: toOptionalNumberValue(data.maxDeposit),
        specificCurrencyLimits: specificLimits.length > 0 ? JSON.stringify(specificLimits) : '',
        exchangeRateFloat: toOptionalNumberValue(data.exchangeRateFloat),
        commissionMod: Number(data.commissionMod) as 1 | 2,
        specificCurrencyCommissions:
          specificCommissions.length > 0 ? JSON.stringify(specificCommissions) : '',
        timeEnabled: data.timeEnabled === '1' ? 1 : 0,
        availableTimeConfig,
        applicableUserSettings: JSON.stringify(applicableUserSettings),
        amountDigits: toOptionalNumberValue(data.amountDigits),
        needVerify: data.needVerify === '1' ? 1 : 0,
        digitsCompensate: data.digitsCompensate === '1' ? 1 : 0,
        inRemark: data.needVerify === '1' ? '-1' : data.inRemark.trim(),
        forClientId: data.forClientId.trim(),
        ...(isRateMode
          ? {
              commissionRate: toOptionalNumberValue(data.commissionRate),
              minCommission: toOptionalNumberValue(data.minCommission),
              maxCommission: toOptionalNumberValue(data.maxCommission),
            }
          : {
              fixCommission: toOptionalNumberValue(data.fixCommission),
            }),
        ...(payJoinTypeValue === 0
          ? {
              payWay: Number(data.payWay),
              mchId: data.mchId.trim(),
              apiUrl: data.apiUrl.trim(),
              enterSecret: data.enterSecret.trim(),
              backSecret: data.backSecret.trim(),
              payType: Number(data.payType),
            }
          : {}),
        ...(payJoinTypeValue === 1 ? { payUrl: data.payUrl.trim() } : {}),
        ...(payJoinTypeValue === 2 ? { apiUrl: data.apiUrl.trim() } : {}),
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

  const payTypeOptions =
    payWay === '1'
      ? [
          { value: '8201', label: t('thirdPartyPaymentPage.payType1') },
          { value: '8111', label: t('thirdPartyPaymentPage.payType2') },
          { value: '8203', label: t('thirdPartyPaymentPage.payType3') },
        ]
      : [
          { value: '1', label: t('thirdPartyPaymentPage.payType4') },
          { value: '2', label: t('thirdPartyPaymentPage.payType5') },
          { value: '3', label: t('thirdPartyPaymentPage.payType6') },
        ];

  return (
    <RrhDialog
      title={
        mode === 'add'
          ? t('thirdPartyPaymentPage.addChannelTitleDeposit')
          : t('thirdPartyPaymentPage.editChannelTitleDeposit')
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
          <ChannelLanguageSection remarkMaxLength={DEPOSIT_REMARK_MAX} />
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
                value: '1',
                label: t('thirdPartyPaymentPage.joinType1'),
                disabled: true,
              },
              {
                value: '2',
                label: t('thirdPartyPaymentPage.joinType2'),
                disabled: mode === 'edit',
              },
            ]}
          />
          <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
            <FormSelect
              name="currency"
              label={t('thirdPartyPaymentPage.currency')}
              placeholder={t('thirdPartyPaymentPage.currencyPlaceholder')}
              options={currencyOptions}
            />
            {payJoinType === '1' && (
              <FormInput
                name="payUrl"
                label={t('thirdPartyPaymentPage.payUrl')}
                placeholder={t('thirdPartyPaymentPage.payUrlPlaceholder')}
                maxLength={128}
              />
            )}
            {payJoinType === '2' && (
              <FormInput
                name="apiUrl"
                label={t('thirdPartyPaymentPage.apiUrl')}
                placeholder={t('thirdPartyPaymentPage.apiUrlOpenPlaceholder')}
                maxLength={128}
              />
            )}
            {payJoinType === '0' && (
              <>
                <FormSelect
                  name="payWay"
                  label={t('thirdPartyPaymentPage.payWay')}
                  placeholder={t('common.pleaseSelect')}
                  options={[
                    { value: '1', label: 'UNIOTC' },
                    { value: '2', label: 'MyPay' },
                  ]}
                />
                <FormInput
                  name="mchId"
                  label={t('thirdPartyPaymentPage.mchId')}
                  placeholder={t('thirdPartyPaymentPage.mchIdPlaceholder')}
                  maxLength={32}
                />
                <FormInput
                  name="apiUrl"
                  label={t('thirdPartyPaymentPage.apiUrl')}
                  placeholder={t('thirdPartyPaymentPage.apiUrlPlaceholder')}
                  maxLength={64}
                />
                <FormInput
                  name="enterSecret"
                  label={t('thirdPartyPaymentPage.enterSecret')}
                  placeholder={t('thirdPartyPaymentPage.enterSecretPlaceholder')}
                  maxLength={64}
                />
                <FormInput
                  name="backSecret"
                  label={t('thirdPartyPaymentPage.backSecret')}
                  placeholder={t('thirdPartyPaymentPage.backSecretPlaceholder')}
                  maxLength={64}
                />
                <FormSelect
                  name="payType"
                  label={t('thirdPartyPaymentPage.payType')}
                  placeholder={t('common.pleaseSelect')}
                  options={payTypeOptions}
                />
              </>
            )}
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
            <FormSelect
              name="cashierOpenScheme"
              label={t('thirdPartyPaymentPage.cashierOpenScheme')}
              placeholder={t('common.pleaseSelect')}
              options={[
                { value: '1', label: t('thirdPartyPaymentPage.cashierOpenSchemeIframe') },
                { value: '2', label: t('thirdPartyPaymentPage.cashierOpenSchemeNewTab') },
              ]}
            />
          </div>
          {payJoinType === '1' && (
            <div className="text-muted-foreground text-xs">
              {t('thirdPartyPaymentPage.payUrlTip')}
            </div>
          )}
        </section>

        {/* 金额与汇率 */}
        <CurrencyLimitSection mode="deposit" currencyOptions={currencyOptions} />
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
        <CommissionSection mode="deposit" currencyOptions={currencyOptions} />

        {/* 通道可用时间 */}
        <AvailableTimeSection />

        {/* 其他设置 */}
        <section className="space-y-4 rounded-md border p-4">
          <div className="text-sm font-medium">{t('thirdPartyPaymentPage.otherSettings')}</div>
          <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
            <FormInput
              name="amountDigits"
              label={t('thirdPartyPaymentPage.amountDigits')}
              placeholder={t('thirdPartyPaymentPage.amountDigitsPlaceholder')}
              onInput={event =>
                applyInputNormalizer(event.currentTarget, normalizeAmountDigitsInput)
              }
            />
            <FormRadio
              name="needVerify"
              label={t('thirdPartyPaymentPage.needVerifyDeposit')}
              options={[
                { value: '0', label: t('thirdPartyPaymentPage.needVerifyNo') },
                { value: '1', label: t('thirdPartyPaymentPage.needVerifyYes') },
              ]}
            />
            <FormSwitch
              name="digitsCompensate"
              label={t('thirdPartyPaymentPage.digitsCompensate')}
              description={t('thirdPartyPaymentPage.digitsCompensateTip')}
            />
            <FormInput
              name="inRemark"
              label={t('thirdPartyPaymentPage.inRemark')}
              placeholder={t('thirdPartyPaymentPage.inRemarkPlaceholder')}
              maxLength={10}
              disabled={needVerify === '1'}
            />
            <FormInput
              name="forClientId"
              label={t('thirdPartyPaymentPage.forClientId')}
              placeholder={t('thirdPartyPaymentPage.forClientIdTip')}
              maxLength={128}
            />
          </div>
          <ApplicableUserSection />
        </section>
      </RrhForm>
    </RrhDialog>
  );
};
