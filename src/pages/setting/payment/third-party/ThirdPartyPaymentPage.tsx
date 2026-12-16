import { useTranslation } from 'react-i18next';
import { PageInfo } from '@/components/common/PageInfo';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChannelPlaceholder } from './components/ChannelPlaceholder';
import { QuickPayPanel } from './components/QuickPayPanel';

/**
 * 第三方支付设置（/settings/payment/third-party）
 *
 * 旧版入口为 `/system/thirdPaymentSetting`（入金通道 / 出金通道 / 快捷支付 三个 tab）。
 * 本页只交付「快捷支付」tab；入金通道、出金通道保留占位，由后续任务迁移。
 * 默认落在已实现的快捷支付 tab，避免进入页面只看到占位。
 */
export const ThirdPartyPaymentPage = () => {
  const { t } = useTranslation();

  return (
    <div>
      <PageInfo title={t('thirdPartyPaymentPage.title')} />
      <TableContentWrapper>
        <Tabs defaultValue="quickPay" className="flex-1 gap-3 overflow-auto">
          <TabsList>
            <TabsTrigger value="deposit">{t('thirdPartyPaymentPage.tabDeposit')}</TabsTrigger>
            <TabsTrigger value="withdraw">{t('thirdPartyPaymentPage.tabWithdraw')}</TabsTrigger>
            <TabsTrigger value="quickPay">{t('thirdPartyPaymentPage.tabQuickPay')}</TabsTrigger>
          </TabsList>
          <TabsContent value="deposit">
            <ChannelPlaceholder />
          </TabsContent>
          <TabsContent value="withdraw">
            <ChannelPlaceholder />
          </TabsContent>
          <TabsContent value="quickPay">
            <QuickPayPanel />
          </TabsContent>
        </Tabs>
      </TableContentWrapper>
    </div>
  );
};
