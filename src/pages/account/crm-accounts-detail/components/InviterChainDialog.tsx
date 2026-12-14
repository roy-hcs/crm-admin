import { useGetInviterCustomRebate } from '@/api/hooks/agent/agent';
import type { InviterCustomRebateItem } from '@/api/hooks/agent/types';
import { RrhDialog } from '@/components/common/RrhDialog';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

type InviterChainDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rebateTraderId: string;
  userId: string;
  inviterId?: string;
};

/**
 * 交易返佣行式视图「查看」弹窗：展示上级链各节点的返佣参数（只读表格）。
 * 数据源 POST /system/crmRebateTwoCommissionGroup/getInviterCustomRebate——
 * 灵活独立定佣(paramFillType=3)时后端直接返回锚点 chain_json 整条链（顶层→本人），
 * 其余返回上级链逐级设置；列口径对齐旧版 editCustomGroup（代理信息/返佣层级/返佣参数）。
 */
export const InviterChainDialog = ({
  open,
  onOpenChange,
  rebateTraderId,
  userId,
  inviterId,
}: InviterChainDialogProps) => {
  const { t } = useTranslation();
  const { mutateAsync: getInviterCustomRebate, isPending } = useGetInviterCustomRebate();
  const [rows, setRows] = useState<InviterCustomRebateItem[]>([]);

  useEffect(() => {
    if (!open || !rebateTraderId || !userId) return;
    getInviterCustomRebate({
      rebateTraderId,
      userId,
      inviter: inviterId || undefined,
    })
      .then(res => {
        if (res?.code === 0) setRows(res.data ?? []);
      })
      .catch(console.error);
  }, [open, rebateTraderId, userId, inviterId, getInviterCustomRebate]);

  const close = (next: boolean) => {
    if (!next) setRows([]);
    onOpenChange(next);
  };

  return (
    <RrhDialog
      title={t('user.reabte.setting.template12')}
      open={open}
      onOpenChange={close}
      variant="large"
      type="view"
      formLoading={isPending}
    >
      <TableContentWrapper>
        <div className="text-muted-foreground flex items-center border-b py-2 text-xs font-medium">
          <span className="flex-1">{t('agency.verify.info')}</span>
          <span className="w-36 shrink-0">{t('front.promote.link.r')}</span>
          <span className="w-28 shrink-0 text-right">
            {t('crm.rebate.commission.customer.rebate.value')}
          </span>
        </div>
        {rows.length === 0 ? (
          <div className="text-muted-foreground py-6 text-center text-sm">{t('common.noData')}</div>
        ) : (
          rows.map((row, index) => (
            <div
              key={`${row.rebateLevelName ?? ''}-${index}`}
              className="flex items-center border-b py-2 text-sm last:border-b-0"
            >
              <span className="flex-1 truncate">
                {`${row.lastName ?? ''}${row.name ? ` ${row.name}` : ''}`}
              </span>
              <span className="w-36 shrink-0">{row.rebateLevelName || '—'}</span>
              <span className="w-28 shrink-0 text-right">{row.rebateValue ?? '—'}</span>
            </div>
          ))
        )}
      </TableContentWrapper>
    </RrhDialog>
  );
};
