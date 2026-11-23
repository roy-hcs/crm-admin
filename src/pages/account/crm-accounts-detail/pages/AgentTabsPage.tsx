import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AccountOverviewPage } from '@/pages/review/account-opening-detail/account-overview/AccountOverviewPage';
import { useTranslation } from 'react-i18next';
import { AgentDashboardPage } from './AgentDashboardPage';
import { CustomerFollowup } from '../components/CustomerFollowup';
import { CrmUserKycInfoPage } from './CrmUserKycInfoPage';
import { CrmAccountOperationsPage } from './CrmAccountOperationsPage';
import { CrmUserWalletListPage } from './CrmUserWalletListPage';
import { CrmAccountActivityListPage } from './CrmAccountActivityListPage';
import { CrmRebateAccountPage } from './CrmRebateAccountPage';
import { CrmReceiveAccountListPage } from './CrmReceiveAccountListPage';
import { RebateSettingPage } from './RebateSettingPage';
import { CrmUserSpreadPage } from './CrmUserSpreadPage';
import { useHasPerm } from '@/hooks/useHasPerm';

export const AgentTabsPage = ({
  userId,
  accountType,
}: {
  userId: string;
  /** 客户账户类型（1=用户）：推广 tab 仅非用户账户可见，对齐旧页 th:if="${crmUser.accountType != 1}" */
  accountType?: number | string | null;
}) => {
  const { t } = useTranslation();
  const hasSpreadPerm = useHasPerm('system:crmUser:detail:spread');
  const spreadTabVisible = hasSpreadPerm && accountType != null && Number(accountType) !== 1;
  const tabs = [
    {
      value: 'Dashboard',
      content: <AgentDashboardPage userId={userId} />,
    },
    {
      value: t('CRMAccountPage.customerFollowUp'),
      content: <CustomerFollowup userId={userId} />,
    },
    {
      value: t('accountOpening.KYCInfo'),
      content: <CrmUserKycInfoPage userId={userId} />,
    },
    {
      value: t('table.tradingAccount'),
      content: <AccountOverviewPage id={userId} />,
    },
    {
      value: t('table.accountOperations'),
      content: <CrmAccountOperationsPage userId={userId} />,
    },
    {
      value: t('walletAccountsPage.title'),
      content: <CrmUserWalletListPage userId={userId} />,
    },
    {
      value: t('table.paymentAccount'),
      content: <CrmReceiveAccountListPage userId={userId} />,
    },
    {
      value: t('CRMAccountPage.rebateSetting'),
      content: <RebateSettingPage userId={userId} />,
    },
    {
      value: t('trading.rebateAccountName'),
      content: <CrmRebateAccountPage userId={userId} />,
    },
    // 【P3c 批 5】推广 tab：位置对齐旧页（账户动态前）；可见性 = 非用户账户 + detail:spread 权限
    ...(spreadTabVisible
      ? [
          {
            value: t('crmUserSpreadTab.title'),
            content: <CrmUserSpreadPage userId={userId} />,
          },
        ]
      : []),
    {
      value: t('CRMAccountPage.accountActivity'),
      content: <CrmAccountActivityListPage userId={userId} />,
    },
  ];
  return (
    <Tabs defaultValue={tabs[0].value} orientation="vertical">
      <TabsList>
        {tabs.map(tab => (
          <TabsTrigger key={tab.value} value={tab.value}>
            {tab.value}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map(tab => {
        return (
          <TabsContent key={tab.value} value={tab.value}>
            {tab.content}
          </TabsContent>
        );
      })}
    </Tabs>
  );
};
