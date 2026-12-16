import { useTranslation } from 'react-i18next';

/**
 * 入金通道 / 出金通道占位。
 * 旧页 `/system/thirdPaymentSetting?channelType=1|2` 的通道配置由后续任务单独迁移，
 * 本任务只交付快捷支付 tab，这里仅保留占位不发起任何请求。
 */
export const ChannelPlaceholder = () => {
  const { t } = useTranslation();

  return (
    <div className="text-muted-foreground flex min-h-60 items-center justify-center rounded-md border border-dashed text-sm">
      {t('thirdPartyPaymentPage.comingSoon')}
    </div>
  );
};
