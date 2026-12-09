/**
 * 入金/出金审核「手续费三列」类型定义
 *
 * 口径来源：旧版 crmDepositVerify/detail.html、crmWithdrawVerify/detail.html；
 * 漂移清单 drift-03 / §15 / §16：
 * - 标准 fee / 减免 reduceFee / 实际 actualFee 三列展示
 * - displayInMoneyFee / displayOutMoneyFee 控制详情是否展示
 * - 实时联动计算按 5 位小数；减免为 0 时实际手续费直接取标准
 *
 * 字段均为可选以兼容旧数据；缺失时页面渲染 '--'，不阻断审核流程。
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
  /** 入金手续费的展示币种（旧版入金列表/详情优先使用该字段） */
  commissionCurrency?: string | null;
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
  /** 三列可能使用不同币种，按旧页面逐列展示 */
  standardCurrency: string;
  reducedCurrency: string;
  actualCurrency: string;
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

function truncateFeeAmount(value: number, scale: number): number {
  const factor = 10 ** scale;
  return Math.trunc(Number((value * factor).toFixed(6))) / factor;
}

/**
 * 按 currencyPair 方向换算金额（A/B 表示 1 A = rate B）。
 * 同币种、汇率无效或币种对方向不匹配时返回原金额，与旧页面
 * convertByCurrencyPair 保持一致。
 */
export function convertFeeAmount(
  amount: FeeAmount,
  fromCurrency: string | null | undefined,
  toCurrency: string | null | undefined,
  rate: FeeAmount,
  currencyPair: string | null | undefined,
  scale = FEE_CALC_SCALE,
): number | null {
  const value = toNumber(amount);
  if (value === null) return null;
  const from = fromCurrency?.trim();
  const to = toCurrency?.trim();
  if (!from || !to || from === to) return value;

  const rateNum = toNumber(rate);
  const [source, target] = (currencyPair ?? '').split('/').map(item => item.trim());
  if (rateNum === null || rateNum <= 0 || !source || !target) return value;

  let converted = value;
  if (source === from && target === to) {
    converted = value * rateNum;
  } else if (source === to && target === from) {
    converted = value / rateNum;
  }
  return truncateFeeAmount(converted, scale);
}

export interface FeeActualInput {
  fee: FeeAmount;
  reduceFee: FeeAmount;
  feeCurrency?: string | null;
  reduceFeeCurrency?: string | null;
  rate?: FeeAmount;
  currencyPair?: string | null;
  scale?: number;
}

/**
 * 跨币种计算实际手续费：先把标准手续费换算到减免币种，减去减免后再换算回标准币种。
 * 用于减免币种与标准手续费币种不一致的出金单。
 */
export function calculateActualFeeByCurrency(input: FeeActualInput): string | null {
  const scale = input.scale ?? FEE_CALC_SCALE;
  const standard = toNumber(input.fee);
  if (standard === null || standard < 0) return null;
  const reduce = toNumber(input.reduceFee);
  // 负减免是非法输入，按无减免处理，绝不能把 actualFee 放大
  if (reduce === null || reduce === 0 || reduce < 0) {
    return normalizeFeeAmount(standard, scale);
  }

  const feeInReduceCurrency = convertFeeAmount(
    standard,
    input.feeCurrency,
    input.reduceFeeCurrency,
    input.rate,
    input.currencyPair,
    scale,
  );
  if (feeInReduceCurrency === null) return null;

  const actualInReduceCurrency = Math.max(feeInReduceCurrency - reduce, 0);
  const actual = convertFeeAmount(
    actualInReduceCurrency,
    input.reduceFeeCurrency,
    input.feeCurrency,
    input.rate,
    input.currencyPair,
    scale,
  );
  return actual === null ? null : normalizeFeeAmount(truncateFeeAmount(actual, scale), scale);
}

export interface FeeReductionInput {
  fee: FeeAmount;
  /** 最大减免额（后端 verifyDetail 返回的 maxReduceFee） */
  maxReduceFee: FeeAmount;
  feeCurrency?: string | null;
  reduceFeeCurrency?: string | null;
  rate?: FeeAmount;
  currencyPair?: string | null;
  scale?: number;
  /** 实际手续费最终展示精度（后端 digits） */
  actualScale?: number;
}

