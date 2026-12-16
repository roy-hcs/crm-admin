import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ellipsis, RefreshCcw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { CRMColumnDef, DataTable } from '@/components/table';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { useHasPerm } from '@/hooks/useHasPerm';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDropdown } from '@/components/common/RrhDropdown';
import { RrhStatusAlert } from '@/components/common/RrhStatusAlert';
import { RrhDeleteAlert } from '@/components/common/RrhDeleteAlert';
import {
  isChannelEnabled,
  thirdPartyPaymentQueryKeys,
  useChangeThirdPartyPaymentStatus,
  useRemoveThirdPartyPayment,
  useThirdPartyPaymentList,
  type ChannelType,
  type ThirdPartyPaymentListItem,
  type ThirdPartyPaymentStatusParams,
} from '@/api/hooks/setting/thirdPartyPayment';
import { DepositChannelDialog } from './DepositChannelDialog';
import { WithdrawPayChannelDialog } from './WithdrawPayChannelDialog';
import { ChannelKeyDialog } from './ChannelKeyDialog';

const PAY_WAY_LABEL: Record<number, string> = {
  1: 'UNIOTC',
  2: 'MyPay',
};

/**
 * 入金 / 出金通道列表面板（旧页 `crmThirdPaymentSetting.html?channelType=1|2`）。
 *
 * 列差异对齐旧页 JS 的 showColumn/hideColumn：
 *  - 入金：通道名称 / 支付对接 / 支付方式 / 状态 / 排序 / 操作；
 *  - 出金：通道名称 / 支付通道 / 状态 / 排序 / 操作。
 * Key 按钮显示条件对齐旧页：
 *  `((入金 && payJoinType ∈ {1,2}) || (出金 && payJoinType === 2)) && (有 viewKey 或 editKey 权限)`。
 */
