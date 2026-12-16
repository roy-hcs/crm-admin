import { useTranslation } from 'react-i18next';
import { RrhDialog } from '@/components/common/RrhDialog';

/**
 * 快捷支付功能介绍弹窗。
 * 对应旧页 `crmQuickPaymentSetting.html` 顶部说明条点击后的 layer.confirm 内容，
 * 文案来自旧语言包 `crm.quick.pay.what.*`（拆成结构化段落，不再拼接 HTML）。
 */
export const QuickPayInfoDialog = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useTranslation();

  const sections = [
    {
      title: t('thirdPartyPaymentPage.whatIntroTitle'),
      desc: t('thirdPartyPaymentPage.whatIntroDesc'),
    },
    {
      title: t('thirdPartyPaymentPage.whatSceneTitle'),
      desc: t('thirdPartyPaymentPage.whatSceneDesc'),
    },
    {
      title: t('thirdPartyPaymentPage.whatNeedTitle'),
      desc: t('thirdPartyPaymentPage.whatNeedDesc'),
    },
    {
      title: t('thirdPartyPaymentPage.whatEnableTitle'),
      desc: t('thirdPartyPaymentPage.whatEnableDesc'),
    },
  ];

  return (
    <RrhDialog
      title={t('thirdPartyPaymentPage.whatTitle')}
      open={open}
      onOpenChange={onOpenChange}
      variant="middle"
      confirmText={t('thirdPartyPaymentPage.whatKnew')}
      cancelShow={false}
      type="view"
    >
      <div className="space-y-4 pb-2 text-sm">
        {sections.map(section => (
          <section key={section.title} className="space-y-1">
            <h3 className="text-foreground font-medium">{section.title}</h3>
            <p className="text-muted-foreground leading-6">{section.desc}</p>
          </section>
        ))}
      </div>
    </RrhDialog>
  );
};
