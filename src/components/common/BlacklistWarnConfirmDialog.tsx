import { useTranslation } from 'react-i18next';
import { RrhDialog } from './RrhDialog';

/**
 * 审核提交命中黑名单（code=301 WARN）的确认框（CAP-17682）：
 * 服务端仅软提示、未修改审核状态；确认后由调用方携带 ignoreBlacklistCheck=true 重试，取消则不提交审核。
 */
export const BlacklistWarnConfirmDialog = ({
  open,
  onOpenChange,
  message,
  loading,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  message: string;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}) => {
  const { t } = useTranslation();

  return (
    <RrhDialog
      title={t('blacklistHit.confirmTitle')}
      open={open}
      onOpenChange={onOpenChange}
      variant="small"
      footerShow
      formLoading={loading}
      onCancel={() => onOpenChange(false)}
      onConfirm={onConfirm}
    >
      <div className="text-foreground text-sm leading-5 break-all whitespace-pre-wrap">
        {message}
      </div>
    </RrhDialog>
  );
};
