import { useEffect, useMemo, useState } from 'react';
import { AccountScope, useAccountScopeToolbar } from '@/components/common/AccountScope';
import dayjs from 'dayjs';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import { Button } from '@/components/ui/button';
import { TradingItem, TradingParams, useRebateList, useRebateSum } from '@/api/hooks/report';
import { TradingForm } from './TradingForm';
import { RebateSummaryRow } from '../components/RebateSummaryRow';
import { Funnel, Search, RefreshCcw } from 'lucide-react';
import { RrhInputWithIcon } from '@/components/RrhInputWithIcon';
import { useTranslation } from 'react-i18next';
import { useGetCrmRebateTraders } from '@/api/hooks/system/system';
import { PageInfo } from '@/components/common/PageInfo';
import { CRMColumnDef, DataTable } from '@/components/table';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { BasicParams } from '@/api/types';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { useInitServerId } from '@/hooks/useInitServerId';
import { useRebateExport } from '@/api/hooks/report/report';
import { ExportButton } from '@/components/common/ExportButton';

const defaultVerifyTime = () => ({
  beginVerifyTime: dayjs().subtract(5, 'day').startOf('day').format('YYYY-MM-DD HH:mm'),
  endVerifyTime: dayjs().endOf('day').format('YYYY-MM-DD HH:mm'),
});

