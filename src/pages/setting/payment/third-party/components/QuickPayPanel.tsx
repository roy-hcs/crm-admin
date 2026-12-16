import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ellipsis, Info, RefreshCcw } from 'lucide-react';
import { CRMColumnDef, DataTable } from '@/components/table';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { useHasPerm } from '@/hooks/useHasPerm';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDropdown } from '@/components/common/RrhDropdown';
import { RrhStatusAlert } from '@/components/common/RrhStatusAlert';
import { RrhDeleteAlert } from '@/components/common/RrhDeleteAlert';
import {
  useChangeQuickPaySettingStatus,
  useQuickPaySettingList,
  useRemoveQuickPaySetting,
} from '@/api/hooks/setting/quickPay';
import type { QuickPaySettingItem, QuickPayStatusParams } from '@/api/hooks/setting/quickPay';
import { QuickPayDialog } from './QuickPayDialog';
import { QuickPayInfoDialog } from './QuickPayInfoDialog';

function isEnabledStatus(status: QuickPaySettingItem['status']): boolean {
  return status === true || Number(status) === 1;
}

/**
 * 快捷支付 tab：列表 + 新增 / 编辑 / 删除 / 启停 + 功能介绍。
 * 对应旧页 `templates/system/crmQuickPaymentSetting/crmQuickPaymentSetting.html`
 * 及其 add.html / edit.html。
 */
export const QuickPayPanel = () => {
  const { t } = useTranslation();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const {
    data: quickPayList,
    isLoading: quickPayListLoading,
    refetch,
  } = useQuickPaySettingList({
    pageSize,
    pageNum: pageNum + 1,
    orderByColumn: '',
    isAsc: 'asc',
  });

  const { mutateAsync: changeStatus } = useChangeQuickPaySettingStatus();
  const { mutateAsync: removeQuickPay } = useRemoveQuickPaySetting();

  // 权限点以后端注解为准：
  // - add/edit/remove 对应 system:quickPaySet:add / edit / remove
  // - change-status 后端注解为 system:thirdPaymentSetting:edit（见 Controller#changeStatus）
  const canAdd = useHasPerm('system:quickPaySet:add');
  const canEdit = useHasPerm('system:quickPaySet:edit');
  const canRemove = useHasPerm('system:quickPaySet:remove');
  const canChangeStatus = useHasPerm('system:thirdPaymentSetting:edit');

  const [item, setItem] = useState<QuickPaySettingItem | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [deleteAlert, setDeleteAlert] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const allColumns = useMemo<CRMColumnDef<QuickPaySettingItem, unknown>[]>(
    () => [
      {
        id: 'No',
        header: t('table.index'),
        cell: ({ row }) => row.index + 1,
      },
      {
        id: 'platformName',
        header: t('thirdPartyPaymentPage.platformName'),
        cell: ({ row }) => row.original.platformName || '-',
      },
      {
        id: 'platformId',
        header: t('thirdPartyPaymentPage.platformId'),
        cell: ({ row }) => row.original.platformId || '-',
      },
      {
        id: 'status',
        header: t('table.status'),
        accessorFn: row => row.status,
        cell: ({ row }) => {
          const enabled = isEnabledStatus(row.original.status);
          return (
            <RrhStatusAlert<QuickPayStatusParams>
              params={{
                id: row.original.id,
                status: enabled ? 0 : 1,
              }}
              tipsText={
                enabled
                  ? t('thirdPartyPaymentPage.statusDisableConfirm')
                  : t('thirdPartyPaymentPage.statusEnableConfirm')
              }
              checked={enabled}
              confirmFunction={changeStatus}
              onSuccess={refetch}
              disabled={!canChangeStatus}
            />
          );
        },
      },
      {
        id: 'sort',
        header: t('thirdPartyPaymentPage.sort'),
        cell: ({ row }) => row.original.sort ?? '-',
      },
      {
        id: 'operate',
        header: () => t('common.Operation'),
        cell: ({ row }) => {
          const actions: { label: string; value: string }[] = [];
          if (canEdit) actions.push({ label: t('common.Edit'), value: 'edit' });
          if (canRemove) actions.push({ label: t('common.delete'), value: 'delete' });
          if (actions.length === 0) return null;

          return (
            <RrhDropdown
              Trigger={<Ellipsis className="size-4" />}
              dropdownList={actions}
              callToAction={action => {
                setItem(row.original);
                switch (action) {
                  case 'edit':
                    setOpen(true);
                    break;
                  case 'delete':
                    setDeleteAlert(true);
                    break;
                  default:
                    break;
                }
              }}
            />
          );
        },
        fixed: 'right',
      },
    ],
    [canChangeStatus, canEdit, canRemove, changeStatus, refetch, t],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('setting-payment-third-party-quick-pay-table', allColumns);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="text-primary flex cursor-pointer items-center gap-1 text-sm hover:underline"
          onClick={() => setInfoOpen(true)}
        >
          <Info className="size-4" />
          <span>{t('thirdPartyPaymentPage.what')}</span>
          <span className="font-medium">{t('thirdPartyPaymentPage.viewMore')}</span>
        </button>
        <div className="flex items-center gap-2">
          <RrhButton
            variant="ghost"
            className="size-8 cursor-pointer"
            onClick={() => void refetch()}
          >
            <RefreshCcw className="size-3.5" />
          </RrhButton>
          <ColumnVisibilityButton
            columnMeta={columnMeta}
            visibleColumns={visibleColumns}
            onToggle={toggleColumn}
            onBatchReorder={batchUpdateColumns}
            columns={columns}
          />
          {canAdd && <QuickPayDialog mode="add" trigger />}
          <QuickPayDialog open={open} setOpen={setOpen} mode="edit" item={item} />
        </div>
      </div>

      <DataTable
        columns={tableColumns}
        data={quickPayList?.rows || []}
        pageCount={Math.ceil(+(quickPayList?.total || 0) / pageSize)}
        pageIndex={pageNum}
        pageSize={pageSize}
        onPageChange={setPageNum}
        onPageSizeChange={setPageSize}
        loading={quickPayListLoading}
      />

      <QuickPayInfoDialog open={infoOpen} onOpenChange={setInfoOpen} />

      <RrhDeleteAlert<{ ids: string }>
        open={deleteAlert}
        setOpen={setDeleteAlert}
        onSuccess={refetch}
        confirmFunction={removeQuickPay}
        params={{ ids: String(item?.id ?? '') }}
        tipsText={t('thirdPartyPaymentPage.deleteConfirm', { name: item?.platformName ?? '' })}
      />
    </div>
  );
};
