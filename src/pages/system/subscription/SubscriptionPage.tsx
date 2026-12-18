import { useTranslation } from 'react-i18next';
import { LoaderCircle } from 'lucide-react';
import { PageInfo } from '@/components/common/PageInfo';
import { RrhCard } from '@/components/common/RrhCard';
import { RrhTag } from '@/components/common/RrhTag';
import { useHasPerm } from '@/hooks/useHasPerm';
import { useSubscriptionInfo, type SubscriptionStatus } from '@/api/hooks/system/subscription';
import { PlanStatusCard } from './components/PlanStatusCard';
import { QuotaCard } from './components/QuotaCard';
import { CapabilityCard } from './components/CapabilityCard';
import { UserActivityCard } from './components/UserActivityCard';

const STATUS_TAG_TYPE: Record<SubscriptionStatus, 'success' | 'info' | 'error' | 'default'> = {
  active: 'success',
  pending: 'info',
  expired: 'error',
  canceled: 'default',
};

const STATUS_LABEL_KEY: Record<SubscriptionStatus, string> = {
  active: 'subscriptionPage.status.active',
  pending: 'subscriptionPage.status.pending',
  expired: 'subscriptionPage.status.expired',
  canceled: 'subscriptionPage.status.canceled',
};

function isSubscriptionStatus(value: string | null | undefined): value is SubscriptionStatus {
  return value != null && Object.prototype.hasOwnProperty.call(STATUS_TAG_TYPE, value);
}

/**
 * 订阅管理页面（旧 RuoYi 页 `/system/subscription`）：
 * 套餐及状态 / 配额 / 已订阅功能（树形）/ 用户活跃统计（开关开启时展示）。
 */
export function SubscriptionPage() {
  const { t } = useTranslation();
  // 旧 RuoYi 页面与接口均要求 system:subscription:view；permissions 未加载时 useHasPerm 放行
  const canView = useHasPerm('system:subscription:view');
  const { data, isLoading, isError } = useSubscriptionInfo({ enabled: canView });

  const loadFailed = isError || (data != null && data.code !== 0);
  const info = data?.code === 0 ? data.data : null;
  const statusKey = isSubscriptionStatus(info?.subStatus) ? info.subStatus : null;

  if (!canView) {
    return (
      <div data-testid="subscription-page">
        <PageInfo title={t('subscriptionPage.title')} />
        <div data-testid="subscription-no-permission" className="mt-6">
          <RrhCard className="border">
            <div className="text-muted-foreground py-8 text-center text-sm">
              {t('subscriptionPage.noPermission')}
            </div>
          </RrhCard>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="subscription-page">
      <div className="mb-6 flex items-center justify-between">
        <PageInfo title={t('subscriptionPage.title')} />
        {statusKey && (
          <span data-testid="subscription-status-tag">
            <RrhTag type={STATUS_TAG_TYPE[statusKey]}>{t(STATUS_LABEL_KEY[statusKey])}</RrhTag>
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="text-muted-foreground flex items-center justify-center gap-2 py-16 text-sm">
          <LoaderCircle className="size-4 animate-spin" />
          {t('subscriptionPage.loading')}
        </div>
      ) : loadFailed ? (
        <div data-testid="subscription-error" className="mb-4">
          <RrhCard className="border">
            <div className="text-muted-foreground py-8 text-center text-sm">
              {data?.msg || t('subscriptionPage.loadFail')}
            </div>
          </RrhCard>
        </div>
      ) : !info ? (
        <div data-testid="subscription-empty" className="mb-4">
          <RrhCard className="border">
            <div className="text-muted-foreground py-8 text-center text-sm">
              {t('subscriptionPage.unavailable')}
            </div>
          </RrhCard>
        </div>
      ) : (
        <>
          <PlanStatusCard
            planDisplayName={info.planDisplayName}
            planExpiresAt={info.planExpiresAt}
            daysRemaining={info.daysRemaining}
          />
          <QuotaCard quotas={info.quotas ?? []} />
          <CapabilityCard capabilities={info.capabilities ?? []} />
          {info.userActivityEnabled === true && (
            <UserActivityCard stats={info.userActivityStats ?? null} />
          )}
        </>
      )}
    </div>
  );
}
