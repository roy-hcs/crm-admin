import { memo, useMemo, useRef, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import {
  HISTOGRAM_DAY_COUNT,
  buildHistogramBars,
  calcDateOffset,
  formatActivityDate,
  formatThousands,
  getHistogramSplitPercent,
  type HistogramBar,
} from '../subscriptionUtils';

/** 365 根柱与分界虚线单独 memo，避免悬停 tooltip 更新时重复创建 365 个 rect */
const HistogramBars = memo(function HistogramBars({
  bars,
  splitPercent,
}: {
  bars: HistogramBar[];
  splitPercent: number | null;
}) {
  return (
    <>
      {bars.map(bar => (
        <rect
          key={bar.dayIndex}
          x={`${(bar.dayIndex * 100) / HISTOGRAM_DAY_COUNT}%`}
          y={`${100 - bar.height}%`}
          width={`${(100 / HISTOGRAM_DAY_COUNT) * 0.8}%`}
          height={`${bar.height}%`}
          className={cn(bar.active ? 'fill-primary' : 'fill-muted-foreground opacity-50')}
        />
      ))}
      {splitPercent != null && (
        <line
          x1={`${splitPercent}%`}
          x2={`${splitPercent}%`}
          y1="0%"
          y2="100%"
          className="stroke-muted-foreground"
          strokeWidth="1"
          strokeDasharray="3,3"
        />
      )}
    </>
  );
});

type ActivityHistogramProps = {
  bucketCounts?: Record<string, number> | null;
  activeWindowDays: number;
  statDate?: string | null;
};

type TipState = {
  dayIndex: number;
  left: number;
  top: number;
};

/** 最近登录／注册分布直方图（0~364 天，悬停显示日期 / 天数 / 人数 / 活跃状态） */
export function ActivityHistogram({
  bucketCounts,
  activeWindowDays,
  statDate,
}: ActivityHistogramProps) {
  const { t, i18n } = useTranslation();
  const svgRef = useRef<SVGSVGElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<TipState | null>(null);

  const bars = useMemo(
    () => buildHistogramBars(bucketCounts, activeWindowDays),
    [bucketCounts, activeWindowDays],
  );
  const splitPercent = getHistogramSplitPercent(activeWindowDays);

  const handleMouseMove = (event: MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const bounds = svg.getBoundingClientRect();
    if (!bounds.width) return;

    const mouseX = event.clientX - bounds.left;
    const dayIndex = Math.max(
      0,
      Math.min(HISTOGRAM_DAY_COUNT - 1, Math.floor((mouseX / bounds.width) * HISTOGRAM_DAY_COUNT)),
    );

    let left = mouseX + 12;
    let top = event.clientY - bounds.top - 36;
    const wrap = svg.parentElement;
    if (wrap) {
      const wrapBounds = wrap.getBoundingClientRect();
      const tipWidth = tipRef.current?.offsetWidth ?? 0;
      left = Math.max(
        4,
        Math.min(event.clientX - wrapBounds.left + 12, wrapBounds.width - tipWidth - 4),
      );
      top = Math.max(4, event.clientY - wrapBounds.top - 36);
    }
    setTip({ dayIndex, left, top });
  };

  const tipContent = (() => {
    if (!tip) return null;
    const bar = bars[tip.dayIndex];
    const dateInfo = calcDateOffset(statDate, tip.dayIndex);
    const dateDisplay = formatActivityDate(dateInfo, i18n.language.startsWith('zh'));
    const statusText = bar.active
      ? t('subscriptionPage.activity.legendActive')
      : t('subscriptionPage.activity.legendInactive');
    return t('subscriptionPage.activity.tip', {
      date: dateDisplay,
      days: tip.dayIndex,
      users: formatThousands(bar.count),
      status: statusText,
    });
  })();

  return (
    <div className="relative">
      <div className="relative border-b pt-2">
        <svg
          ref={svgRef}
          data-testid="subscription-activity-histogram"
          className="block h-40 w-full cursor-crosshair overflow-visible"
          aria-label={t('subscriptionPage.activity.distribution')}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setTip(null)}
        >
          <HistogramBars bars={bars} splitPercent={splitPercent} />
        </svg>
        {tip && (
          <div
            ref={tipRef}
            data-testid="subscription-activity-tip"
            className="bg-card text-foreground pointer-events-none absolute z-10 rounded border px-3 py-1.5 text-xs whitespace-nowrap shadow-md"
            style={{ left: tip.left, top: tip.top }}
          >
            {tipContent}
          </div>
        )}
      </div>
      <div className="text-muted-foreground mt-2 flex justify-between text-xs">
        <span>{t('subscriptionPage.activity.axisStart')}</span>
        <span>{t('subscriptionPage.activity.axisEnd')}</span>
      </div>
    </div>
  );
}
