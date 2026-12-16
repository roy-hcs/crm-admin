/**
 * 第三方支付设置 · 表单值与输入规范化工具。
 *
 * 旧页使用 jQuery `serializeArray` + 内联正则限制输入，这里统一收敛为纯函数，
 * 供入金 / 出金两个弹窗共用，避免两处正则漂移。
 */
import type { ChannelLanguageFormValue } from '@/api/hooks/setting/thirdPartyPayment';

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

/** 是否空字符串 */
export function isBlank(value: string | null | undefined): boolean {
  return !value || value.trim() === '';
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
