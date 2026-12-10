import { useCallback, useMemo, useRef, useState } from 'react';
import { AccountScope, useAccountScopeToolbar } from '@/components/common/AccountScope';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import { Button } from '@/components/ui/button';
import { CrmUserDealItem, CrmUserDealListParams, useCrmUserDealList } from '@/api/hooks/report';
import { TradingAccountTransactionsForm } from './TradingAccountTransactionsForm';
import { Funnel, Search, RefreshCcw } from 'lucide-react';
import { RrhInputWithIcon } from '@/components/RrhInputWithIcon';
import { useTranslation } from 'react-i18next';
import { PageInfo } from '@/components/common/PageInfo';
import { BasicParams } from '@/api/types';
import { CRMColumnDef, DataTable, DataTableRef } from '@/components/table';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { useInitServerId } from '@/hooks/useInitServerId';
import { useCrmUserDealExport, useCrmUserDealListDetail } from '@/api/hooks/report/report';
import { ExportButton } from '@/components/common/ExportButton';
import { Checkbox } from '@/components/ui/checkbox';
import { RrhButton } from '@/components/common/RrhButton';
import { BatchDeleteDialog } from '../../trading/history/components/BatchDeleteDialog';
import { TradingAccountTransactionDetailDialog } from './TradingAccountTransactionDetailDialog';
import { oprType } from '@/lib/utils';

