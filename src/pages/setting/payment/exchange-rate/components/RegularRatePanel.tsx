import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, RefreshCcw } from 'lucide-react';
import { CRMColumnDef, DataTable } from '@/components/table';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { RrhButton } from '@/components/common/RrhButton';
import { useHasPerm } from '@/hooks/useHasPerm';
import { useExchangeRateList } from '@/api/hooks/setting/payment';
import type { ExchangeRateItem } from '@/api/hooks/setting/types';
import { ExchangeRateDialog } from './ExchangeRateDialog';

/** 汇率固定 5 位小数（旧页 `row.inRate.toFixed(5)`） */
function formatRate(value?: number | null): string {
  if (value === null || value === undefined) return '-';
  const num = Number(value);
  return Number.isNaN(num) ? '-' : num.toFixed(5);
}

/**
 * 货币对展示。
 * `ExchangeRate` 实体**没有** `@JsonProperty`，Jackson 旧式命名会把 `getSCurrency()`
 * 序列化成 `scurrency`（旧模板 `exchangeRate.html` 也正是读小写），所以两种命名都收。
 */
function currencyPairLabel(row: ExchangeRateItem): string {
  const s = row.sCurrency ?? row.scurrency ?? '';
  const t = row.tCurrency ?? row.tcurrency ?? '';
  return s || t ? `${s || '-'}/${t || '-'}` : '-';
}

/**
 * 常规汇率面板（原「汇率设置」页主体，fe-a-06 批次二抽出为 Tab 的一个页签）。
 *
 * 已对齐当前后端仓库 `templates/system/exchangeRate/exchangeRate.html`：
 *   - **没有新增、没有删除**：后端连 `add.html` 都删了，列表页只留「编辑」一个入口
 *     （controller 里的 `/add`、`/remove` 端点还在，但页面上没有入口，前端不擅自保留按钮）；
 *   - 没有搜索（`showSearch: false`）、有刷新；
 *   - 列只有：序号 / 货币 / 更新方式 / 买入汇率 / 卖出汇率 / 更新时间 / 操作；
 *     `marketPrice`、`buyRateFloat`、`sellRateRise` 是**编辑表单字段**，不在列表展示。
 */
export const RegularRatePanel = () => {
  const { t } = useTranslation();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const {
    data: exchangeRateList,
    isLoading: exchangeRateListLoading,
    refetch,
  } = useExchangeRateList({
    pageSize,
    pageNum: pageNum + 1,
    orderByColumn: '',
    isAsc: 'asc',
  });

  const canEdit = useHasPerm('system:exchangeRate:edit');

  const [item, setItem] = useState<ExchangeRateItem | undefined>(undefined);
  const [open, setOpen] = useState(false);

  const allColumns = useMemo<CRMColumnDef<ExchangeRateItem, unknown>[]>(
    () => [
      {
        id: 'No',
        header: t('table.index'),
        // 旧页 formatter 是 `index + 1`（按当前页重新计数），保持一致
        cell: ({ row }) => row.index + 1,
      },
      {
        id: 'currencyPair',
        header: t('exchangeRateSettingPage.currencyPair'),
        cell: ({ row }) => currencyPairLabel(row.original),
      },
      {
        id: 'updateType',
        header: t('exchangeRateSettingPage.updateType'),
        cell: ({ row }) =>
          Number(row.original.updateType) === 2
            ? t('exchangeRateSettingPage.updateTypeAuto')
            : Number(row.original.updateType) === 1
              ? t('exchangeRateSettingPage.updateTypeManual')
              : '-',
      },
      {
        id: 'inRate',
        header: t('exchangeRateSettingPage.inRate'),
        cell: ({ row }) => formatRate(row.original.inRate),
      },
      {
        id: 'outRate',
        header: t('exchangeRateSettingPage.outRate'),
        cell: ({ row }) => formatRate(row.original.outRate),
      },
      {
        id: 'updateTime',
        header: t('table.updateTime'),
        cell: ({ row }) => row.original.updateTime || '-',
      },
      {
        id: 'operate',
        header: () => t('common.Operation'),
        cell: ({ row }) =>
          canEdit ? (
            <RrhButton
              variant="ghost"
              size="sm"
              className="cursor-pointer"
              data-testid={`exchange-rate-edit-${row.original.id}`}
              onClick={() => {
                setItem(row.original);
                setOpen(true);
              }}
            >
              <Pencil className="size-3.5" />
              {t('common.Edit')}
            </RrhButton>
          ) : null,
        fixed: 'right',
      },
    ],
    [t, canEdit],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('setting-payment-exchange-rate-table', allColumns);

  /** 刷新：回第一页并重取（原实现只重置页码，已经在第一页时点刷新没有任何反应） */
  const refresh = () => {
    setPageNum(0);
    setPageSize(10);
    refetch();
  };

  return (
    <TableContentWrapper>
      <div className="mb-3 flex items-center justify-end gap-2">
        <RrhButton variant="ghost" className="size-8 cursor-pointer" onClick={refresh}>
          <RefreshCcw className="size-3.5" />
        </RrhButton>
        <ColumnVisibilityButton
          columnMeta={columnMeta}
          visibleColumns={visibleColumns}
          onToggle={toggleColumn}
          onBatchReorder={batchUpdateColumns}
          columns={columns}
        />
      </div>
      <DataTable
        columns={tableColumns}
        data={exchangeRateList?.rows || []}
        pageCount={Math.ceil(+(exchangeRateList?.total || 0) / pageSize)}
        pageIndex={pageNum}
        pageSize={pageSize}
        onPageChange={setPageNum}
        onPageSizeChange={setPageSize}
        loading={exchangeRateListLoading}
      />

      <ExchangeRateDialog open={open} setOpen={setOpen} item={item} onSuccess={refetch} />
    </TableContentWrapper>
  );
};
