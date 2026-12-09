import { describe, expect, it } from 'vitest';

import { calculateActualFee, formatFeeValue, normalizeFeeAmount, resolveFeeTriple } from './types';

describe('手续费三列计算与展示', () => {
  it('减免为 0 或未返回时，实际手续费取标准', () => {
    expect(calculateActualFee('10', '0')).toBe('10');
    expect(calculateActualFee('10', null)).toBe('10');
  });

  it('浮点相减按 5 位精度正确截断（0.3-0.1 不得得到 0.19999）', () => {
    expect(calculateActualFee(10.3, 10.1)).toBe('0.2');
    expect(calculateActualFee(1, 0.3)).toBe('0.7');
  });

  it('实际手续费不会为负数', () => {
    expect(calculateActualFee('1', '2')).toBe('0');
  });

  it('字符串金额保留后端精度，避免 10.00 显示为 10', () => {
    expect(normalizeFeeAmount('10.00')).toBe('10.00');
    expect(normalizeFeeAmount(10)).toBe('10');
  });

  it('字段未返回时渲染占位符，不阻断展示', () => {
    const triple = resolveFeeTriple({ fee: '10', feeCurrency: 'USD' }, 'out');
    expect(triple.standard).toBe('10');
    expect(triple.reduced).toBeNull();
    expect(triple.actual).toBeNull();
  });

  it('缺失金额只显示 --，不暴露内部口径、不拼接币种', () => {
    expect(formatFeeValue(null, 'USD')).toBe('--');
    expect(formatFeeValue(undefined, 'USD')).toBe('--');
    expect(formatFeeValue('', 'USD')).toBe('--');
    expect(formatFeeValue('--', 'USD')).toBe('--');
    expect(formatFeeValue(null, '')).toBe('--');
  });

  it('有金额时正常拼接币种', () => {
    expect(formatFeeValue('10.00', 'USD')).toBe('10.00 USD');
    expect(formatFeeValue('0.2', 'USD')).toBe('0.2 USD');
    expect(formatFeeValue('10', '')).toBe('10');
  });
});
