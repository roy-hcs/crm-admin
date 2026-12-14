import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChainCommissionPage } from './rebate-customer-commission/ChainCommissionPage';
import { CustomerCommissionPage } from './rebate-customer-commission/CustomerCommissionPage';
import { CustomerCommissionFaq } from './rebate-customer-commission/components/CustomerCommissionFaq';
import { ChainCommissionFaq } from './rebate-customer-commission/components/ChainCommissionFaq';
import { CommissionSettingPage } from './commission-setting/CommissionSettingPage';
import { useGetCommissionSetting } from '@/api/hooks/rebate';
import { useHasPerm } from '@/hooks/useHasPerm';
import { useSearchParams } from 'react-router-dom';

type CommissionType = 'trading' | 'fee' | 'deposit';
type CommissionTabValue = 'groupSettings' | 'customerCommission' | 'chainCommission';

function getDefaultTabValue(type: CommissionType, isChainMode: boolean): CommissionTabValue {
  if (type !== 'trading') return 'groupSettings';
  // 灵活独立定佣(paramFillType=3)下自定义佣金参数页不再提供，默认进入灵活独立定佣
  return isChainMode ? 'chainCommission' : 'customerCommission';
}

export function CommissionSettingsPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const type = (searchParams.get('type') as CommissionType) || 'trading';
  const [tabValue, setTabValue] = useState<CommissionTabValue>('groupSettings');

  // 全局偏好：参数填写方式（3=灵活独立定佣时替换自定义佣金参数页签）
  const { data: commissionSetting } = useGetCommissionSetting({
    enabled: type === 'trading',
  });
  const isChainMode = commissionSetting?.data?.paramFillType === '3';
  // 灵活独立定佣页签按链式专属查看权限门控（commissionChain.edit；chainList 后端无权限注解，纯展示层门控）
  const canViewChain = useHasPerm('system:customer:commissionChain.view');

  useEffect(() => {
    const allowedTabs: CommissionTabValue[] =
      type === 'trading'
        ? isChainMode
          ? canViewChain
            ? ['groupSettings', 'chainCommission']
            : ['groupSettings']
          : ['groupSettings', 'customerCommission']
        : ['groupSettings'];

    setTabValue(prev =>
      allowedTabs.includes(prev) ? prev : getDefaultTabValue(type, isChainMode),
    );
  }, [type, isChainMode, canViewChain]);

  const handleTabValueChange = (value: string) => {
    if (
      value === 'groupSettings' ||
      value === 'customerCommission' ||
      value === 'chainCommission'
    ) {
      setTabValue(value);
    }
  };

  const settingTabs = useMemo(
    () =>
      [
        {
          value: 'groupSettings' as const,
          labelKey: 'commissionRebateSettings.tabs.1',
          component: <CommissionSettingPage type={type} />,
          visible: true,
        },
        {
          value: 'customerCommission' as const,
          labelKey: 'commissionRebateSettings.tabs.2',
          component: <CustomerCommissionPage />,
          visible: type === 'trading' && !isChainMode,
        },
        {
          value: 'chainCommission' as const,
          labelKey: 'commissionRebateSettings.paramFillTypeOptions.3',
          component: <ChainCommissionPage />,
          visible: type === 'trading' && isChainMode && canViewChain,
        },
      ].filter(i => i.visible),
    [type, isChainMode, canViewChain],
  );
  return (
    <>
      <div className="relative flex flex-col gap-3 md:flex-row md:gap-8">
        <div className="flex-1">
          <Tabs value={tabValue} onValueChange={handleTabValueChange} className="flex-1 gap-3">
            <TabsList>
              {settingTabs.map(i => (
                <TabsTrigger key={i.value} value={i.value}>
                  {t(i.labelKey)}
                </TabsTrigger>
              ))}
            </TabsList>
            {settingTabs.map(i => (
              <TabsContent key={i.value} value={i.value}>
                {i.component}
              </TabsContent>
            ))}
          </Tabs>
        </div>

        {tabValue === 'customerCommission' && (
          <div className="relative md:mt-12 md:w-93.5">
            <div className="sticky top-0 flex flex-col gap-3 md:gap-6">
              <CustomerCommissionFaq />
            </div>
          </div>
        )}

        {tabValue === 'chainCommission' && (
          <div className="relative md:mt-12 md:w-93.5">
            <div className="sticky top-0 flex flex-col gap-3 md:gap-6">
              <ChainCommissionFaq />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
