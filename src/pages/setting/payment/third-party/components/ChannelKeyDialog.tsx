import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { RrhDialog } from '@/components/common/RrhDialog';
import { RrhAlert } from '@/components/common/RrhAlert';
import { RrhButton } from '@/components/common/RrhButton';
import { useHasPerm } from '@/hooks/useHasPerm';
import {
  useResetThirdPartyPaymentKey,
  type ThirdPartyPaymentListItem,
} from '@/api/hooks/setting/thirdPartyPayment';

/**
 * Key 弹窗（旧页 `#resetKey` layer 弹窗）。
 *
 * 与旧页一致：
 *  - 默认打码显示 `******`，仅点击眼睛后才展示明文（需 `system:thirdPaymentSetting:viewKey`）；
 *  - 无 viewKey 权限时不显示眼睛开关（后端 list 已把 payKey 掩码为 `******`）；
 *  - 有 editKey 权限才显示「更换Key」，二次确认后调 `PUT /reset-key?id=`。
 */
export function ChannelKeyDialog({
  open,
  setOpen,
  item,
  onResetSuccess,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  item: ThirdPartyPaymentListItem | null;
  onResetSuccess: () => void;
}) {
  const { t } = useTranslation();
  const canViewKey = useHasPerm('system:thirdPartyPaymentSetting:viewKey');
  const canEditKey = useHasPerm('system:thirdPartyPaymentSetting:editKey');
  const { mutateAsync: resetKey, isPending } = useResetThirdPartyPaymentKey();

  const [revealed, setRevealed] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setRevealed(false);
      setConfirmOpen(false);
    }
  }, [open, item?.id]);

  const payKey = item?.payKey ?? '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(payKey);
      toast.success(t('thirdPartyPaymentPage.copySuccess'));
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  const handleReset = async () => {
    if (!item) return;
    try {
      const res = await resetKey({ id: item.id });
      if (res.code === 0) {
        toast.success(t('common.success'));
        setConfirmOpen(false);
        setOpen(false);
        onResetSuccess();
      } else {
        toast.error(res.msg || t('common.AnErrorOccurred'));
      }
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  return (
    <>
      <RrhDialog
        title={t('thirdPartyPaymentPage.keyTitle')}
        open={open}
        onOpenChange={setOpen}
        onCancel={() => setOpen(false)}
        footerShow={false}
        variant="middle"
      >
        <div className="space-y-5 px-1">
          <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            {t('thirdPartyPaymentPage.keyTip')}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{t('thirdPartyPaymentPage.keyLabel')}</span>
            <span className="font-mono" data-testid="channel-key-value">
              {revealed ? payKey || '-' : '******'}
            </span>
            {canViewKey && (
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label={
                  revealed ? t('thirdPartyPaymentPage.hideKey') : t('thirdPartyPaymentPage.showKey')
                }
                onClick={() => setRevealed(prev => !prev)}
              >
                {revealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            )}
            {canViewKey && revealed && (
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label={t('thirdPartyPaymentPage.copyKey')}
                onClick={handleCopy}
              >
                <Copy className="size-4" />
              </button>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <RrhButton type="button" variant="outline" onClick={() => setOpen(false)}>
              {t('thirdPartyPaymentPage.close')}
            </RrhButton>
            {canEditKey && (
              <RrhButton type="button" onClick={() => setConfirmOpen(true)}>
                {t('thirdPartyPaymentPage.changeKey')}
              </RrhButton>
            )}
          </div>
        </div>
      </RrhDialog>
      <RrhAlert
        trigger={null}
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('common.SystemPrompt')}
        content={t('thirdPartyPaymentPage.changeKeyConfirm')}
        cancelText={t('common.Cancel')}
        confirmText={t('common.Confirm')}
        confirmLoading={isPending}
        onConfirm={handleReset}
      />
    </>
  );
}
