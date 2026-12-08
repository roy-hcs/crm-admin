import {
  TradingHistoryItem,
  TradingHistoryParams,
  useTradingHistoryList,
} from '@/api/hooks/report';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import { Funnel, RefreshCcw, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RrhInputWithIcon } from '@/components/RrhInputWithIcon';
import { BasicParams } from '@/api/types';
import { PageInfo } from '@/components/common/PageInfo';
import { CRMColumnDef, DataTable, DataTableRef } from '@/components/table';
import { tradingHistoryTypeMap, transactionTypeMap } from '@/lib/constant';
import { Checkbox } from '@/components/ui/checkbox';
import { RrhDialog } from '@/components/common/RrhDialog';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { useTradingHistoryExport } from '@/api/hooks/report/report';
import { TradingHistoryForm } from './components/TradingHistoryForm';
import { BatchDeleteDialog } from './components/BatchDeleteDialog';
import { useInitServerId } from '@/hooks/useInitServerId';
import { ExportButton } from '@/components/common/ExportButton';
import {
  AccountScope,
  EMPTY_ACCOUNT_SCOPE,
  toAccountScopeRequest,
  type AccountScopeValue,
} from '@/components/common/AccountScope';

const formatVolume = (volume: number | null, serverType: number) => {
  if (volume === null) {
    return '-';
  }
  switch (serverType) {
    case 1:
      return (volume * 0.0001).toFixed(2);
    case 2:
      return (volume * 0.01).toFixed(2);
    case 3:
      return volume.toFixed(2);
    case 4:
      return (volume * 0.00001).toFixed(2);
    default:
      return volume.toString();
  }
};

const formatHoldDuration = (
  seconds: number | null,
  units: { day: string; hour: string; minute: string; second: string },
) => {
  if (seconds === null || seconds === undefined) {
    return '-';
  }
  const total = Number(seconds);
  if (Number.isNaN(total) || total < 0) {
    return '-';
  }
  const { day, hour, minute, second } = units;
  if (total < 60) {
    return `${total}${second}`;
  }
  if (total < 3600) {
    const min = Math.floor(total / 60);
    const sec = total % 60;
    return sec === 0 ? `${min}${minute}` : `${min}${minute}${sec}${second}`;
  }
  if (total < 86400) {
    const hours = Math.floor(total / 3600);
    const restMin = Math.floor((total % 3600) / 60);
    return restMin === 0 ? `${hours}${hour}` : `${hours}${hour}${restMin}${minute}`;
  }
  const days = Math.floor(total / 86400);
  const restHour = Math.floor((total % 86400) / 3600);
  return restHour === 0 ? `${days}${day}` : `${days}${day}${restHour}${hour}`;
};

