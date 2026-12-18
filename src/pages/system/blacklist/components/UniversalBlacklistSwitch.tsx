import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { RrhAlert } from '@/components/common/RrhAlert';
import { ToolTip } from '@/components/common/ToolTip';
import { useHasPerm } from '@/hooks/useHasPerm';
import {
  useSetUniversalBlacklist,
  useUniversalBlacklistEnabled,
} from '@/api/hooks/system/blacklist';

/**
 * 启用/禁用通用黑名单开关（sys_config: blacklist.general.enabled）。
 * 点击开关先弹二次确认，确认后提交；失败保持原状态并提示错误。
 */
export function UniversalBlacklistSwitch() {
  const { t } = useTranslation();
  const canEdit = useHasPerm('system:blacklist:edit');
  const { data: enabled = false, refetch } = useUniversalBlacklistEnabled();
  const { mutateAsync: setUniversal, isPending } = useSetUniversalBlacklist();
  const [alertOpen, setAlertOpen] = useState(false);
  const [targetEnabled, setTargetEnabled] = useState(false);

  const handleSwitchChange = () => {
    setTargetEnabled(!enabled);
    setAlertOpen(true);
  };

  const handleConfirm = async () => {
    try {
      const res = await setUniversal({ enableUniversal: targetEnabled });
      if (res.code === 0) {
        toast.success(
          res.msg ||
            t(
              targetEnabled
                ? 'blacklistPage.universal.enableSuccess'
                : 'blacklistPage.universal.disableSuccess',
            ),
        );
        setAlertOpen(false);
        await refetch();
      } else {
        toast.error(res.msg || t('common.AnErrorOccurred'));
      }
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm whitespace-nowrap">{t('blacklistPage.universal.enable')}</span>
      <Switch
        data-testid="blacklist-universal-switch"
        checked={enabled}
        disabled={!canEdit || isPending}
        onCheckedChange={handleSwitchChange}
      />
      <ToolTip content={<div>{t('blacklistPage.universal.tip')}</div>}>
        <Info className="text-muted-foreground size-4 cursor-pointer" />
      </ToolTip>
      <RrhAlert
        trigger={null}
        open={alertOpen}
        onOpenChange={setAlertOpen}
        title={t('common.SystemPrompt')}
        content={
          targetEnabled
            ? t('blacklistPage.universal.confirmEnable')
            : t('blacklistPage.universal.confirmDisable')
        }
        cancelText={t('common.Cancel')}
        confirmText={t('common.Confirm')}
        confirmLoading={isPending}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
