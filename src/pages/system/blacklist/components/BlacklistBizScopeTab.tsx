import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useHasPerm } from '@/hooks/useHasPerm';
import {
  useBlacklistBizScopeList,
  useChangeBlacklistBizScopeStatus,
} from '@/api/hooks/system/blacklist';
import type { BlacklistBizScopeItem } from '@/api/hooks/system/blacklist';

/**
 * 业务拦截页签：按业务场景配置命中后是否拦截，仅支持开启/关闭。
 * 接口口径见 `src/api/hooks/system/blacklist/api.ts` 头注；开关权限 `system:blacklist:bizScopeStatus`。
 */
export function BlacklistBizScopeTab() {
  const { t } = useTranslation();
  const canChangeStatus = useHasPerm('system:blacklist:bizScopeStatus');
  const { data, isLoading, isError, refetch } = useBlacklistBizScopeList();
  const { mutateAsync: changeStatus } = useChangeBlacklistBizScopeStatus();
  const [pendingId, setPendingId] = useState<number | null>(null);

  const rows = data?.code === 0 ? (data.data ?? []) : [];

  const handleToggle = async (item: BlacklistBizScopeItem, next: boolean) => {
    const nextStatus = next ? 1 : 0;
    setPendingId(item.id);
    try {
      const res = await changeStatus({ id: item.id, status: nextStatus });
      if (res.code === 0) {
        toast.success(
          nextStatus === 1 ? t('blacklistPage.bizScope.on') : t('blacklistPage.bizScope.off'),
        );
        await refetch();
      } else {
        toast.error(res.msg || t('blacklistPage.bizScope.operateFail'));
      }
    } catch {
      toast.error(t('blacklistPage.bizScope.operateFail'));
    } finally {
      setPendingId(null);
    }
  };

  const renderBody = () => {
    if (isLoading) {
      return (
        <div className="text-muted-foreground py-8 text-center text-sm">
          {t('blacklistPage.bizScope.loading')}
        </div>
      );
    }
    if (isError || (data && data.code !== 0)) {
      return (
        <div className="text-muted-foreground py-8 text-center text-sm">
          {data?.msg || t('blacklistPage.bizScope.loadFail')}
        </div>
      );
    }
    if (!rows.length) {
      return (
        <div className="text-muted-foreground py-8 text-center text-sm">
          {t('blacklistPage.bizScope.empty')}
        </div>
      );
    }
    return (
      <Table data-testid="blacklist-bizscope-table">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[46%]">{t('blacklistPage.bizScope.col.scene')}</TableHead>
            <TableHead className="w-[40%]">{t('blacklistPage.bizScope.col.list')}</TableHead>
            <TableHead className="w-[14%] text-center">
              {t('blacklistPage.bizScope.col.switch')}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(item => (
            <TableRow key={item.id}>
              <TableCell>
                <div className="font-semibold">{item.sceneName || '--'}</div>
                <div className="text-muted-foreground text-xs">{item.sceneDesc || '--'}</div>
              </TableCell>
              <TableCell>
                {item.listBadge && (
                  <div className="mb-1">
                    <span className="bg-primary/10 text-primary inline-block rounded-md px-3 py-1 text-xs font-semibold">
                      {item.listBadge}
                    </span>
                  </div>
                )}
                <div className="text-muted-foreground text-xs">
                  {t('blacklistPage.bizScope.coverage', { coverage: item.coverage || '--' })}
                </div>
              </TableCell>
              <TableCell>
                <div className="flex justify-center">
                  <Switch
                    data-testid={`blacklist-bizscope-switch-${item.sceneCode}`}
                    checked={item.status === 1}
                    disabled={!canChangeStatus || pendingId === item.id}
                    onCheckedChange={next => void handleToggle(item, next)}
                  />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  };

  return (
    <TableContentWrapper>
      <div className="bg-muted/50 text-muted-foreground mb-3 rounded-md p-3 text-sm">
        {t('blacklistPage.bizScope.panelTip')}
      </div>
      <div className="bg-card rounded-md border p-5 shadow-sm" data-testid="blacklist-bizscope">
        <div className="mb-1 text-base font-semibold">{t('blacklistPage.bizScope.cardTitle')}</div>
        <div className="text-muted-foreground mb-4 text-xs">
          {t('blacklistPage.bizScope.cardDesc')}
        </div>
        {renderBody()}
      </div>
    </TableContentWrapper>
  );
}
