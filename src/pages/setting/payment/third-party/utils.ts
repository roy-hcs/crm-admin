/**
 * 第三方支付设置 · 表单值与输入规范化工具。
 *
 * 旧页使用 jQuery `serializeArray` + 内联正则限制输入，这里统一收敛为纯函数，
 * 供入金 / 出金两个弹窗共用，避免两处正则、schema 骨架与序列化逻辑漂移。
 */
import type { TFunction } from 'i18next';
import * as z from 'zod';
import type {
  ChannelFormBase,
  ChannelLanguage,
  ChannelLanguageFormValue,
  SpecificCurrencyCommissionFormRow,
} from '@/api/hooks/setting/thirdPartyPayment';

const DECIMAL_2_PATTERN = /^\d+(\.\d{0,2})?$/;
const DECIMAL_4_PATTERN = /^\d+(\.\d{0,4})?$/;
const SIGNED_DECIMAL_4_PATTERN = /^-?\d+(\.\d{1,4})?$/;
const INTEGER_PATTERN = /^\d+$/;

export const FORM_PATTERNS = {
  decimal2: DECIMAL_2_PATTERN,
  decimal4: DECIMAL_4_PATTERN,
  signedDecimal4: SIGNED_DECIMAL_4_PATTERN,
  integer: INTEGER_PATTERN,
} as const;

/** 任意值 → 表单字符串（null/undefined → 空串） */
export function toFormString(value: number | string | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}

/** 金额类字段（库表 decimal(16,2)）→ 表单字符串，回显固定保留 2 位小数；<=0 视为未配置（后端空值落库为 -1） */
export function toAmountFormString(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '';
  return num.toFixed(2);
}

/** 手续费类字段（库表 decimal(16,4)）→ 表单字符串，回显固定保留 4 位小数；负数视为未配置（后端空值落库为 -1） */
export function toCommissionFormString(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return '';
  return num.toFixed(4);
}

/** 排序字段（后端空值落库为 -1，表单只允许 >=1）→ 表单字符串 */
export function toSortFormString(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '';
  return String(num);
}

/** 后端 Boolean / 0|1 → 表单 '1' | '0' */
export function toStatusFormValue(status: unknown): '1' | '0' {
  return status === true || Number(status) === 1 ? '1' : '0';
}

/** 支付金额小数位精度：旧页仅允许单个 0-8 数字，其它输入清空 */
export function normalizeAmountDigitsInput(value: string): string {
  const matched = value.match(/^[0-8]$/);
  return matched ? matched[0] : '';
}

/** 汇率浮动：允许负数与最多 4 位小数（对齐旧页 `^-?\d*(\.\d{0,4})?`） */
export function normalizeSignedDecimal4Input(value: string): string {
  const matched = value.match(/^-?\d*(\.\d{0,4})?/);
  return matched ? matched[0] : '';
}

/** 非负整数输入（排序等） */
export function normalizeUnsignedIntegerInput(value: string): string {
  return value.replace(/\D/g, '');
}

/** 字符串 → 可选数字（空串 / 非数字 → undefined） */
export function toOptionalNumberValue(value: string | null | undefined): number | undefined {
  const trimmed = (value ?? '').trim();
  if (trimmed === '') return undefined;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : undefined;
}

/** 空表单语言行（按字典项生成） */
export function createEmptyLanguageRow(
  language: string,
  languageName: string,
  channelName = '',
): ChannelLanguageFormValue {
  return { id: null, language, languageName, channelName, remark: '' };
}