export function TradingPage() {
  const { t } = useTranslation();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [resetKey, setResetKey] = useState(0);
  const [params, setParams] = useState<TradingParams['params']>({
    startTraderTime: '',
    endTraderTime: '',
    ...defaultVerifyTime(),
    accounts: '',
  });
  const [commonParams, setCommonParams] = useState<
    Omit<TradingParams, 'params' | keyof BasicParams>
  >({
    trderAccount: '',
    mtOrder: '',
    taderType: '',
    conditionName: '',
    rebateTraderId: '',
    serverGroup: '',
    rebateType: '1',
    name: '',
  });
  const { serverId, setServerId, server, serverLoading } = useInitServerId();
  const { data: RebateTraders, isLoading: RebateTradersLoading } = useGetCrmRebateTraders('1');

  const { data: AgencyClientTracking, isLoading: AgencyClientTrackingLoading } = useRebateList(
    {
      params,
      pageSize,
      ...commonParams,
      pageNum: pageNum + 1,
      serverId,
      serverGroupList: commonParams.serverGroup,
      rebateTraderIdList: commonParams.rebateTraderId,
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

      startTraderTime: '',
      endTraderTime: '',
      ...defaultVerifyTime(),
      accounts: preserveAccountScope ? prev.accounts : '',
    }));
    setCommonParams({
      trderAccount: '',
      mtOrder: '',
      taderType: '',
      conditionName: '',
      rebateTraderId: '',
      serverGroup: '',
      rebateType: '1',
      name: '',
    });
    setResetKey(k => k + 1);
    setPageNum(0);
    setPageSize(10);
  };

  const { mutate: getRebateSum, data: sumData, isPending: sumLoading } = useRebateSum();
  const [sumShow, setSumShow] = useState(false);
  const getSumData = () => {
    setSumShow(true);
    getRebateSum({
      params,
      ...commonParams,
      serverId,
      serverGroupList: commonParams.serverGroup,
      rebateTraderIdList: commonParams.rebateTraderId,
    });
  };
  useEffect(() => {
    setSumShow(false);
  }, [AgencyClientTracking]);

  const allColumns = useMemo<CRMColumnDef<TradingItem, unknown>[]>(
    () => [
      {
        id: 'No.',
        header: t('overview.Index'),
        cell: ({ row }) => <div>{row.index + 1}</div>,
      },
      {
        id: 'serverName',
        header: t('trading.serverName'),
        accessorFn: row => row.serverName,
      },
      {
        id: 'mtOrder',
        header: t('trading.mtOrder'),
        accessorFn: row => row.mtOrder,
      },
      {
        id: 'login',
        header: t('trading.login'),
        accessorFn: row => row.login,
      },
      {
        id: 'name',
        header: t('trading.name'),
        accessorFn: row => row.name,
      },
      {
        id: 'symbol',
        accessorKey: 'symbol',
        header: t('trading.symbol'),
        accessorFn: row => row.symbol,
      },
      {
        id: 'volume',
        accessorKey: 'volume',
        header: t('trading.volume'),
        accessorFn: row => row.volume,
      },
      {
        id: 'traderTime',
        accessorKey: 'traderTime',
        header: t('trading.traderTime'),
        accessorFn: row => row.traderTime,
      },
      {
        id: 'userName',
        accessorKey: 'userName',
        header: t('trading.userName'),
        cell: ({ row }) => (
          <div>
            <div>{row.original.userName}</div>
            <div>{row.original.showId}</div>
          </div>
        ),
      },
      {
        id: 'rebateTotalAmt',
        accessorKey: 'rebateTotalAmt',
        header: t('trading.rebateTotalAmt'),
        cell: ({ row }) => (
          <div>
            <div>{(row.original.rebateTotalAmt || '') + (row.original.currency || '')}</div>
            <div>
              {(row.original.rebateFixedAmt || '') + '+' + (row.original.rebatePointsAmt || '')}
            </div>
          </div>
        ),
      },
      {
        id: 'rebateAccountName',
        accessorKey: 'rebateAccountName',
        header: t('trading.rebateAccountName'),
        accessorFn: row => row.rebateAccountName,
      },
      {
        id: 'rebateTime',
        accessorKey: 'rebateTime',
        header: t('trading.rebateTime'),
        accessorFn: row => row.rebateTime,
      },
      {
        id: 'rebateTraderName',
        accessorKey: 'rebateTraderName',
        header: t('trading.rebateTraderName'),
        accessorFn: row => row.rebateTraderName,
      },
    ],
    [t],
  );
  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('commission-trading-reports-table', allColumns);

  const { mutateAsync: exportRebate, isPending: exportLoading } = useRebateExport();

  return (
    <div>
      <PageInfo title={t('trading.title')} />
      <TableContentWrapper>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <AccountScope value={accountScope} onChange={onAccountScopeChange} server={serverId} />
            <RrhInputWithIcon
              key={resetKey}
              placeholder={t('common.pleaseInput', { field: t('trading.mtOrder') })}
              className="h-9"
              leftIcon={<Search className="size-4" />}
              onLeftIconClick={e => {
                setPageNum(0);
                setCommonParams(prev => ({
                  ...prev,
                  mtOrder: e,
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
              <TradingForm
                reset={reset}
                params={params}
                commonParams={commonParams}
                setParams={setParams}
                setServerId={setServerId}
                setCommonParams={setCommonParams}
                serverOptions={server?.rows || []}
                RebateTradersOptions={RebateTraders || []}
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
            <ExportButton<TradingParams>
              title={t('trading.title')}
              exportFunction={exportRebate}
              params={{
                params,
                ...commonParams,
                serverId,
                serverGroupList: commonParams.serverGroup,
                rebateTraderIdList: commonParams.rebateTraderId,
              }}
              exportLoading={exportLoading}
            />
          </div>
        </div>
        <DataTable
          columns={tableColumns}
          data={AgencyClientTracking?.rows || []}
          pageCount={Math.ceil(+(AgencyClientTracking?.total || 0) / pageSize)}
          pageIndex={pageNum}
          pageSize={pageSize}
          onPageChange={setPageNum}
          onPageSizeChange={setPageSize}
          loading={AgencyClientTrackingLoading || serverLoading || RebateTradersLoading}
          CustomRow={
            <RebateSummaryRow
              show={sumShow}
              loading={sumLoading}
              sumData={sumData}
              onGetSum={getSumData}
              volumeIndex={6}
              rebateIndex={9}
              columnCount={tableColumns.length}
            />
          }
        />
      </TableContentWrapper>
    </div>
  );
}