export function TradingAccountTransactionsPage() {
  const { t } = useTranslation();
  const tableRef = useRef<DataTableRef>(null);
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [resetKey, setResetKey] = useState(0);
  const [params, setParams] = useState<CrmUserDealListParams['params']>({
    historyFuzzyName: '',
    accounts: '',
    operationStart: '',
    operationEnd: '',
    fuzzyCrmAccount: '',
  });
  const [commonParams, setCommonParams] = useState<
    Omit<CrmUserDealListParams, 'params' | keyof BasicParams>
  >({
    ticket: '',
    login: '',
    comment: '',
    opeTypeList: '',
    serverGroupList: '',
    accountGroupList: '',
    accounts: '',
  });

  const { serverId, setServerId, server, serverLoading } = useInitServerId();
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [detailId, setDetailId] = useState<string>('');
  const {
    data: data,
    isLoading: dataLoading,
    refetch,
  } = useCrmUserDealList(
    {
      params,
      pageSize,
      ...commonParams,
      serverId,
      pageNum: pageNum + 1,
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

      historyFuzzyName: '',
      accounts: preserveAccountScope ? prev.accounts : '',
      operationStart: '',
      operationEnd: '',
      fuzzyCrmAccount: '',
    }));
    setCommonParams({
      opeTypeList: '',
      serverGroupList: '',
      accountGroupList: '',
      accounts: preserveAccountScope ? params.accounts : '',
      ticket: '',
      login: '',
      comment: '',
    });
    setResetKey(k => k + 1);
    setPageNum(0);
    setPageSize(10);
  };
  const { data: depositDetail, isLoading: depositDetailLoading } = useCrmUserDealListDetail(
    detailId,
    detailDialogOpen && !!detailId,
  );
  // useCallback 包裹：allColumns 的 useMemo 依赖引用本函数（exhaustive-deps）
  const openDepositDetail = useCallback((id: string) => {
    setDetailId(id);
    setDetailDialogOpen(true);
  }, []);

  const allColumns = useMemo<CRMColumnDef<CrmUserDealItem, unknown>[]>(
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
        size: 50,
        header: t('overview.Index'),
        cell: ({ row }) => <div>{row.index + 1}</div>,
      },
      {
        id: 'login',
        header: t('tradingAccountTransactions.login'),
        accessorFn: row => row.login,
      },
      {
        id: 'name',
        header: t('tradingAccountTransactions.name'),
        accessorFn: row => row.name,
      },
      {
        id: 'crmLastName',
        header: t('tradingAccountTransactions.crmLastName'),
        cell: ({ row }) => {
          if (row?.original?.crmLastName || row?.original?.crmName || row?.original?.crmShowId) {
            return (
              <div>
                <div>{(row?.original?.crmLastName ?? '') + (row?.original?.crmName ?? '')}</div>
                <div>{row.original.crmShowId ?? '--'}</div>
              </div>
            );
          }
          return '--';
        },
      },
      {
        id: 'type',
        accessorKey: 'type',
        header: t('table.operationType'),
        accessorFn: row => row.type,
        // 操作类型列与旧版 crmUserDeal.html formatter 对齐：
        // SO compensation(19) / SO Credit Compensation(20) 两枚举直接取字典标签，
        // 其余走原后台 oprType 分类（CAP-32158）
        cell: ({ row }) => {
          const { type } = row.original;
          if (type === 19 || type === 20) {
            return t(`tradingAccountTransactions.type.${type}`);
          }
          const typeKey = oprType(row.original);
          return typeKey ? t(typeKey) : '--';
        },
      },
      {
        id: 'profit',
        accessorKey: 'profit',
        header: t('tradingAccountTransactions.profit'),
        accessorFn: row => row.profit,
      },
      {
        id: 'time',
        accessorKey: 'time',
        header: t('tradingAccountTransactions.time'),
        accessorFn: row => row.time,
      },
      {
        id: 'ticket',
        accessorKey: 'ticket',
        header: t('table.orderNumber'),
        accessorFn: row => row.ticket,
      },
      {
        id: 'order_num',
        accessorKey: 'order_num',
        header: t('tradingAccountTransactions.order_num'),
        accessorFn: row => row.order_num,
      },
      {
        id: 'comment',
        accessorKey: 'comment',
        header: t('tradingAccountTransactions.comment'),
        accessorFn: row => row.comment,
      },
      {
        id: 'operate',
        header: () => {
          return <div className="flex justify-center">{t('common.Operation')}</div>;
        },
        cell: ({ row }) => {
          return (
            <div>
              <RrhButton variant="ghost" onClick={() => openDepositDetail(row.original.id || '')}>
                {t('common.View')}
              </RrhButton>
            </div>
          );
        },
        fixed: 'right',
        size: 50,
        label: t('common.Operation'),
      },
    ],
    [t, openDepositDetail],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('trading-account-transactions-table', allColumns);

  const { mutateAsync: exportCrmUserDeal, isPending: exportLoading } = useCrmUserDealExport();
  const [ids, setIds] = useState<string[]>([]);

  const onSuccess = () => {
    setIds([]);
    tableRef.current?.selectionClear?.();
    refetch();
  };

  const onSelectionChange = (items: CrmUserDealItem[]) => {
    const ids = items.map(item => item.id || '');
    setIds(ids);
  };

  return (
    <div>
      <PageInfo title={t('tradingAccountTransactions.title')} desc={t('common.tips')} />
      <TableContentWrapper>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <AccountScope value={accountScope} onChange={onAccountScopeChange} server={serverId} />
            <RrhInputWithIcon
              key={resetKey}
              placeholder={t('common.pleaseInput', {
                field: t('tradingAccountTransactions.name'),
              })}
              className="h-9"
              leftIcon={<Search className="size-4" />}
              onLeftIconClick={e => {
                setPageNum(0);
                setParams(prev => ({
                  ...prev,
                  fuzzyCrmAccount: e,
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
                setParams={setParams}
                setCommonParams={setCommonParams}
                setServerId={setServerId}
                serverOptions={server?.rows || []}
                initialServerId={serverId}
                reset={reset}
                params={params}
                commonParams={commonParams}
              />
            </RrhDrawer>
            <ColumnVisibilityButton
              columnMeta={columnMeta}
              visibleColumns={visibleColumns}
              onToggle={toggleColumn}
              onBatchReorder={batchUpdateColumns}
              columns={columns}
            />
            <ExportButton<CrmUserDealListParams>
              // 修存量缺失 key：financial.* 命名空间在语言包不存在（本页独有笔误），
              // 改用与 PageInfo 同款的既有键，导出提示不再显示原始 key 文本
              title={t('tradingAccountTransactions.title')}
              exportFunction={exportCrmUserDeal}
              params={{
                params,
                ...commonParams,
                serverId,
              }}
              exportLoading={exportLoading}
            />
            <BatchDeleteDialog type="f" onSuccess={onSuccess} ids={ids} serverId={serverId} />
          </div>
        </div>
        <DataTable
          columns={tableColumns}
          ref={tableRef}
          data={data?.rows || []}
          pageCount={Math.ceil(+(data?.total || 0) / pageSize)}
          pageIndex={pageNum}
          pageSize={pageSize}
          onPageChange={setPageNum}
          onPageSizeChange={setPageSize}
          loading={dataLoading || serverLoading}
          onSelectionChange={onSelectionChange}
        />
      </TableContentWrapper>
      {depositDetail?.data && (
        <TradingAccountTransactionDetailDialog
          isLoading={depositDetailLoading}
          transactionDetail={depositDetail.data}
          open={detailDialogOpen}
          setOpen={setDetailDialogOpen}
        />
      )}
    </div>
  );
}
