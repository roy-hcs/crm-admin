import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { RrhCard } from '@/components/common/RrhCard';
import { RrhTag } from '@/components/common/RrhTag';
import type { SubscriptionCapabilityItem } from '@/api/hooks/system/subscription';
import { cn } from '@/lib/utils';

type CapabilityNodeProps = {
  node: SubscriptionCapabilityItem;
  level: number;
};

function CapabilityNode({ node, level }: CapabilityNodeProps) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const children = node.children ?? [];
  const hasChildren = children.length > 0;

  return (
    <li data-testid="subscription-capability-node" className="list-none">
      <div className="flex min-h-11 items-center justify-between gap-3 border-b">
        <div className="flex items-center text-sm" style={{ paddingLeft: level * 24 }}>
          {hasChildren ? (
            <button
              type="button"
              data-testid="subscription-capability-toggle"
              aria-label={collapsed ? t('subscriptionPage.expand') : t('subscriptionPage.collapse')}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed(prev => !prev)}
              className="text-muted-foreground mr-1.5 inline-flex size-[18px] cursor-pointer items-center justify-center"
            >
              <ChevronDown
                className={cn('size-3.5 transition-transform', collapsed && '-rotate-90')}
              />
            </button>
          ) : level > 0 ? (
            <span className="inline-block w-6" aria-hidden="true" />
          ) : null}
          <span>{node.displayName}</span>
        </div>
        <div className="text-muted-foreground flex items-center gap-2.5 text-xs">
          {node.source === 'capability' && node.expiry && (
            <span>
              {t('subscriptionPage.capability.expire')}{' '}
              <span className="font-mono">{node.expiry}</span>
            </span>
          )}
          {node.source === 'plan' && (
            <RrhTag type="default">{t('subscriptionPage.capability.sourcePlan')}</RrhTag>
          )}
          {node.source === 'capability' && (
            <RrhTag type="info">{t('subscriptionPage.capability.sourceCapability')}</RrhTag>
          )}
        </div>
      </div>
      {hasChildren && !collapsed && (
        <ul className="m-0 p-0">
          {children.map((child, index) => (
            <CapabilityNode key={`${child.displayName}-${index}`} node={child} level={level + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

type CapabilityCardProps = {
  capabilities: SubscriptionCapabilityItem[];
};

/** 已订阅功能卡片：树形展示，支持节点展开/收起 */
export function CapabilityCard({ capabilities }: CapabilityCardProps) {
  const { t } = useTranslation();

  return (
    <div data-testid="subscription-capability-card" className="mb-6">
      <RrhCard title={t('subscriptionPage.capability.title')} className="border">
        {capabilities.length === 0 ? (
          <div className="text-muted-foreground py-8 text-center text-sm">
            {t('subscriptionPage.noData')}
          </div>
        ) : (
          <ul className="m-0 p-0" data-testid="subscription-capability-tree">
            {capabilities.map((node, index) => (
              <CapabilityNode key={`${node.displayName}-${index}`} node={node} level={0} />
            ))}
          </ul>
        )}
      </RrhCard>
    </div>
  );
}
