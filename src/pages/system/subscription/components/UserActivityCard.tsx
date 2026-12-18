import { useTranslation } from 'react-i18next';
import { RrhCard } from '@/components/common/RrhCard';
import type { SubscriptionUserActivityStats } from '@/api/hooks/system/subscription';
import { ActivityHistogram } from './ActivityHistogram';
import {
  formatActiveRate,
  formatDisplayText,
  formatThousands,
  normalizeActiveRateShare,
} from '../subscriptionUtils';

type UserActivityCardProps = {
  stats: SubscriptionUserActivityStats | null;
};

/** 用户活跃统计卡片：顶部三项指标 + 环形占比 + 最近登录/注册分布直方图 */
export function UserActivityCard({ stats }: UserActivityCardProps) {
  const { t } = useTranslation();

  return (
    <div data-testid="subscription-activity-card">
      <RrhCard
        className="border"
        TitleDom={
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-base font-semibold">{t('subscriptionPage.activity.title')}</h2>
            {stats && (
              <div className="text-muted-foreground text-xs whitespace-nowrap">
                {t('subscriptionPage.activity.yesterday')} ·{' '}
                <span className="font-mono">{formatDisplayText(stats.statDate)}</span>
              </div>
            )}
          </div>
        }
      >
        {!stats ? (
          <div className="text-muted-foreground py-8 text-center text-sm">
            {t('subscriptionPage.activity.noData')}
          </div>
        ) : (
          <UserActivityContent stats={stats} />
        )}
      </RrhCard>
    </div>
  );
}

function UserActivityContent({ stats }: { stats: SubscriptionUserActivityStats }) {
  const { t } = useTranslation();
  const windowDays = stats.activeWindowDays ?? 30;
  const rateText = formatActiveRate(stats.activeRate);
  const sharePercent = normalizeActiveRateShare(rateText);
  const totalUsersText = formatThousands(stats.totalUsers);
  const activeUsersText = formatThousands(stats.activeUsers);
  const inactiveUsersText = formatThousands(stats.inactiveUsers);

  return (
    <>
      <div className="bg-muted/50 mb-6 grid grid-cols-1 divide-y rounded-lg md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="px-6 py-4">
          <div className="text-muted-foreground mb-2 text-xs">
            {t('subscriptionPage.activity.window')}
          </div>
          <div className="font-mono text-2xl leading-tight font-semibold">
            {t('subscriptionPage.activity.windowValue', { days: windowDays })}
          </div>
        </div>
        <div className="px-6 py-4">
          <div className="text-muted-foreground mb-2 flex items-center text-xs">
            <i className="bg-primary mr-1.5 inline-block size-2 rounded-[2px]" />
            {t('subscriptionPage.activity.active')}
          </div>
          <div className="text-primary font-mono text-2xl leading-tight font-semibold">
            {activeUsersText}
          </div>
        </div>
        <div className="px-6 py-4">
          <div className="text-muted-foreground mb-2 flex items-center text-xs">
            <i className="bg-muted-foreground/40 mr-1.5 inline-block size-2 rounded-[2px]" />
            {t('subscriptionPage.activity.inactive')}
          </div>
          <div className="font-mono text-2xl leading-tight font-semibold">{inactiveUsersText}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-7 md:grid-cols-[220px_minmax(0,1fr)]">
        <div className="flex flex-col items-center justify-center border-b pb-5 md:border-r md:border-b-0 md:pr-6 md:pb-0">
          <div
            data-testid="subscription-activity-donut"
            role="img"
            aria-label={t('subscriptionPage.activity.donutAria', {
              total: totalUsersText,
              active: activeUsersText,
              inactive: inactiveUsersText,
            })}
            className="size-[150px] rounded-full p-[15px]"
            style={{
              background: `conic-gradient(var(--primary) 0 ${sharePercent}%, var(--border) ${sharePercent}% 100%)`,
            }}
          >
            <div className="bg-card flex size-full flex-col items-center justify-center rounded-full">
              <span className="text-muted-foreground text-xs">
                {t('subscriptionPage.activity.total')}
              </span>
              <strong className="mt-1 font-mono text-xl font-semibold">{totalUsersText}</strong>
            </div>
          </div>
          <div className="text-muted-foreground mt-4 flex items-center gap-2 text-xs">
            <i className="bg-primary inline-block size-2 rounded-[2px]" />
            <span>{t('subscriptionPage.activity.rate')}</span>
            <strong className="text-primary font-mono text-lg font-semibold">{rateText}%</strong>
          </div>
        </div>

        <div className="flex min-w-0 flex-col justify-between">
          <div className="mb-3 flex items-center justify-between">
            <h5 className="text-sm font-medium">{t('subscriptionPage.activity.distribution')}</h5>
            <div className="text-muted-foreground flex gap-3 text-xs">
              <span className="flex items-center">
                <i className="bg-primary mr-1.5 inline-block size-2 rounded-[2px]" />
                {t('subscriptionPage.activity.legendActive')}
              </span>
              <span className="flex items-center">
                <i className="bg-muted-foreground/40 mr-1.5 inline-block size-2 rounded-[2px]" />
                {t('subscriptionPage.activity.legendInactive')}
              </span>
            </div>
          </div>
          <ActivityHistogram
            bucketCounts={stats.bucketCounts}
            activeWindowDays={windowDays}
            statDate={stats.statDate}
          />
        </div>
      </div>
    </>
  );
}
