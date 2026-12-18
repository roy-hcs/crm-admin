import { useTranslation } from 'react-i18next';
import { RrhCard } from '@/components/common/RrhCard';
import type { SubscriptionInfo } from '@/api/hooks/system/subscription';
import { formatDisplayText } from '../subscriptionUtils';

type PlanStatusCardProps = {
  planDisplayName?: SubscriptionInfo['planDisplayName'];
  planExpiresAt?: SubscriptionInfo['planExpiresAt'];
  daysRemaining?: SubscriptionInfo['daysRemaining'];
};

/** 套餐及状态卡片：当前套餐 / 套餐到期 / 剩余天数 */
export function PlanStatusCard({
  planDisplayName,
  planExpiresAt,
  daysRemaining,
}: PlanStatusCardProps) {
  const { t } = useTranslation();

  return (
    <div data-testid="subscription-plan-card" className="mb-6">
      <RrhCard title={t('subscriptionPage.plan.title')} className="border">
        <div className="flex flex-wrap gap-x-12 gap-y-4">
          <div>
            <div className="text-muted-foreground mb-1.5 text-xs">
              {t('subscriptionPage.plan.name')}
            </div>
            <div className="text-sm font-medium">{formatDisplayText(planDisplayName)}</div>
          </div>
          <div>
            <div className="text-muted-foreground mb-1.5 text-xs">
              {t('subscriptionPage.plan.expire')}
            </div>
            <div className="font-mono text-sm font-medium">{formatDisplayText(planExpiresAt)}</div>
          </div>
          <div>
            <div className="text-muted-foreground mb-1.5 text-xs">
              {t('subscriptionPage.plan.remaining')}
            </div>
            <div className="font-mono text-sm font-medium">
              {daysRemaining == null
                ? '--'
                : t('subscriptionPage.plan.daysValue', { days: daysRemaining })}
            </div>
          </div>
        </div>
      </RrhCard>
    </div>
  );
}
