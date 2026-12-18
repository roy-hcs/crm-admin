import { describe, expect, it } from 'vitest';
import {
  HISTOGRAM_DAY_COUNT,
  buildHistogramBars,
  calcDateOffset,
  computeQuotaPercent,
  formatActiveRate,
  formatActivityDate,
  formatDisplayText,
  formatNumber,
  formatThousands,
  getHistogramSplitPercent,
  normalizeActiveRateShare,
} from './subscriptionUtils';

/**
 * 订阅管理展示纯函数（旧模板 system/subscription/subscription.html 的
 * formatNumber / formatThousands / calcDateOffset / 直方图柱高口径）。
 */

describe('formatNumber', () => {
  it('null/空串返回 0，整数原样，小数最多两位去尾零', () => {
    // assert: null/'' → '0'；整数原样；小数 toFixed(2) 后去尾零（subscriptionUtils.ts formatNumber）
    expect(formatNumber(null)).toBe('0');
    expect(formatNumber('')).toBe('0');
    expect(formatNumber(12)).toBe('12');
    expect(formatNumber(1.236)).toBe('1.24');
    expect(formatNumber(2.5)).toBe('2.5');
  });

  it('非数字原样返回', () => {
    // assert: Number('abc') 为 NaN → 原样返回字符串
    expect(formatNumber('abc')).toBe('abc');
  });
});

describe('formatThousands', () => {
  it('添加千分位；null/空串为 0；非数字原样', () => {
    // assert: 千分位正则分组；缺失值回落 '0'；NaN 原样（subscriptionUtils.ts formatThousands）
    expect(formatThousands(1234567)).toBe('1,234,567');
    expect(formatThousands(null)).toBe('0');
    expect(formatThousands('')).toBe('0');
    expect(formatThousands('abc')).toBe('abc');
  });
});

describe('formatDisplayText', () => {
  it('缺失文本显示 --', () => {
    // assert: null/'' → '--'，有值原样（subscriptionUtils.ts formatDisplayText）
    expect(formatDisplayText(null)).toBe('--');
    expect(formatDisplayText('')).toBe('--');
    expect(formatDisplayText('旗舰版')).toBe('旗舰版');
  });
});

describe('computeQuotaPercent', () => {
  it('正常比例并钳制到 0~100', () => {
    // assert: used/total*100 后 Math.min(100, Math.max(0, ...))（subscriptionUtils.ts computeQuotaPercent）
    expect(computeQuotaPercent(50, 100)).toBe(50);
    expect(computeQuotaPercent(150, 100)).toBe(100);
    expect(computeQuotaPercent(-5, 100)).toBe(0);
  });

  it('total 缺失或 <=0 时返回 0', () => {
    // assert: total 空 / 0 视为按需购买型，不计算进度（subscriptionUtils.ts computeQuotaPercent 前置守卫）
    expect(computeQuotaPercent(5, 0)).toBe(0);
    expect(computeQuotaPercent(5, null)).toBe(0);
  });
});

describe('calcDateOffset / formatActivityDate', () => {
  it('按 yyyy-MM-dd 向前偏移天数并返回补零日期串', () => {
    // assert: 2026-11-22 前 1 天 = 2026-11-21；前 50 天 = 2026-10-03（UTC 纯日期加减）
    expect(calcDateOffset('2026-11-22', 1)).toEqual({
      year: 2026,
      month: 11,
      day: 21,
      dateStr: '2026-11-21',
    });
    expect(calcDateOffset('2026-11-22', 50)).toEqual({
      year: 2026,
      month: 10,
      day: 3,
      dateStr: '2026-10-03',
    });
  });

  it('跨年偏移正确', () => {
    // assert: 2026-11-22 前 365 天 = 2025-11-22（跨年）
    expect(calcDateOffset('2026-11-22', 365).dateStr).toBe('2025-11-22');
  });

  it('空基准日期返回当天日期且 dateStr 为空串', () => {
    // assert: 无基准日期时 dateStr=''，月/日取当前日期（对齐旧页 calcDateOffset）
    expect(calcDateOffset('', 3).dateStr).toBe('');
  });

  it('中文显示 M月D日，英文显示 yyyy-MM-dd', () => {
    const parts = calcDateOffset('2026-11-22', 50);
    // assert: isZh=true → '10月3日'；false → dateStr '2026-10-03'
    expect(formatActivityDate(parts, true)).toBe('10月3日');
    expect(formatActivityDate(parts, false)).toBe('2026-10-03');
  });
});

describe('buildHistogramBars / getHistogramSplitPercent', () => {
  it('生成 365 根柱：柱高按最大值归一化到 94%，0 值保底 0.5%，活跃窗口内标记 active', () => {
    const bars = buildHistogramBars({ '0': 10, '30': 5 }, 7);
    // assert: 固定 365 天（0~364），桶 365 不参与绘制（HISTOGRAM_DAY_COUNT）
    expect(bars).toHaveLength(HISTOGRAM_DAY_COUNT);
    // assert: 最大桶 10 → 高 94%；dayIndex=0 < 7 → active
    expect(bars[0]).toEqual({ dayIndex: 0, count: 10, height: 94, active: true });
    // assert: 桶 30 为 5 → 高 47%，30 >= 7 → 非活跃
    expect(bars[30]).toEqual({ dayIndex: 30, count: 5, height: 47, active: false });
    // assert: 空桶 0 → 高度下限 0.5%（不归零）
    expect(bars[1]).toEqual({ dayIndex: 1, count: 0, height: 0.5, active: true });
  });

  it('bucketCounts 缺失时全部按 0 处理', () => {
    const bars = buildHistogramBars(null, 30);
    // assert: 无桶数据时每根柱 count=0 / height=0.5
    expect(bars.every(bar => bar.count === 0 && bar.height === 0.5)).toBe(true);
  });

  it('分界虚线仅在窗口期落在 (0, 365) 时返回百分比', () => {
    // assert: 30 天 → 30/365*100；0 与 365 不画虚线
    expect(getHistogramSplitPercent(30)).toBeCloseTo((30 / 365) * 100);
    expect(getHistogramSplitPercent(0)).toBeNull();
    expect(getHistogramSplitPercent(365)).toBeNull();
  });
});

describe('formatActiveRate / normalizeActiveRateShare', () => {
  it('缺失占比显示 0.00，占比钳制到 0~100', () => {
    // assert: null/'' → '0.00'；非数字占比按 0 处理
    expect(formatActiveRate(null)).toBe('0.00');
    expect(formatActiveRate('')).toBe('0.00');
    expect(normalizeActiveRateShare('45.68')).toBe(45.68);
    expect(normalizeActiveRateShare('120')).toBe(100);
    expect(normalizeActiveRateShare('-5')).toBe(0);
    expect(normalizeActiveRateShare(null)).toBe(0);
  });
});