const TradingHistoryDetails = ({ data }: { data: TradingHistoryItem }) => {
  const { t } = useTranslation();
  const detailsData = [
    { label: t('table.fullName'), value: data.name },
    { label: t('table.tradingAccount'), value: data.login },
    {
      label: t('table.transactionType'),
      value:
        data.type === 0 || data.type === 1
          ? transactionTypeMap[data.type as keyof typeof transactionTypeMap]
          : t(tradingHistoryTypeMap[data.type as keyof typeof tradingHistoryTypeMap]) || data.type,
    },
    { label: t('table.symbol'), value: data.symbol },
    {
      label: t('table.volume'),
      value: formatVolume(data.volume, data.serverType || 0),
    },
    {
      label: t('table.price'),
      value: data.price !== null ? `${data.price.toFixed(data.digits || 0)} ${data.currency}` : '-',
      visible: data.serverType === 1,
    },
    {
      label: t('table.tradingTime'),
      value: data.time || '-',
      visible: data.serverType === 1,
    },
    {
      label: t('table.profitAndLoss'),
      value: data.profit !== null ? `${data.profit.toFixed(2)} ${data.currency}` : '-',
      visible: (data.type || 0) < 2,
    },
    {
      label: t('table.takeProfitPrice'),
      value: data.tp !== null ? `${data.tp.toFixed(data.digits || 0)}` : '-',
    },
    {
      label: t('table.stopLossPrice'),
      value: data.sl !== null ? `${data.sl.toFixed(data.digits || 0)}` : '-',
    },
    {
      label: t('table.commission'),
      value: data.commission !== null ? `${data.commission.toFixed(2)} ${data.currency}` : '-',
    },
    {
      label: t('table.swap'),
      value: data.swaps !== null ? `${data.swaps.toFixed(2)} ${data.currency}` : '-',
    },
    { label: t('table.orderNumber'), value: data.ticket?.toString() || '-' },
    { label: t('table.comment'), value: data.comment },
  ].filter(item => item.visible !== false);
  return (
    <div className="grid grid-cols-2 gap-x-0 gap-y-6">
      {detailsData.map((item, index) => {
        return (
          <div className="grid gap-2" key={`${item.label}-${index}`}>
            <div className="text-foreground text-sm leading-5 font-medium">{item.label}</div>
            <div className="text-muted-foreground text-sm leading-5">{item.value || '-'}</div>
          </div>
        );
      })}
    </div>
  );
};
export const TradingHistoryPage = () => {
  const { t } = useTranslation();
  const tableRef = useRef<DataTableRef>(null);
  const { serverId, server, serverLoading } = useInitServerId();

  const [params, setParams] = useState<TradingHistoryParams['params']>({
    selectOther: '',
    historyDealBJStartTime: '',
    historyDealBJEndTime: '',
    historyCloseStartTime: '',
    historyCloseEndTime: '',
    accounts: '',
    historyFuzzyName: '',
  });
  const [otherParams, setOtherParams] = useState<
    Omit<TradingHistoryParams, 'params' | keyof BasicParams>
  >({
    serverType: '',
    serverId: '',
    serverGroupList: '',
    serverGroup: '',
    type: '',
    symbol: '',
    ticket: '',
    login: '',
    accountGroupList: '',
    accounts: '',
    positionID: '',
    entry: '',
    breedGroup: '',
  });

  // 账户范围：代理 + 伞下/直客 + 高级搜索，统一收敛到公用组件的值对象
  const [accountScope, setAccountScope] = useState<AccountScopeValue>({
    ...EMPTY_ACCOUNT_SCOPE,
  });

  const handleScopeChange = useCallback((next: AccountScopeValue) => {
    setAccountScope(next);
    // 与后端契约一致：accounts 在顶层，其余 scope 字段在 params 里；
    // 高级勾选生效时不再提交快捷范围（后端高级搜索优先）。
    const fields = toAccountScopeRequest(next);
    setParams(prev => ({
      ...prev,
      ...fields.params,
    }));
    setOtherParams(prev => ({ ...prev, accounts: fields.accounts }));
    setPageNum(0);
  }, []);

  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    if (server && server.rows && server.rows.length > 0) {
      setOtherParams(prev => ({
        ...prev,
        serverType: server?.rows?.[0]?.serviceType?.toString() || '',
        serverId: server?.rows?.[0]?.id || '',
      }));
    }
  }, [server]);
  const { data, isLoading, refetch } = useTradingHistoryList(
    {
      orderByColumn: '',
      isAsc: 'asc',
      pageNum: pageNum + 1,
      pageSize,
      ...otherParams,
      params: {
        ...params,
      },
    },
    {
      enabled: !!serverId,
    },
  );

  const reset = (preserveAccountScope = false) => {
    setParams(prev => ({
      selectOther: '',
      historyDealBJStartTime: '',
      historyDealBJEndTime: '',
      historyCloseStartTime: '',
      historyCloseEndTime: '',
      historyFuzzyName: '',
      accounts: preserveAccountScope ? prev.accounts : '',
      drirectFlag: preserveAccountScope ? prev.drirectFlag : 'a',
      scopeUserIds: preserveAccountScope ? prev.scopeUserIds : '',
      scopeSelfIds: preserveAccountScope ? prev.scopeSelfIds : '',
      scopeExcludeIds: preserveAccountScope ? prev.scopeExcludeIds : '',
      scopeMode: preserveAccountScope ? prev.scopeMode : EMPTY_ACCOUNT_SCOPE.scopeMode,
      scopeIncludeSelf: preserveAccountScope ? prev.scopeIncludeSelf : '1',
    }));
    if (!preserveAccountScope) {
      setAccountScope({ ...EMPTY_ACCOUNT_SCOPE });
    }
    setOtherParams(prev => ({
      serverType: server?.rows?.[0]?.serviceType?.toString() || '',
      serverId: server?.rows?.[0]?.id || '',
      serverGroupList: '',
      serverGroup: '',
      type: '',
      symbol: '',
      ticket: '',
      login: '',
      accountGroupList: '',
      accounts: preserveAccountScope ? prev.accounts : '',
      positionID: '',
      entry: '',
    }));
    setResetKey(k => k + 1);
    setPageNum(0);
  };

  const allColumns = useMemo<CRMColumnDef<TradingHistoryItem, unknown>[]>(
    () => [
      {
        id: 'select',
        label: t('common.select'),
        header: ({ table }) => (
          <Checkbox
            className="data-[state=checked]:border-slate-700"
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() && 'indeterminate')
            }
            onCheckedChange={value => table.toggleAllPageRowsSelected(!!value)}
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            className="data-[state=checked]:border-slate-700"
            checked={row.getIsSelected()}
            onCheckedChange={value => row.toggleSelected(!!value)}
            aria-label="Select row"
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
      {
        id: 'No.',
        header: t('CRMAccountPage.Index'),
        cell: ({ row }) => <div>{row.index + 1}</div>,
      },
      {
        id: 'userName',
        header: t('CRMAccountPage.UserName'),
        accessorFn: row => row.name,
      },
      {
        id: 'login',
        header: t('table.tradingAccount'),
        accessorFn: row => row.login,
      },
      {
        id: 'ticket',
        header: t('table.orderNumber'),
        accessorFn: row => row.ticket,
      },
      {
        id: 'type',
        header: t('table.transactionType'), // 0: buy, 1: sell
        accessorFn: row =>
          transactionTypeMap[row.type as keyof typeof transactionTypeMap] || row.type,
      },
      {
        id: 'symbol',
        header: t('table.symbol'),
        accessorFn: row => row.symbol,
      },
      {
        id: 'tradeCount',
        header: t('table.volume'),
        cell: ({ row }) => {
          const rowData = row.original;
          return rowData.traderCount && rowData.lotSize ? (
            <div>{(rowData.traderCount / rowData.lotSize).toFixed(2)}</div>
          ) : (
            <div>-</div>
          );
        },
      },
      {
        id: 'openPrice',
        header: t('table.openPrice'),
        accessorFn: row => row.openPrice,
      },
      {
        id: 'openTime',
        header: t('table.openTime'),
        accessorFn: row => row.openTime,
      },
      {
        id: 'closePrice',
        header: t('table.closePrice'),
        accessorFn: row => row.closePrice,
      },
      {
        id: 'closeTime',
        header: t('table.closeTime'),
        accessorFn: row => row.closeTime,
      },
      {
        id: 'holdDurationSeconds',
        header: t('tradingHistoryPage.holdDuration'),
        cell: ({ row }) =>
          formatHoldDuration(row.original.holdDurationSeconds, {
            day: t('tradingHistoryPage.durationUnitDay'),
            hour: t('tradingHistoryPage.durationUnitHour'),
            minute: t('tradingHistoryPage.durationUnitMinute'),
            second: t('tradingHistoryPage.durationUnitSecond'),
          }),
      },
      {
        id: 'profit',
        header: t('table.profitAndLoss'),
        cell: ({ row }) => {
          const rowData = row.original;
          return rowData.profit !== null ? (
            <div>
              {rowData.profit.toFixed(2)} {rowData.currency}
            </div>
          ) : (
            <div>-</div>
          );
        },
      },
      {
        id: 'commission',
        header: t('table.commission'),
        cell: ({ row }) => {
          const rowData = row.original;
          return rowData.commission !== null ? (
            <div>
              {rowData.commission.toFixed(2)} {rowData.currency}
            </div>
          ) : (
            <div>-</div>
          );
        },
      },
      {
        id: 'swaps',
        header: t('table.swap'),
        cell: ({ row }) => {
          const rowData = row.original;
          return rowData.swaps !== null ? (
            <div>
              {rowData.swaps.toFixed(2)} {rowData.currency}
            </div>
          ) : (
            <div>-</div>
          );
        },
      },
      {
        id: 'comment',
        header: t('table.comment'),
        accessorFn: row => row.comment,
      },
      {
        id: 'operate',
        header: () => {
          return <div className="flex justify-center">{t('common.Operation')}</div>;
        },
        cell: ({ row }) => {
          const onClick = (data: TradingHistoryItem) => {
            console.log('Operate on row:', data);
          };
          return (
            <div>
              <RrhDialog
                trigger={
                  <RrhButton variant="ghost" onClick={() => onClick(row.original)}>
                    {t('common.View')}
                  </RrhButton>
                }
                cancelText={t('common.close')}
                confirmShow={false}
                title={t('tradingHistoryPage.tradingHistoryDetail')}
                variant="large"
              >
                <TradingHistoryDetails data={row.original} />
              </RrhDialog>
            </div>
          );
        },
        fixed: 'right',
        size: 50,
      },
    ],
    [t],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility<TradingHistoryItem>('trading-history-table', allColumns);

  const { mutateAsync: exportTradingHistory, isPending: exportLoading } = useTradingHistoryExport();

  const [ids, setIds] = useState<string[]>([]);

  const onSuccess = () => {
    setIds([]);
    tableRef.current?.selectionClear?.();
    refetch();
  };

  const onSelectionChange = (its: TradingHistoryItem[]) => {
    const ids = its.filter(i => i.uuid).map(j => j.uuid || '');
    setIds(ids);
  };

  return (
    <div>
      <PageInfo title={t('tradingHistoryPage.tradingHistory')} />
      <TableContentWrapper>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <AccountScope value={accountScope} onChange={handleScopeChange} server={serverId} />
            <RrhInputWithIcon
              key={resetKey}
              placeholder={t('common.pleaseInput', { field: t('table.orderNumber') })}
              className="h-9"
              leftIcon={<Search className="size-4 cursor-pointer" />}
              onLeftIconClick={e => {
                setOtherParams(prev => ({ ...prev, ticket: e }));
                setPageNum(0);
              }}
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <RrhButton variant="ghost" className="size-8 cursor-pointer" onClick={() => reset()}>
              <RefreshCcw className="size-3.5" />
            </RrhButton>
            <RrhDrawer
              headerShow={false}
              asChild
              responsiveDirection={{
                mobile: 'bottom',
                desktop: 'right',
              }}
              footerShow={false}
              Trigger={
                <RrhButton variant="ghost" className="size-8">
                  <Funnel />
                </RrhButton>
              }
            >
              <TradingHistoryForm
                params={params}
                otherParams={otherParams}
                reset={reset}
                loading={isLoading}
                serverLoading={serverLoading}
                serverList={server?.rows || []}
                setParams={setParams}
                setOtherParams={setOtherParams}
              />
            </RrhDrawer>
            <ColumnVisibilityButton
              columnMeta={columnMeta}
              visibleColumns={visibleColumns}
              onToggle={toggleColumn}
              onBatchReorder={batchUpdateColumns}
              columns={columns}
            />
            <ExportButton<TradingHistoryParams>
              title={t('tradingHistoryPage.tradingHistory')}
              exportFunction={exportTradingHistory}
              params={{
                params,
                ...otherParams,
              }}
              exportLoading={exportLoading}
            />
            <BatchDeleteDialog type="d" onSuccess={onSuccess} ids={ids} serverId={serverId} />
          </div>
        </div>

        <DataTable
          ref={tableRef}
          columns={tableColumns}
          data={data?.rows || []}
          pageCount={Math.ceil(+(data?.total || 0) / pageSize)}
          pageIndex={pageNum}
          pageSize={pageSize}
          onPageChange={setPageNum}
          onPageSizeChange={setPageSize}
          loading={isLoading}
          onSelectionChange={onSelectionChange}
        />
      </TableContentWrapper>
    </div>
  );
};
