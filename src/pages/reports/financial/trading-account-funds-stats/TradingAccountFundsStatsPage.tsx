import { useMemo, useState } from 'react';
import { AccountScope, useAccountScopeToolbar } from '@/components/common/AccountScope';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import { Button } from '@/components/ui/button';
import {
  TradingAccountFundsStatsItem,
  TradingAccountFundsStatsParams,
  useTradingAccountFundsStats,
} from '@/api/hooks/report';
import { TradingAccountTransactionsForm } from './TradingAccountTransactionsForm';
import { Funnel, Search, RefreshCcw } from 'lucide-react';
import { RrhInputWithIcon } from '@/components/RrhInputWithIcon';
import { useTranslation } from 'react-i18next';
import { PageInfo } from '@/components/common/PageInfo';
import { CRMColumnDef, DataTable } from '@/components/table';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { BasicParams } from '@/api/types';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { useInitServerId } from '@/hooks/useInitServerId';
import { ExportButton } from '@/components/common/ExportButton';
import { useStatisticsExport } from '@/api/hooks/report/report';

export function TradingAccountFundsStatsPage() {
  const { t } = useTranslation();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [resetKey, setResetKey] = useState(0);
  const [params, setParams] = useState<TradingAccountFundsStatsParams['params']>({
    serverGroupList: '',
    fuzzyAccount: '',
    fuzzyName: '',
    statisticStartTime: '',
    statisticEndTime: '',
    accounts: '',
  });
  const [commonParams, setCommonParams] = useState<
    Omit<TradingAccountFundsStatsParams, 'params' | keyof BasicParams>
  >({
    serverGroup: '',
    accounts: '',
    accountGroupList: '',
  });

  const { serverId, setServerId, server, serverLoading } = useInitServerId();

  const { data: data, isLoading: dataLoading } = useTradingAccountFundsStats(
    {
      server: serverId,
      params,
      ...commonParams,
      pageNum: pageNum + 1,
      pageSize,
      isAsc: 'asc',
      orderByColumn: '',
    },
    { enabled: !!serverId },
  );

  const {
    accountScope,
    onChange: onAccountScopeChange,
    resetScope,
  } = useAccountScopeToolbar(setParams, undefined, setPageNum);

  const reset = (preserveAccountScope = false) => {
    if (!preserveAccountScope) resetScope();
    setParams(prev => ({
      ...(preserveAccountScope ? prev : {}),

      serverGroupList: '',
      fuzzyAccount: '',
      fuzzyName: '',
      statisticStartTime: '',
      statisticEndTime: '',
      accounts: preserveAccountScope ? prev.accounts : '',
    }));
    setCommonParams({
      serverGroup: '',
      accounts: preserveAccountScope ? params.accounts : '',
      accountGroupList: '',
    });
    setResetKey(k => k + 1);
    setPageNum(0);
    setPageSize(10);
  };

  const allColumns = useMemo<CRMColumnDef<TradingAccountFundsStatsItem, unknown>[]>(
    () => [
      {
        id: 'No.',
        header: t('overview.Index'),
        cell: ({ row }) => <div>{row.index + 1}</div>,
      },
      {
        id: 'name',
        header: t('tradingAccountTransactions.name'),
        accessorFn: row => row.name,
      },
      {
        id: 'login',
        header: t('tradingAccountTransactions.login'),
        accessorFn: row => row.login,
      },
      {
        id: 'balance',
        header: t('tradingAccountFundsStats.balance') + ' (+)',
        cell: ({ row }) => {
          return (
            <div>
              <div>{row?.original?.positiveBalanceCount ?? '0'}</div>
              <div>
                {Number(row?.original?.positiveBalance ?? 0).toFixed(2) + row?.original?.currency}
              </div>
            </div>
          );
        },
      },
      {
        id: 'inputAmountCount',
        header: t('tradingAccountFundsStats.inputAmountCount'),
        cell: ({ row }) => {
          return (
            <div>
              <div>{row?.original?.inputAmountCount ?? '0'}</div>
              <div>
                {Number(row?.original?.inputAmount ?? 0).toFixed(2) + row?.original?.currency}
              </div>
            </div>
          );
        },
      },
      {
        id: 'sysInputAmountCount',
        header: t('tradingAccountFundsStats.sysInputAmountCount'),
        cell: ({ row }) => {
          return (
            <div>
              <div>{row?.original?.sysInputAmountCount ?? '0'}</div>
              <div>
                {Number(row?.original?.sysInputAmount ?? 0).toFixed(2) + row?.original?.currency}
              </div>
            </div>
          );
        },
      },
      {
        id: 'commissionInputAmountCount',
        header: t('tradingAccountFundsStats.commissionInputAmountCount'),
        cell: ({ row }) => {
          return (
            <div>
              <div>{row?.original?.commissionInputAmountCount ?? '0'}</div>
              <div>
                {Number(row?.original?.commissionInputAmount ?? 0).toFixed(2) +
                  row?.original?.currency}
              </div>
            </div>
          );
        },
      },
      {
        id: 'insideTransferInputAmountCount',
        header: t('tradingAccountFundsStats.insideTransferInputAmountCount'),
        cell: ({ row }) => {
          return (
            <div>
              <div>{row?.original?.insideTransferInputAmountCount ?? '0'}</div>
              <div>
                {Number(row?.original?.insideTransferInputAmount ?? 0).toFixed(2) +
                  row?.original?.currency}
              </div>
            </div>
          );
        },
      },
      {
        id: 'negativeBalanceCount',
        header: t('tradingAccountFundsStats.negativeBalanceCount') + ' (-)',
        cell: ({ row }) => {
          return (
            <div>
              <div>{row?.original?.negativeBalanceCount ?? '0'}</div>
              <div>
                {Number(row?.original?.negativeBalance ?? 0).toFixed(2) + row?.original?.currency}
              </div>
            </div>
          );
        },
      },
      {
        id: 'outAmountCount',
        header: t('tradingAccountFundsStats.outAmountCount'),
        cell: ({ row }) => {
          return (
            <div>
              <div>{row?.original?.outAmountCount ?? '0'}</div>
              <div>
                {Number(row?.original?.outAmount ?? 0).toFixed(2) + row?.original?.currency}
              </div>
            </div>
          );
        },
      },
      {
        id: 'sysOutAmountCount',
        header: t('tradingAccountFundsStats.sysOutAmountCount'),
        cell: ({ row }) => {
          return (
            <div>
              <div>{row?.original?.sysOutAmountCount ?? '0'}</div>
              <div>
                {Number(row?.original?.sysOutAmount ?? 0).toFixed(2) + row?.original?.currency}
              </div>
            </div>
          );
        },
      },
      {
        id: 'insideTransferOutAmountCount',
        header: t('tradingAccountFundsStats.insideTransferOutAmountCount'),
        cell: ({ row }) => {
          return (
            <div>
              <div>{row?.original?.insideTransferOutAmountCount ?? '0'}</div>
              <div>
                {Number(row?.original?.insideTransferOutAmount ?? 0).toFixed(2) +
                  row?.original?.currency}
              </div>
            </div>
          );
        },
      },
      {
        id: 'creditInputAmountCount',
        header: t('tradingAccountFundsStats.creditInputAmountCount'),
        cell: ({ row }) => {
          return (
            <div>
              <div>{row?.original?.creditInputAmountCount ?? '0'}</div>
              <div>
                {Number(row?.original?.creditInputAmount ?? 0).toFixed(2) + row?.original?.currency}
              </div>
            </div>
          );
        },
      },
      {
        id: 'creditOutAmountCount',
        header: t('tradingAccountFundsStats.creditOutAmountCount'),
        cell: ({ row }) => {
          return (
            <div>
              <div>{row?.original?.creditOutAmountCount ?? '0'}</div>
              <div>
                {Number(row?.original?.creditOutAmount ?? 0).toFixed(2) + row?.original?.currency}
              </div>
            </div>
          );
        },
      },
      {
        id: 'profitLoss',
        header: t('tradingAccountFundsStats.profitLoss'),
        accessorFn: row => row.profitLoss || `0${row.currency}`,
      },
      {
        id: 'currentBalance',
        header: t('tradingAccountFundsStats.currentbalance'),
        accessorFn: row => row.balance || `0${row.currency}`,
      },
    ],
    [t],
  );
  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('trading-account-funds-stats-table', allColumns);

  const { mutateAsync: exportStatistics, isPending: exportLoading } = useStatisticsExport();

  return (
    <div>
      <PageInfo title={t('tradingAccountFundsStats.title')} desc={t('common.tips')} />
      <TableContentWrapper>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <AccountScope value={accountScope} onChange={onAccountScopeChange} server={serverId} />
            <RrhInputWithIcon
              key={resetKey}
              placeholder={t('table.nameOrEmail')}
              className="h-9"
              leftIcon={<Search className="size-4" />}
              onLeftIconClick={e => {
                setPageNum(0);
                setParams(prev => ({
                  ...prev,
                  fuzzyName: e,
                }));
              }}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" className="size-8 cursor-pointer" onClick={() => reset()}>
              <RefreshCcw className="size-3.5" />
            </Button>
            <RrhDrawer
              asChild
              Trigger={
                <Button variant="ghost" className="size-8 cursor-pointer">
                  <Funnel className="size-4" />
                </Button>
              }
              title="Filter"
              responsiveDirection={{
                mobile: 'bottom',
                desktop: 'right',
              }}
              footerShow={false}
            >
              <TradingAccountTransactionsForm
                reset={reset}
                params={params}
                commonParams={commonParams}
                setParams={setParams}
                setCommonParams={setCommonParams}
                setServerId={setServerId}
                serverOptions={server?.rows || []}
                initialServerId={serverId}
              />
            </RrhDrawer>
            <ColumnVisibilityButton
              columnMeta={columnMeta}
              visibleColumns={visibleColumns}
              onToggle={toggleColumn}
              onBatchReorder={batchUpdateColumns}
              columns={columns}
            />
            <ExportButton<TradingAccountFundsStatsParams>
              exportFunction={exportStatistics}
              params={{
                server: serverId,
                params,
                ...commonParams,
              }}
              exportLoading={exportLoading}
              title={t('tradingAccountFundsStats.title')}
            />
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
          loading={dataLoading || serverLoading}
        />
      </TableContentWrapper>
    </div>
  );
}
