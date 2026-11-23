import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { RrhDialog } from '@/components/common/RrhDialog';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Info } from 'lucide-react';
import { useSpreadOpenAccountLimit } from '@/api/hooks/setting/spreadLink';
import { useSaveSpreadOpenAccountLimit } from '@/api/hooks/setting/crmUserSpread';

/**
 * REQ-5 回显开关：getOpenAccountLimit 端点落地前置 false。当前值无法回显时开放保存
 * 会以默认值（false/'1'）覆写线上真实配置——客户端按 spreadLinkAccountOpen="true"
 * 判定开户放行（client MtServiceController:1264），覆写会直接改变前台行为，必须拦。
 * 对齐 permissions.ts REQ4_READY / PersonalLinkForm EDIT_RECALL_READY 模式。
 */
const LIMIT_RECALL_READY = false;

/**
 * 开户限制设置弹窗（P3c 批 3）。
 * 复刻旧 setOpenAccount.html 业务语义：指定推广链接开户开关 + 限制类型（首次/全局），
 * 开启时才显示限制类型；保存 = POST /system/mtAccountSetting/setOpenAccount。
 * 当前值回显走 REQ-5 端点（未落地前不开放保存，弹窗内如实提示）。
 */
export function SetOpenAccountDialog({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const [accountOpen, setAccountOpen] = useState(false);
  const [restrictedType, setRestrictedType] = useState('1');
  // TODO(P3c-REQ-5)：getOpenAccountLimit 端点落地后接线回显真实当前值，并置开 LIMIT_RECALL_READY
  useSpreadOpenAccountLimit({ enabled: false });
  const { mutateAsync: save, isPending } = useSaveSpreadOpenAccountLimit();

  useEffect(() => {
    if (open) setRestrictedType('1');
  }, [open]);

  const onConfirm = async () => {
    try {
      await save({ spreadLinkAccountOpen: accountOpen, spreadLinkRestrictedType: restrictedType });
      toast.success(t('common.success'));
      setOpen(false);
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  return (
    <RrhDialog
      title={t('spreadLinkPage.promoteLink.b')}
      open={open}
      onOpenChange={setOpen}
      onCancel={() => setOpen(false)}
      onConfirm={() => void onConfirm()}
      isConfirmDisabled={isPending || !LIMIT_RECALL_READY}
      type="view"
    >
      <div data-testid="spread-link-open-account-dialog" className="space-y-4 py-1">
        {/* REQ-5 落地前如实警示：表单值非当前配置，保存被禁用防止覆写 */}
        {!LIMIT_RECALL_READY && (
          <p className="rounded-md border border-amber-400 bg-amber-50 p-2 text-xs text-amber-600 dark:bg-amber-950/30">
            {t('spreadLinkPage.openAccountSavePending')}
          </p>
        )}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <span className="text-sm font-medium">{t('spreadLinkPage.promoteLink.m.label')}</span>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="text-muted-foreground size-3.5" />
                </TooltipTrigger>
                <TooltipContent className="max-w-72 whitespace-pre-line">
                  {t('spreadLinkPage.promoteLink.n.label').replaceAll('<br/>', '\n')}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <Switch
            checked={accountOpen}
            onCheckedChange={setAccountOpen}
            data-testid="spread-link-open-account-switch"
          />
        </div>
        {accountOpen && (
          <div className="space-y-2">
            <div className="flex items-center gap-1">
              <span className="text-sm font-medium">{t('spreadLinkPage.promoteLink.m.a')}</span>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info className="text-muted-foreground size-3.5" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-72 whitespace-pre-line">
                    {t('spreadLinkPage.promoteLink.n.a').replaceAll('<br/>', '\n')}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <RadioGroup value={restrictedType} onValueChange={setRestrictedType} className="gap-2">
              <Label className="flex items-center gap-2 text-sm font-normal">
                <RadioGroupItem value="1" data-testid="spread-link-open-account-first" />
                {t('spreadLinkPage.promoteLink.m.b')}
              </Label>
              <Label className="flex items-center gap-2 text-sm font-normal">
                <RadioGroupItem value="2" data-testid="spread-link-open-account-global" />
                {t('spreadLinkPage.promoteLink.m.c')}
              </Label>
            </RadioGroup>
          </div>
        )}
      </div>
    </RrhDialog>
  );
}