export function ChannelPanel({ channelType }: { channelType: ChannelType }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const {
    data: listRes,
    isLoading,
    refetch,
  } = useThirdPartyPaymentList({
    channelType,
    pageSize,
    pageNum: pageNum + 1,
    orderByColumn: '',
    isAsc: 'asc',
  });

  const { mutateAsync: changeStatus } = useChangeThirdPartyPaymentStatus();
  const { mutateAsync: removeChannel } = useRemoveThirdPartyPayment();

  // 权限点以后端 Controller 注解为准
  const canAdd = useHasPerm('system:thirdPartyPaymentSetting:add');
  const canEdit = useHasPerm('system:thirdPartyPaymentSetting:edit');
  const canRemove = useHasPerm('system:thirdPartyPaymentSetting:remove');
  const canChangeStatus = useHasPerm('system:thirdPartyPaymentSetting:edit');
  const canViewKey = useHasPerm('system:thirdPartyPaymentSetting:viewKey');
  const canEditKey = useHasPerm('system:thirdPartyPaymentSetting:editKey');

  const [item, setItem] = useState<ThirdPartyPaymentListItem | undefined>(undefined);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteAlert, setDeleteAlert] = useState(false);
  const [keyItem, setKeyItem] = useState<ThirdPartyPaymentListItem | null>(null);
  const [keyOpen, setKeyOpen] = useState(false);

  const isDeposit = channelType === 1;

  const allColumns = useMemo<CRMColumnDef<ThirdPartyPaymentListItem, unknown>[]>(() => {
    const columns: CRMColumnDef<ThirdPartyPaymentListItem, unknown>[] = [
      {
        id: 'No',
        header: t('table.index'),
        cell: ({ row }) => row.index + 1,
      },
      {
        id: 'channelName',
        header: t('thirdPartyPaymentPage.channelName'),
        cell: ({ row }) => row.original.channelName || '-',
      },
    ];

    if (isDeposit) {
      columns.push(
        {
          id: 'payJoinType',
          header: t('thirdPartyPaymentPage.payJoinType'),
          cell: ({ row }) => {
            const value = row.original.payJoinType;
            if (value === null || value === undefined) return '-';
            if (value === 0) return t('thirdPartyPaymentPage.joinType0');
            if (value === 1) return t('thirdPartyPaymentPage.joinType1');
            if (value === 2) return t('thirdPartyPaymentPage.joinType2');
            return '-';
          },
        },
        {
          id: 'payWay',
          header: t('thirdPartyPaymentPage.payWay'),
          cell: ({ row }) => {
            const value = row.original.payWay;
            return (value !== null && PAY_WAY_LABEL[value]) || '-';
          },
        },
      );
    } else {
      columns.push({
        id: 'payChannel',
        header: t('thirdPartyPaymentPage.payChannel'),
        cell: ({ row }) => row.original.payChannel || '-',
      });
    }

    columns.push(
      {
        id: 'status',
        header: t('table.status'),
        accessorFn: row => row.status,
        cell: ({ row }) => {
          const enabled = isChannelEnabled(row.original.status);
          return (
            <RrhStatusAlert<ThirdPartyPaymentStatusParams>
              params={{ id: row.original.id, status: enabled ? 0 : 1 }}
              tipsText={
                enabled
                  ? t('thirdPartyPaymentPage.statusDisableChannelConfirm')
                  : t('thirdPartyPaymentPage.statusEnableChannelConfirm')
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
          const current = row.original;
          const actions: { label: string; value: string }[] = [];
          if (canEdit) actions.push({ label: t('common.Edit'), value: 'edit' });

          const joinType = current.payJoinType;
          const showKey =
            (isDeposit ? joinType === 1 || joinType === 2 : joinType === 2) &&
            (canViewKey || canEditKey);
          if (showKey) actions.push({ label: 'Key', value: 'key' });

          if (canRemove) actions.push({ label: t('common.delete'), value: 'delete' });
          if (actions.length === 0) return null;

          return (
            <RrhDropdown
              Trigger={<Ellipsis className="size-4" />}
              dropdownList={actions}
              callToAction={action => {
                setItem(current);
                switch (action) {
                  case 'edit':
                    setDialogOpen(true);
                    break;
                  case 'key':
                    setKeyItem(current);
                    setKeyOpen(true);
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
    );

    return columns;
  }, [
    canChangeStatus,
    canEdit,
    canEditKey,
    canRemove,
    canViewKey,
    changeStatus,
    isDeposit,
    refetch,
    t,
  ]);

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility(
      isDeposit
        ? 'setting-payment-third-party-deposit-table'
        : 'setting-payment-third-party-withdraw-table',
      allColumns,
    );

  const handleDeleteSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: thirdPartyPaymentQueryKeys.all });
  };

  const handleResetKeySuccess = () => {
    void queryClient.invalidateQueries({ queryKey: thirdPartyPaymentQueryKeys.all });
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
        <RrhButton variant="ghost" className="size-8 cursor-pointer" onClick={() => void refetch()}>
          <RefreshCcw className="size-3.5" />
        </RrhButton>
        <ColumnVisibilityButton
          columnMeta={columnMeta}
          visibleColumns={visibleColumns}
          onToggle={toggleColumn}
          onBatchReorder={batchUpdateColumns}
          columns={columns}
        />
        {canAdd &&
          (isDeposit ? (
            <DepositChannelDialog mode="add" trigger />
          ) : (
            <WithdrawPayChannelDialog mode="add" trigger />
          ))}
        {isDeposit ? (
          <DepositChannelDialog open={dialogOpen} setOpen={setDialogOpen} mode="edit" item={item} />
        ) : (
          <WithdrawPayChannelDialog
            open={dialogOpen}
            setOpen={setDialogOpen}
            mode="edit"
            item={item}
          />
        )}
      </div>

      <DataTable
        columns={tableColumns}
        data={listRes?.rows || []}
        pageCount={Math.ceil(+(listRes?.total || 0) / pageSize)}
        pageIndex={pageNum}
        pageSize={pageSize}
        onPageChange={setPageNum}
        onPageSizeChange={size => {
          setPageSize(size);
          setPageNum(0);
        }}
        loading={isLoading}
      />

      <ChannelKeyDialog
        open={keyOpen}
        setOpen={setKeyOpen}
        item={keyItem}
        onResetSuccess={handleResetKeySuccess}
      />

      <RrhDeleteAlert<{ ids: string }>
        open={deleteAlert}
        setOpen={setDeleteAlert}
        onSuccess={handleDeleteSuccess}
        confirmFunction={removeChannel}
        params={{ ids: String(item?.id ?? '') }}
        tipsText={t('thirdPartyPaymentPage.deleteChannelConfirm', {
          name: item?.channelName ?? '',
        })}
      />
    </div>
  );
}
