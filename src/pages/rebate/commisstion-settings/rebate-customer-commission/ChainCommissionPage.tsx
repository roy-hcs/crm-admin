import {
  ChainCommissionItem,
  useChainList,
  useGetRebateTraderDealDetail,
} from '@/api/hooks/rebate';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { CRMColumnDef, DataTable } from '@/components/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { useHasPerm } from '@/hooks/useHasPerm';
import { Funnel, RefreshCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { CustomerCommissioForm } from './components/CustomerCommissioForm';
import { ChainEditDialog } from './components/ChainEditDialog';

/**
 * 灵活独立定佣列表页（paramFillType=3，CAP-32160/drift-10）。
 * 规格基线：旧后台 chainCommission.html（CAP-31887）——按返佣规则列出全部代理，
 * 展示链路配置状态，行操作「编辑」打开链路编辑弹窗。
 */
export function ChainCommissionPage() {
  const [searchParams] = useSearchParams();
  const { t } = useTranslation();
  // 行操作「编辑」受链式专属权限门控（CAP-32315：commissionChain.edit，旧版 editFlag 同口径）
  const canEditChain = useHasPerm('system:customer:commissionChain.edit');
  const rebateTraderId = searchParams.get('id');
  const [open, setOpen] = useState(false);
  const [currentItem, setCurrentItem] = useState<ChainCommissionItem>();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [commonParams, setCommonParams] = useState({
    name: '',
    email: '',
  });

  const { data: ruleDetail } = useGetRebateTraderDealDetail(rebateTraderId || '', {
    enabled: !!rebateTraderId,
  });

  const {
    data,
    isLoading: loading,
    refetch,
  } = useChainList(
    {
      pageSize,
      ...commonParams,
      rebateTraderId: rebateTraderId || '',
      pageNum: pageNum + 1,
      isAsc: 'asc',
      orderByColumn: '',
    },
    {
      enabled: !!rebateTraderId,
    },
  );

  const reset = () => {
    setCommonParams({
      name: '',
      email: '',
    });
    setPageNum(0);
  };

  const allColumns = useMemo<CRMColumnDef<ChainCommissionItem, unknown>[]>(
    () => [
      {
        id: 'No.',
        header: t('table.index'),
        cell: ({ row }) => <div>{row.index + 1}</div>,
      },
      {
        id: 'aliasName',
        header: t('table.userName'),
        cell: ({ row }) => {
          return (
            <div>
              <div className="max-w-40 truncate">
                {row.original.fullName || row.original.lastName || row.original.name || '-'}
              </div>
              <div>{row.original.showId || '-'}</div>
            </div>
          );
        },
      },
      {
        id: 'email',
        header: t('table.email'),
        cell: ({ row }) => row?.original.email || '-',
      },
      {
        id: 'totalRebate',
        header: t('commissionRebateSettings.totalRebate'),
        cell: ({ row }) => row?.original.totalRebate ?? '-',
      },
      {
        id: 'chainConfig',
        header: t('commissionRebateSettings.chain.config'),
        cell: ({ row }) =>
          row?.original.chainJson ? (
            <Badge className="bg-primary text-primary-foreground">
              {t('commissionRebateSettings.chain.configYes')}
            </Badge>
          ) : (
            <Badge variant="secondary">{t('commissionRebateSettings.chain.configNo')}</Badge>
          ),
      },
      {
        id: 'rebateLevel',
        header: t('table.rebateLevel'),
        cell: ({ row }) => row?.original.rebateLevel ?? '-',
      },
      {
        id: 'operation',
        header: () => {
          return <div className="flex justify-center">{t('common.Operation')}</div>;
        },
        label: t('common.Operation'),
        cell: ({ row }) =>
          canEditChain ? (
            <RrhButton
              variant="ghost"
              onClick={() => {
                setCurrentItem(row.original);
                setOpen(true);
              }}
            >
              {t('common.Edit')}
            </RrhButton>
          ) : null,
        fixed: 'right',
        size: 50,
      },
    ],
    [t, canEditChain],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('rebate-chain-commission-table', allColumns);

  return (
    <div>
      <TableContentWrapper>
        {/* 工具栏文本：返佣规则名（旧版 toolbar 同款） */}
        <div className="text-foreground mb-3 text-sm font-medium">
          {t('commissionRebateSettings.chain.ruleLabel')}
          {ruleDetail?.data?.crmRebateTrader?.ruleName || '-'}
        </div>
        <div className="mb-3 flex justify-between">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              className="size-8 cursor-pointer"
              onClick={() => {
                reset();
                refetch();
              }}
            >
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
              <CustomerCommissioForm
                commonParams={commonParams}
                reset={reset}
                setCommonParams={setCommonParams}
              />
            </RrhDrawer>
            <ColumnVisibilityButton
              columnMeta={columnMeta}
              visibleColumns={visibleColumns}
              onToggle={toggleColumn}
              onBatchReorder={batchUpdateColumns}
              columns={columns}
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
          loading={loading}
        />
      </TableContentWrapper>
      <ChainEditDialog
        open={open}
        onOpenChange={setOpen}
        traderId={rebateTraderId || ''}
        userId={currentItem?.userId || ''}
        onSuccess={() => refetch()}
      />
    </div>
  );
}
