import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import { Button } from '@/components/ui/button';
import { TransactionAccountSnapshotForm } from './TransactionAccountSnapshotForm';
import { Funnel, Search, RefreshCcw } from 'lucide-react';
import { RrhInputWithIcon } from '@/components/RrhInputWithIcon';
import { useTranslation } from 'react-i18next';
import { PageInfo } from '@/components/common/PageInfo';
import { DataTable } from '@/components/table';
import type { CRMColumnDef } from '@/components/table';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { HasPerm } from '@/components/common/HasPerm';
import { useDictType, useServerList } from '@/api/hooks/system';
import { PreferencesDialog } from './components/PreferencesDialog';
import { ValueIndicatorConfigDialog } from './components/ValueIndicatorConfigDialog';
import { ExportButton } from '@/components/common/ExportButton';
import { DailySnapshotDialog } from './components/DailySnapshotDialog';
import { exportSnapshot, fetchSnapshotList, getSnapshotGeneratedTime } from './api';
import {
  SNAPSHOT_GENERATED_TIME_KEY,
  type TradingAccountSnapshotItem,
  type TradingAccountSnapshotParams,
} from './types';

type FilterParams = TradingAccountSnapshotParams['params'];
type CommonParams = Pick<TradingAccountSnapshotParams, 'account'>;

const EMPTY_FILTERS: FilterParams = {
  servers: '',
  triggeringEvent: '',
  createTimeStart: '',
  createTimeEnd: '',
  mtTimeStart: '',
  mtTimeEnd: '',
};

const EMPTY_COMMON_PARAMS: CommonParams = { account: '' };

export function TransactionAccountSnapshotPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [resetKey, setResetKey] = useState(0);
  const [params, setParams] = useState<FilterParams>(EMPTY_FILTERS);
  const [commonParams, setCommonParams] = useState<CommonParams>(EMPTY_COMMON_PARAMS);

  const { data: logGeneratedTime, isLoading: logGeneratedTimeLoading } = useQuery({
    queryKey: ['GetSysConfig', SNAPSHOT_GENERATED_TIME_KEY],
    queryFn: getSnapshotGeneratedTime,
  });
  const { data: server, isLoading: serverLoading } = useServerList();
  const { data: triggeringEventRes, isLoading: triggeringEventLoading } = useDictType(
    'crm_triggering_event',
    { enabled: true },
  );
  const { data, isLoading: loading } = useQuery({
    queryKey: ['tradingAccountSnapshotList', params, commonParams, pageNum, pageSize],
    queryFn: () =>
      fetchSnapshotList({
        params,
        ...commonParams,
        pageSize,
        pageNum: pageNum + 1,
        isAsc: 'asc',
        orderByColumn: '',
      }),
  });

  const reset = () => {
    setParams({ ...EMPTY_FILTERS });
    setCommonParams({ ...EMPTY_COMMON_PARAMS });
    setPageNum(0);
    setResetKey(k => k + 1);
    setPageSize(10);
  };

  const allColumns = useMemo<CRMColumnDef<TradingAccountSnapshotItem, unknown>[]>(
    () => [
      {
        fixed: true,
        id: 'No.',
        header: t('overview.Index'),
        cell: ({ row }) => <div>{row.index + 1}</div>,
        size: 50,
      },
      {
        id: 'snapshotId',
        header: t('transactionAccountSnapshotPage.snapshotId'),
        accessorFn: row => row.id,
      },
      {
        id: 'snapshotType',
        header: t('transactionAccountSnapshotPage.snapshotType'),
        accessorFn: row => {
          const labels: Record<string, string> = {
            '1': t('transactionAccountSnapshotPage.snapshotTypeOptions.scheduled'),
            '2': t('transactionAccountSnapshotPage.snapshotTypeOptions.event'),
          };
          return labels[String(row.snapshotType)] ?? '--';
        },
      },
      {
        id: 'serverName',
        header: t('transactionAccountSnapshotPage.serverName'),
        accessorFn: row => row.serverName || '--',
      },
      {
        id: 'account',
        header: t('transactionAccountSnapshotPage.account'),
        accessorFn: row => row.account || '--',
      },
      {
        id: 'currency',
        header: t('transactionAccountSnapshotPage.currency'),
        accessorFn: row => row.currency || '--',
      },
      {
        id: 'triggeringEvent',
        header: t('transactionAccountSnapshotPage.event'),
        accessorFn: row => {
          const dictItem = (triggeringEventRes || []).find(
            i => i.dictValue === String(row.triggeringEvent),
          );
          return dictItem?.dictLabel || '--';
        },
      },
      {
        id: 'createTime',
        header: t('transactionAccountSnapshotPage.snapshotTime'),
        accessorFn: row => row.createTime || '--',
      },
      {
        id: 'mtTime',
        header: t('transactionAccountSnapshotPage.mtTime'),
        accessorFn: row => row.mtTime || '--',
      },
      {
        id: 'balance',
        header: t('transactionAccountSnapshotPage.balance'),
        accessorFn: row => row.balance ?? '--',
      },
      {
        id: 'changeAmount',
        header: t('transactionAccountSnapshotPage.changeAmount'),
        accessorFn: row => row.changeAmount ?? '--',
      },
      {
        id: 'equity',
        header: t('transactionAccountSnapshotPage.equity'),
        accessorFn: row => row.equity ?? '--',
      },
      {
        id: 'credit',
        header: t('transactionAccountSnapshotPage.credit'),
        accessorFn: row => row.credit ?? '--',
      },
      {
        id: 'usedMargin',
        header: t('transactionAccountSnapshotPage.usedMargin'),
        accessorFn: row => row.usedMargin ?? '--',
      },
      {
        id: 'freeMargin',
        header: t('transactionAccountSnapshotPage.freeMargin'),
        accessorFn: row => row.freeMargin ?? '--',
      },
      {
        id: 'marginLevel',
        header: t('transactionAccountSnapshotPage.marginLevel'),
        accessorFn: row => row.marginLevel ?? '--',
      },
      {
        id: 'lever',
        header: t('transactionAccountSnapshotPage.leverage'),
        accessorFn: row => row.lever ?? '--',
      },
      {
        id: 'positionOrders',
        header: t('transactionAccountSnapshotPage.openOrders'),
        accessorFn: row => row.positionOrders ?? '--',
      },
      {
        id: 'positionLots',
        header: t('transactionAccountSnapshotPage.openLots'),
        accessorFn: row => row.positionLots ?? '--',
      },
      {
        id: 'floatingPl',
        header: t('transactionAccountSnapshotPage.floatingProfitLoss'),
        accessorFn: row => row.floatingPl ?? '--',
      },
      {
        id: 'tradingVolume',
        header: t('transactionAccountSnapshotPage.tradingVolume'),
        accessorFn: row => row.tradingVolume ?? '--',
      },
      {
        id: 'profit',
        header: t('transactionAccountSnapshotPage.profit'),
        accessorFn: row => row.profit ?? '--',
      },
      {
        id: 'commission',
        header: t('transactionAccountSnapshotPage.commission'),
        accessorFn: row => row.commission ?? '--',
      },
      {
        id: 'swaps',
        header: t('transactionAccountSnapshotPage.swaps'),
        accessorFn: row => row.swaps ?? '--',
      },
    ],
    [t, triggeringEventRes],
  );
  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('transaction-account-snapshot-table', allColumns);

  const { mutateAsync: exportSnapshotMutate, isPending: exportLoading } = useMutation({
    mutationFn: exportSnapshot,
  });

  return (
    <div>
      <PageInfo title={t('transactionAccountSnapshotPage.title')} />
      <TableContentWrapper>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="w-67 max-w-sm">
            <RrhInputWithIcon
              key={resetKey}
              placeholder={t('transactionAccountSnapshotPage.account')}
              className="h-9"
              leftIcon={<Search className="size-4" />}
              onLeftIconClick={value => {
                setCommonParams(prev => ({ ...prev, account: value }));
                setPageNum(0);
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" className="size-8 cursor-pointer" onClick={reset}>
              <RefreshCcw className="size-3.5" />
            </Button>
            <RrhDrawer
              asChild
              Trigger={
                <Button variant="ghost" className="size-8 cursor-pointer">
                  <Funnel className="size-4" />
                </Button>
              }
              title={t('transactionAccountSnapshotPage.filter')}
              responsiveDirection={{
                mobile: 'bottom',
                desktop: 'right',
              }}
              footerShow={false}
            >
              <TransactionAccountSnapshotForm
                reset={reset}
                params={params}
                commonParams={commonParams}
                setParams={setParams}
                setCommonParams={setCommonParams}
                serverOptions={(server?.rows || []).map(i => ({
                  label: i.serverName,
                  value: i.id,
                }))}
                triggeringEventOptions={(triggeringEventRes || []).map(i => ({
                  label: i.dictLabel,
                  value: i.dictValue,
                }))}
              />
            </RrhDrawer>
            <ColumnVisibilityButton
              columnMeta={columnMeta}
              visibleColumns={visibleColumns}
              onToggle={toggleColumn}
              onBatchReorder={batchUpdateColumns}
              columns={columns}
            />
            <HasPerm perms="system:crmDealAccountLog:snapshot">
              <DailySnapshotDialog
                logGeneratedTime={logGeneratedTime || ''}
                onSuccess={() =>
                  queryClient.invalidateQueries({
                    queryKey: ['GetSysConfig', SNAPSHOT_GENERATED_TIME_KEY],
                  })
                }
              />
            </HasPerm>
            <HasPerm perms="system:crmDealAccountLog:preferenceSetting">
              <PreferencesDialog />
            </HasPerm>
            <HasPerm perms="system:crmDealAccountLog:meritIndexSetting">
              <ValueIndicatorConfigDialog />
            </HasPerm>
            <HasPerm perms="system:crmDealAccountLog:export">
              <ExportButton<TradingAccountSnapshotParams>
                exportFunction={exportSnapshotMutate}
                params={{
                  params,
                  ...commonParams,
                }}
                exportLoading={exportLoading}
                title={t('transactionAccountSnapshotPage.title')}
              />
            </HasPerm>
          </div>
        </div>
        <DataTable
          columns={tableColumns}
          data={data?.rows || []}
          pageCount={Math.ceil(+(data?.total || 0) / pageSize)}
          pageIndex={pageNum}
          pageSize={pageSize}
          onPageChange={setPageNum}
          onPageSizeChange={setPageSize}
          loading={loading || serverLoading || triggeringEventLoading || logGeneratedTimeLoading}
        />
      </TableContentWrapper>
    </div>
  );
}
