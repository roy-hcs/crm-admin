import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { RrhDialog } from '@/components/common/RrhDialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useRemovePersonalSpreadLink } from '@/api/hooks/setting/spreadLink';
import type { SpreadLinkItem } from '@/api/hooks/setting/spreadLinkTypes';

export interface RemoveMigrateOption {
  id: string;
  /** 后端拼装形态："直客注册邀请 · 链接名 · 推广编码" */
  text: string;
}

/**
 * 删除个人推广链接弹窗（P3c 批 3）。
 * 复刻旧 removePersonalLink.html 的业务语义：警示文案 + 当前链接卡 + 来源迁移（可选，
 * 候选 = 该代理名下其他个人链接，来自 REQ-3 detail 端点 otherLinkOptions）+ 不可恢复提示。
 * 提交 = POST /system/spreadLink/removePersonal（JSON {id, replaceLinkId}）。
 */
export function RemovePersonalLinkDialog({
  target,
  migrateOptions,
  open,
  setOpen,
  onSuccess,
}: {
  target: SpreadLinkItem | undefined;
  migrateOptions: RemoveMigrateOption[];
  open: boolean;
  setOpen: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const { t } = useTranslation();
  const [replaceLinkId, setReplaceLinkId] = useState('');
  const { mutateAsync: removePersonal, isPending } = useRemovePersonalSpreadLink();

  const onConfirm = async () => {
    if (!target) return;
    try {
      // 'none' 是 UI 哨兵（Radix Select 不支持空串 value 的「不迁移」项），
      // 提交前必须映射回空串：后端 removePersonal 把非空 replaceLinkId 当真实链接 id
      // 校验（selectSpreadLinkById 查不到直接返回操作失败），哨兵值泄漏会导致删除不执行
      await removePersonal({
        id: target.id,
        replaceLinkId: replaceLinkId === 'none' ? '' : replaceLinkId,
      });
      toast.success(t('common.success'));
      setOpen(false);
      setReplaceLinkId('');
      onSuccess();
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  return (
    <RrhDialog
      title={t('spreadLinkPage.personal.remove.title')}
      open={open}
      onOpenChange={next => {
        setOpen(next);
        if (!next) setReplaceLinkId('');
      }}
      onCancel={() => setOpen(false)}
      onConfirm={() => void onConfirm()}
      isConfirmDisabled={isPending}
      type="view"
    >
      <div data-testid="spread-link-remove-personal-dialog">
        <p className="text-muted-foreground mb-3 text-sm">
          {t('spreadLinkPage.personal.remove.subtitle')}
        </p>
        <div className="bg-destructive/5 border-destructive/30 mb-3 rounded-md border p-3">
          <p className="text-destructive text-sm font-semibold">
            {t('spreadLinkPage.personal.remove.warn.title')}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            {t('spreadLinkPage.personal.remove.warn.desc')}
          </p>
        </div>
        <div className="bg-muted mb-3 rounded-md p-3">
          <p className="text-sm font-semibold">{target?.linkName}</p>
          <p className="text-muted-foreground text-xs">
            {t('spreadLinkPage.personal.remove.code').replace('{0}', target?.spreadCode ?? '')}
          </p>
        </div>
        <div className="mb-2">
          <p className="mb-2 text-sm font-semibold">
            {t('spreadLinkPage.personal.remove.migrate.title')}
            <span className="text-primary border-primary ml-2 rounded-full border px-2 py-0.5 text-xs font-normal">
              {t('spreadLinkPage.personal.remove.migrate.optional')}
            </span>
          </p>
          <p className="text-muted-foreground mb-2 text-sm">
            {t('spreadLinkPage.personal.remove.migrate.label')}
          </p>
          <Select value={replaceLinkId} onValueChange={setReplaceLinkId}>
            <SelectTrigger className="w-full" data-testid="spread-link-remove-migrate-select">
              <SelectValue placeholder={t('spreadLinkPage.personal.remove.migrate.select.none')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">
                {t('spreadLinkPage.personal.remove.migrate.select.none')}
              </SelectItem>
              {migrateOptions.map(option => (
                <SelectItem key={option.id} value={option.id}>
                  {option.text}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p className="text-muted-foreground text-xs">
          {t('spreadLinkPage.personal.remove.footer.tip')}
        </p>
      </div>
    </RrhDialog>
  );
}
