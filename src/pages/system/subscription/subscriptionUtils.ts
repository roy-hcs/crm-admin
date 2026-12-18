/**
 * 订阅管理 · 展示与图表纯函数
 *
 * 口径对齐旧模板 `system/subscription/subscription.html` 的
 * formatNumber / formatThousands / calcDateOffset / 直方图绘制逻辑。
 */

/** 直方图展示的天数（0~364 天，对应后端 bucketCounts 的 0~364 桶） */
export const HISTOGRAM_DAY_COUNT = 365;

/** 直方图柱高上限（百分比，预留顶部空间） */
export const HISTOGRAM_MAX_HEIGHT = 94;

/** 直方图柱高下限（百分比，避免 0 值柱完全不可见） */
export const HISTOGRAM_MIN_HEIGHT = 0.5;

export interface DateOffsetParts {
  year: number;
  month: number;
  day: number;
  dateStr: string;
}

export interface HistogramBar {
  dayIndex: number;
  count: number;
  /** 柱高百分比（0.5 ~ 94） */
  height: number;
  /** 是否落在活跃窗口期内 */
  active: boolean;
}

/** 千分位格式化（null/空 → "0"，非数字原样返回） */
export function formatThousands(value: number | string | null | undefined): string {
  if (value == null || value === '') return '0';
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 数值格式化（整数原样，小数最多保留两位并去尾零；null/空 → "0"） */
export function formatNumber(value: number | string | null | undefined): string {
  if (value == null || value === '') return '0';
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  return num % 1 === 0 ? String(num) : String(parseFloat(num.toFixed(2)));
}

/** 缺失文本统一显示 "--" */
export function formatDisplayText(value: string | null | undefined): string {
  return value == null || value === '' ? '--' : value;
}

/** 配额进度百分比（0~100，total 为空或 <=0 时返回 0） */
export function computeQuotaPercent(
  used: number | string | null | undefined,
  total: number | null | undefined,
): number {
  if (total == null || total <= 0) return 0;
  const usedNum = Number(used ?? 0);
  if (Number.isNaN(usedNum)) return 0;
  return Math.min(100, Math.max(0, (usedNum / total) * 100));
}

/**
 * 以 `yyyy-MM-dd` 为基准向前偏移 `daysBack` 天。
 * 使用 UTC 做纯日期加减，避免本地时区 / 夏令时导致日期偏移。
 */
export function calcDateOffset(
  baseDateStr: string | null | undefined,
  daysBack: number,
): DateOffsetParts {
  const now = new Date();
  const fallback: DateOffsetParts = {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
    dateStr: '',
  };
  if (!baseDateStr) return fallback;

  const parts = baseDateStr.split('-');
  if (parts.length < 3) return fallback;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return fallback;

  const date = new Date(Date.UTC(year, month - 1, day - daysBack));
  const m = date.getUTCMonth() + 1;
  const dt = date.getUTCDate();
  return {
    year: date.getUTCFullYear(),
    month: m,
    day: dt,
    dateStr: `${date.getUTCFullYear()}-${m < 10 ? `0${m}` : m}-${dt < 10 ? `0${dt}` : dt}`,
  };
}

/** 构建 0~364 天直方图柱数据 */
export function buildHistogramBars(
  bucketCounts: Record<string, number> | null | undefined,
  activeWindowDays: number,
): HistogramBar[] {
  const counts: number[] = [];
  let max = 1;
  for (let i = 0; i < HISTOGRAM_DAY_COUNT; i++) {
    const value = Number(bucketCounts?.[String(i)]) || 0;
    counts.push(value);
    if (value > max) max = value;
  }
  return counts.map((count, dayIndex) => ({
    dayIndex,
    count,
    height: Math.max(HISTOGRAM_MIN_HEIGHT, (count / max) * HISTOGRAM_MAX_HEIGHT),
    active: dayIndex < activeWindowDays,
  }));
}

/** 活跃窗口期分界虚线位置（百分比）；不在 (0, 365) 区间时返回 null */
export function getHistogramSplitPercent(activeWindowDays: number): number | null {
  if (activeWindowDays > 0 && activeWindowDays < HISTOGRAM_DAY_COUNT) {
    return (activeWindowDays / HISTOGRAM_DAY_COUNT) * 100;
  }
  return null;
}

/** 悬停提示日期文案：中文为「M月D日」，其它语言为 yyyy-MM-dd */
export function formatActivityDate(parts: DateOffsetParts, isZh: boolean): string {
  return isZh ? `${parts.month}月${parts.day}日` : parts.dateStr;
}

/** 环形图活跃占比（0~100），非法值按 0 处理 */
export function normalizeActiveRateShare(activeRate: string | null | undefined): number {
  const rate = parseFloat(activeRate ?? '0') || 0;
  return Math.min(100, Math.max(0, rate));
}

/** 活跃占比展示文本（null/空 → "0.00"） */
export function formatActiveRate(activeRate: string | null | undefined): string {
  return activeRate == null || activeRate === '' ? '0.00' : activeRate;
}