/**
 * 旧页面 computeReduceFeeAndActualFee 的等价实现：
 * 减免 = min(标准手续费换算到减免币种, 最大减免额)；
 * 实际 = (换算后的标准手续费 - 减免) 换算回标准手续费币种。
 */
export function calculateFeeReduction(
  input: FeeReductionInput,
): { reduceFee: string; actualFee: string } | null {
  const scale = input.scale ?? FEE_CALC_SCALE;
  const standard = toNumber(input.fee);
  const maxReduceFee = toNumber(input.maxReduceFee);
  if (standard === null || standard < 0 || maxReduceFee === null || maxReduceFee < 0) {
    return null;
  }

  const feeInReduceCurrency = convertFeeAmount(
    standard,
    input.feeCurrency,
    input.reduceFeeCurrency,
    input.rate,
    input.currencyPair,
    scale,
  );
  if (feeInReduceCurrency === null) return null;

  const reduceFee = Math.min(Math.max(feeInReduceCurrency, 0), maxReduceFee);
  const reduceFeeText = normalizeFeeAmount(truncateFeeAmount(reduceFee, scale), scale) ?? '0';

  const actualInReduceCurrency = Math.max(feeInReduceCurrency - reduceFee, 0);
  const actualInFeeCurrency =
    reduceFee === 0
      ? standard
      : convertFeeAmount(
          actualInReduceCurrency,
          input.reduceFeeCurrency,
          input.feeCurrency,
          input.rate,
          input.currencyPair,
          scale,
        );
  if (actualInFeeCurrency === null) return null;

  const actualScale = input.actualScale ?? scale;
  const actualFeeText =
    normalizeFeeAmount(truncateFeeAmount(actualInFeeCurrency, actualScale), actualScale) ?? '0';
  return { reduceFee: reduceFeeText, actualFee: actualFeeText };
}

/**
 * 实际手续费 = 标准 - 减免（同币种）。
 * 减免未返回 / 为 0 / 为负数时直接取标准（§16 的 0 边界修复），并按 5 位精度截断。
 */
export function calculateActualFee(
  fee: FeeAmount,
  reduceFee: FeeAmount,
  scale = FEE_CALC_SCALE,
): string | null {
  const standard = toNumber(fee);
  if (standard === null) return null;
  const reduce = toNumber(reduceFee);
  if (reduce === null || reduce === 0 || reduce < 0) {
    return normalizeFeeAmount(standard, scale);
  }
  // 先消除浮点尾差再截断：0.3-0.1 的二进制结果是 0.19999999999999998，
  // 直接 Math.trunc(*factor) 会错误得到 0.19999。
  const actual = truncateFeeAmount(standard - reduce, scale);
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
 * surface 用于区分列表与详情：旧页面出金列表与详情的减免/实际币种口径不同。
 */
export function resolveFeeTriple(
  source: FeeTripleSource,
  kind: 'in' | 'out',
  surface: 'list' | 'detail' = 'list',
): FeeTriple {
  const visible =
    kind === 'in'
      ? isDisplayEnabled(source.displayInMoneyFee)
      : isDisplayEnabled(source.displayOutMoneyFee);
  const standard = normalizeFeeAmount(source.fee);
  const reduced = normalizeFeeAmount(source.reduceFee);
  const actual =
    normalizeFeeAmount(source.actualFee) ??
    (toNumber(source.reduceFee) === null ? null : calculateActualFee(source.fee, source.reduceFee));

  const feeCurrency = source.feeCurrency || '';
  const reduceFeeCurrency = source.reduceFeeCurrency || feeCurrency;
  const commissionCurrency = source.commissionCurrency || feeCurrency;

  // 入金三列统一用 commissionCurrency；出金列表标准/减免用 feeCurrency、实际用
  // reduceFeeCurrency；出金详情标准/实际用 feeCurrency、减免用 reduceFeeCurrency。
  const standardCurrency = kind === 'in' ? commissionCurrency : feeCurrency;
  const reducedCurrency =
    kind === 'in' ? commissionCurrency : surface === 'detail' ? reduceFeeCurrency : feeCurrency;
  const actualCurrency =
    kind === 'in' ? commissionCurrency : surface === 'detail' ? feeCurrency : reduceFeeCurrency;

  return {
    standard: standard ?? FEE_EMPTY_PLACEHOLDER,
    reduced,
    actual,
    standardCurrency,
    reducedCurrency,
    actualCurrency,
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
