import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageInfo } from '@/components/common/PageInfo';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useHasPerm } from '@/hooks/useHasPerm';
import { RegularRatePanel } from './components/RegularRatePanel';
import { PersonalizedRatePanel } from './components/personalized/PersonalizedRatePanel';

/**
 * 汇率设置页（fe-a-06 批次二）
 *
 * 旧 RuoYi 是两个独立菜单页，靠顶部 Tab 互相跳转：
 *   `/system/exchangeRate`             常规汇率（`system/exchangeRate/exchangeRate.html`）
 *   `/system/personalizedExchangeRate` 个性化汇率（`.../personalizedExchangeRate.html`）
 * SPA 里合并成同一路由的两个页签，**默认第一个（常规汇率）**；页签状态只存组件内，
 * 不写 URL（与仓内其他双 Tab 页一致，如 PerformanceFeeRebatePage）。
 *
 * 页签可见性与旧页一致：个性化汇率页签受 `system:personalizedExchangeRate:view` 控制
 * （旧 exchangeRate.html 的 `<li shiro:hasPermission="system:personalizedExchangeRate:view">`）。
 */
const TAB_REGULAR = 'regular';
const TAB_PERSONALIZED = 'personalized';

export const ExchangeRateSettingsPage = () => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<string>(TAB_REGULAR);
  const canViewPersonalized = useHasPerm('system:personalizedExchangeRate:view');

  return (
    <div>
      <PageInfo wrapperCls="py-3" title={t('exchangeRateSettingPage.title')} />
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 gap-3 overflow-auto">
        <TabsList>
          <TabsTrigger value={TAB_REGULAR}>{t('exchangeRateSettingPage.tabRegular')}</TabsTrigger>
          {canViewPersonalized && (
            <TabsTrigger value={TAB_PERSONALIZED}>
              {t('exchangeRateSettingPage.tabPersonalized')}
            </TabsTrigger>
          )}
        </TabsList>
        <TabsContent value={TAB_REGULAR}>
          <RegularRatePanel />
        </TabsContent>
        {canViewPersonalized && (
          <TabsContent value={TAB_PERSONALIZED}>
            <PersonalizedRatePanel />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
};
