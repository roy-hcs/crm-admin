import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { RrhDialog } from '@/components/common/RrhDialog';
import { Switch } from '@/components/ui/switch';
import { useSaveSpreadPreference } from '@/api/hooks/setting/crmUserSpread';
import { usePersonalLinkEnabledConfig } from '@/api/hooks/setting/spreadLink';

/**
 * 推广链接偏好设置弹窗（P3c 批 3）。
 * 复刻旧 crmUserSpread/preference.html：单一「启用个人链接」开关 + 开/关效果说明 +
 * 已应用推广码仍有效说明；保存 = POST /system/crmUserSpread/preference。
 * 当前值读 sys_config crm.spreadPermPackage.personalLink.enabled（getConfig），
 * 历史未配置时后端语义为默认启用（isPersonalLinkEnabled：仅 "0" 视为关）。
 */
export function PreferenceDialog({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState(true);
  const { data } = usePersonalLinkEnabledConfig({ enabled: open });
  const { mutateAsync: save, isPending } = useSaveSpreadPreference();

  useEffect(() => {
    if (open) setEnabled(data !== '0');
  }, [open, data]);

  const onConfirm = async () => {
    try {
      await save(enabled ? '1' : '0');
      toast.success(t('common.success'));
      setOpen(false);
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  return (
    <RrhDialog
      title={t('spreadLinkPage.other.sys.menu.preference.setting')}
      open={open}
      onOpenChange={setOpen}
      onCancel={() => setOpen(false)}
      onConfirm={() => void onConfirm()}
      isConfirmDisabled={isPending}
      type="view"
    >
      <div data-testid="spread-link-preference-dialog" className="space-y-3 py-1">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold">{t('spreadLinkPage.pref.personal.title')}</p>
            <p className="text-muted-foreground text-xs">
              {t('spreadLinkPage.pref.personal.desc')}
            </p>
          </div>
          <Switch
            checked={enabled}
            onCheckedChange={setEnabled}
            data-testid="spread-link-preference-switch"
          />
        </div>
        <div className="bg-muted rounded-md p-3 text-xs">
          <p className="mb-1 font-semibold">{t('spreadLinkPage.pref.on.label')}</p>
          <p className="text-muted-foreground">{t('spreadLinkPage.pref.on.desc')}</p>
        </div>
        <div className="bg-muted rounded-md p-3 text-xs">
          <p className="mb-1 font-semibold">{t('spreadLinkPage.pref.off.label')}</p>
          <p className="text-muted-foreground">{t('spreadLinkPage.pref.off.desc')}</p>
        </div>
        <div className="bg-primary/5 rounded-md p-3 text-xs">
          <p className="mb-1 font-semibold">{t('spreadLinkPage.pref.applied.label')}</p>
          <p className="text-muted-foreground">{t('spreadLinkPage.pref.applied.desc')}</p>
        </div>
      </div>
    </RrhDialog>
  );
}