/** 按字典语言顺序拼装语言行（与旧页一致：保存值按 language 对齐，缺省补空行） */
export function buildLanguageRows(
  options: Array<{ value: string; label: string }>,
  saved: ChannelLanguage[],
  fallbackName = '',
): ChannelLanguageFormValue[] {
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

/** 富文本 HTML 的纯文本内容（旧页按 `$('<div>').html(code).text()` 统计字数） */
export function getRichTextPlainText(html: string): string {
  if (!html) return '';
  if (typeof DOMParser !== 'undefined') {
    return new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';
  }
  return html.replace(/<[^>]*>/g, '');
}

/** 富文本 HTML 的纯文本字数 */
export function getRichTextPlainTextLength(html: string): number {
  return getRichTextPlainText(html).length;
}

/** 编辑器空内容（如 `<p><br></p>`）归一为空串，避免空提示落库成无意义 HTML */
export function normalizeRichTextHtml(html: string): string {
  if (!html) return '';
  if (getRichTextPlainText(html).trim() === '' && !/<img\b/i.test(html)) return '';
  return html;
}

/** 通道语言配置提交体（过滤空行、保留已存 id） */
export function buildLanguagesPayload(rows: ChannelLanguageFormValue[]) {
  return rows.map(row => ({
    ...(row.id !== null && row.id !== undefined ? { id: row.id } : {}),
    language: row.language,
    channelName: row.channelName.trim(),
    remark: row.remark,
  }));
}

/** 特定货币手续费提交串（按比例 / 固定模式分流，无有效行提交空串） */
export function buildSpecificCommissionsPayload(
  rows: SpecificCurrencyCommissionFormRow[],
  isRateMode: boolean,
): string {
  const specificCommissions = rows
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
  return specificCommissions.length > 0 ? JSON.stringify(specificCommissions) : '';
}

/** 通道可用时间提交串（未开启提交空串） */
export function buildAvailableTimeConfig(
  data: Pick<
    ChannelFormBase,
    'timeEnabled' | 'availMode' | 'availStartTime' | 'availEndTime' | 'availWeekdays'
  >,
): string {
  if (data.timeEnabled !== '1') return '';
  return JSON.stringify({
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
  });
}

/** 校验手续费默认区间与特定货币手续费区间 */
export function addCommissionRangeIssues(
  data: Pick<
    ChannelFormBase,
    'commissionMod' | 'minCommission' | 'maxCommission' | 'specificCurrencyCommissions'
  >,
  ctx: z.RefinementCtx,
  t: TFunction,
) {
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
}

/** 校验可用时间区间 */
export function addAvailableTimeIssues(
  data: Pick<ChannelFormBase, 'timeEnabled' | 'availStartTime' | 'availEndTime'>,
  ctx: z.RefinementCtx,
  t: TFunction,
) {
  if (data.timeEnabled !== '1') return;
  if (!data.availStartTime || !data.availEndTime || data.availEndTime <= data.availStartTime) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['availEndTime'],
      message: t('thirdPartyPaymentPage.availableTimeEndError'),
    });
  }
}

/**
 * 入金 / 出金弹窗共用的 schema 字段与校验器。
 * 两个弹窗的差异字段（payJoinType、金额限制、角色/适用用户等）由各自补充。
 */
export function createChannelFormSchemaParts(t: TFunction, remarkMaxLength: number) {
  const decimal2Field = z
    .string()
    .refine(value => value === '' || FORM_PATTERNS.decimal2.test(value), {
      message: t('thirdPartyPaymentPage.decimalInvalid'),
    });

  // 手续费字段放宽到 4 位小数：兼容编辑回显的库表 decimal(16,4) 标度值（如 1.5000），
  // 输入侧仍按旧页限制 2 位小数。
  const decimal4Field = z
    .string()
    .refine(value => value === '' || FORM_PATTERNS.decimal4.test(value), {
      message: t('thirdPartyPaymentPage.decimal4Invalid'),
    });

  const fields = {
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
          const remarkLength = getRichTextPlainTextLength(row.remark);
          if (remarkLength > remarkMaxLength) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: [index, 'remark'],
              message: t('thirdPartyPaymentPage.remarkTooLong', {
                max: remarkMaxLength,
                current: remarkLength,
              }),
            });
          }
        });
      }),
    sort: z
      .string()
      .refine(
        value =>
          value === '' || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 999999999),
        { message: t('thirdPartyPaymentPage.sortInvalid') },
      ),
    status: z.enum(['0', '1']),
    logo: z.custom<File | string | null>(() => true),
    restrictCurrency: z.enum(['1', '2']),
    minWithdraw: decimal2Field,
    maxWithdraw: decimal2Field,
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
    amountDigits: z.string().refine(value => value === '' || /^[0-8]$/.test(value), {
      message: t('thirdPartyPaymentPage.amountDigitsInvalid'),
    }),
  };

  return { decimal2Field, decimal4Field, fields };
}
