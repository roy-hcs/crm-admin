import { useTranslation } from 'react-i18next';
import { RrhCard } from '@/components/common/RrhCard';
import type { SubscriptionQuotaItem } from '@/api/hooks/system/subscription';
import { computeQuotaPercent, formatNumber } from '../subscriptionUtils';

type QuotaCardProps = {
  quotas: SubscriptionQuotaItem[];
};

/** 配额卡片：有固定上限时显示 used / total + 进度条，按需购买型仅显示已用量 */
export function QuotaCard({ quotas }: QuotaCardProps) {
  const { t } = useTranslation();

  return (
    <div data-testid="subscription-quota-card" className="mb-6">
      <RrhCard title={t('subscriptionPage.quota.title')} className="border">
        {quotas.length === 0 ? (
          <div className="text-muted-foreground py-8 text-center text-sm">
            {t('subscriptionPage.noData')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {quotas.map((quota, index) => {
              const hasTotal = quota.total != null && quota.total > 0;
              const unit = quota.unit ? ` ${quota.unit}` : '';
              const usedText = formatNumber(quota.used);
              const percent = computeQuotaPercent(quota.used, quota.total);
              return (
                <div
                  key={`${quota.displayName}-${index}`}
                  data-testid="subscription-quota-item"
                  className="rounded-lg border p-5"
                >
                  <div className="mb-2.5 text-sm">{quota.displayName}</div>
                  {hasTotal ? (
                    <>
                      <div className="text-muted-foreground mb-2.5 text-xs">
                        <b className="text-foreground mr-0.5 text-lg font-semibold">{usedText}</b>
                        {' / '}
                        {quota.total}
                        {unit}
                      </div>
                      <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                        <div
                          className="bg-primary h-full rounded-full"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </>
                  ) : (
                    <div className="text-muted-foreground text-xs">
                      <b className="text-foreground mr-0.5 text-lg font-semibold">{usedText}</b>
                      {unit}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </RrhCard>
    </div>
  );
}
