import { useTranslation } from 'react-i18next';
import { PageInfo } from '@/components/common/PageInfo';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChannelPanel } from './components/ChannelPanel';
import { QuickPayPanel } from './components/QuickPayPanel';

/**
 * 第三方支付设置（/settings/payment/third-party）
 *
 * 旧版入口为 `/system/thirdPaymentSetting`（入金通道 / 出金通道 / 快捷支付 三个 tab）。
 * 入金通道（channelType=1）与出金通道（channelType=2）共用 `ChannelPanel`，
 * 快捷支付由 `QuickPayPanel` 承载；默认落在第一个 tab（入金通道）。
 */
export const ThirdPartyPaymentPage = () => {
  const { t } = useTranslation();

  return (
    <div>
      <PageInfo title={t('thirdPartyPaymentPage.title')} />
      <TableContentWrapper>
        <Tabs defaultValue="deposit" className="flex-1 gap-3 overflow-auto">
          <TabsList>
            <TabsTrigger value="deposit">{t('thirdPartyPaymentPage.tabDeposit')}</TabsTrigger>
            <TabsTrigger value="withdraw">{t('thirdPartyPaymentPage.tabWithdraw')}</TabsTrigger>
            <TabsTrigger value="quickPay">{t('thirdPartyPaymentPage.tabQuickPay')}</TabsTrigger>
          </TabsList>
          <TabsContent value="deposit">
            <ChannelPanel channelType={1} />
          </TabsContent>
          <TabsContent value="withdraw">
            <ChannelPanel channelType={2} />
          </TabsContent>
          <TabsContent value="quickPay">
            <QuickPayPanel />
          </TabsContent>
        </Tabs>
      </TableContentWrapper>
    </div>
  );
};
