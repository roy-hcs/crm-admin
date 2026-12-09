/**
 * 入金/出金审核「手续费三列」类型定义
 *
 * 口径来源：旧版 crmDepositVerify/detail.html、crmWithdrawVerify/detail.html；
 * 漂移清单 drift-03 / §15 / §16：
 * - 标准 fee / 减免 reduceFee / 实际 actualFee 三列展示
 * - displayInMoneyFee / displayOutMoneyFee 控制详情是否展示
 * - 实时联动计算按 5 位小数；减免为 0 时实际手续费直接取标准
 *
 * 后端字段尚未确认返回时，这些字段全部可选，页面渲染 '--'，不阻断审核流程。
 */

/** 后端金额字段可能是字符串、数字或 null */
export type FeeAmount = string | number | null | undefined;

/** 后端手续费三列原始字段（列表行 / 详情 detail 都按此形状收敛） */
export interface FeeTripleSource {
  /** 标准手续费 */
  fee?: FeeAmount;
  /** 减免手续费；null/未返回表示后端尚未提供该字段 */
  reduceFee?: FeeAmount;
  /** 实际手续费；未返回时前端按规则推导 */
  actualFee?: FeeAmount;
  feeCurrency?: string | null;
  /** 减免手续费币种（CAP-17654 续新增，可能与标准手续费币种不同） */
  reduceFeeCurrency?: string | null;
  /** 入金审核详情展示开关 */
  displayInMoneyFee?: boolean | number | string | null;
  /** 出金审核详情展示开关 */
  displayOutMoneyFee?: boolean | number | string | null;
}

/** 计算精度：旧版 §16 由 2 位修正为 5 位 */
export const FEE_CALC_SCALE = 5;

/** 字段未返回时的占位符 */
export const FEE_EMPTY_PLACEHOLDER = '--';

/** 三列的 UI 展示值；reduced/actual 为 null 时渲染占位符 */
export interface FeeTriple {
  standard: string;
  reduced: string | null;
  actual: string | null;
  currency: string;
  visible: boolean;
}

function toNumber(value: FeeAmount): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

/**
 * 金额归一为字符串。
 * 字符串原样返回（保留后端给出的 "10.00" 等精度，避免展示回归），
 * 仅数字走 5 位小数收敛并去除末尾无意义的 0。
 */
export function normalizeFeeAmount(value: FeeAmount, scale = FEE_CALC_SCALE): string | null {
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return value.trim();
  }
  const num = toNumber(value);
  if (num === null) return null;
  return Number(num.toFixed(scale)).toString();
}

/**
 * 实际手续费 = 标准 - 减免。
 * 减免未返回 / 为 0 时直接取标准（§16 的 0 边界修复），并按 5 位精度截断。
 */
export function calculateActualFee(
  fee: FeeAmount,
  reduceFee: FeeAmount,
  scale = FEE_CALC_SCALE,
): string | null {
  const standard = toNumber(fee);
  if (standard === null) return null;
  const reduce = toNumber(reduceFee);
  if (reduce === null || reduce === 0) return normalizeFeeAmount(standard, scale);
  const factor = 10 ** scale;
  // 先消除浮点尾差再截断：0.3-0.1 的二进制结果是 0.19999999999999998，
  // 直接 Math.trunc(*factor) 会错误得到 0.19999。
  const scaled = Number(((standard - reduce) * factor).toFixed(6));
  const actual = Math.trunc(scaled) / factor;
  return normalizeFeeAmount(Math.max(actual, 0), scale);
}

function isDisplayEnabled(value: boolean | number | string | null | undefined): boolean {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value === 'boolean') return value;
  return Number(value) !== 0;
}

/**
 * 后端原始字段 → 三列展示值。
 * kind='in' 为入金审核，'out' 为出金审核，分别读取不同展示开关。
 */
export function resolveFeeTriple(source: FeeTripleSource, kind: 'in' | 'out'): FeeTriple {
  const visible =
    kind === 'in'
      ? isDisplayEnabled(source.displayInMoneyFee)
      : isDisplayEnabled(source.displayOutMoneyFee);
  const standard = normalizeFeeAmount(source.fee);
  const reduced = normalizeFeeAmount(source.reduceFee);
  const actual =
    normalizeFeeAmount(source.actualFee) ??
    (toNumber(source.reduceFee) === null ? null : calculateActualFee(source.fee, source.reduceFee));

  return {
    standard: standard ?? FEE_EMPTY_PLACEHOLDER,
    reduced,
    actual,
    currency: source.reduceFeeCurrency || source.feeCurrency || '',
    visible,
  };
}

/**
 * 手续费单元格展示：金额为 null 或占位符时只显示 '--'，不拼接币种，
 * 避免向用户暴露「后端未返回」这类内部口径，也不出现「-- USD」。
 */
export function formatFeeValue(
  value: string | null | undefined,
  currency: string | null | undefined,
): string {
  if (value == null || value === '' || value === FEE_EMPTY_PLACEHOLDER) {
    return FEE_EMPTY_PLACEHOLDER;
  }
  return `${value} ${currency ?? ''}`.trim();
}
