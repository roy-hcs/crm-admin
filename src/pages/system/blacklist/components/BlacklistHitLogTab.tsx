import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Funnel, RefreshCcw, Search } from 'lucide-react';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import { RrhTag } from '@/components/common/RrhTag';
import { RrhInputWithIcon } from '@/components/RrhInputWithIcon';
import { CRMColumnDef, DataTable } from '@/components/table';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { useHasPerm } from '@/hooks/useHasPerm';
import {
  exportBlacklistHitLog,
  useBlacklistHitLogList,
  useBlacklistHitLogStats,
} from '@/api/hooks/system/blacklist';
import type { BlacklistHitLogItem } from '@/api/hooks/system/blacklist';
import {
  BLACKLIST_FILTER_ALL,
  EMPTY_BLACKLIST_HIT_LOG_FILTER,
  type BlacklistHitLogFilterValues,
} from '../blacklistUtils';
import { HitLogFilterDrawer } from './HitLogFilterDrawer';
import { HitLogStatsCards } from './HitLogStatsCards';

/**
 * 命中日志页签：统计卡片、筛选抽屉、列表、导出当前筛选结果。
 * 接口口径见 `src/api/hooks/system/blacklist/api.ts` 头注。
 */
export function BlacklistHitLogTab() {
  const { t } = useTranslation();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [applied, setApplied] = useState<BlacklistHitLogFilterValues>(
    EMPTY_BLACKLIST_HIT_LOG_FILTER,
  );
  const [resetKey, setResetKey] = useState(0);

  const canExport = useHasPerm('system:blacklist:hitLogExport');

  const filterParams = useMemo(
    () => ({
      keyword: applied.keyword || undefined,
      btype: applied.btype === BLACKLIST_FILTER_ALL ? undefined : applied.btype,
      sceneCode: applied.sceneCode === BLACKLIST_FILTER_ALL ? undefined : applied.sceneCode,
      hitSource: applied.hitSource === BLACKLIST_FILTER_ALL ? undefined : applied.hitSource,
    }),
    [applied],
  );

  const { data, isLoading, refetch } = useBlacklistHitLogList({
    pageNum: pageNum + 1,
    pageSize,
    ...filterParams,
  });
  const {
    data: statsRes,
    isPending: statsLoading,
    refetch: refetchStats,
  } = useBlacklistHitLogStats(filterParams);

  const total = Number(data?.total ?? 0);
  const stats = statsRes?.code === 0 ? statsRes.data : undefined;

  const handleFilterSubmit = (values: BlacklistHitLogFilterValues) => {
    setPageNum(0);
    setApplied({
      keyword: values.keyword.trim(),
      btype: values.btype,
      sceneCode: values.sceneCode,
      hitSource: values.hitSource,
    });
  };

  const reset = () => {
    setApplied(EMPTY_BLACKLIST_HIT_LOG_FILTER);
    setPageNum(0);
    setPageSize(10);
    setResetKey(value => value + 1);
  };

  const allColumns = useMemo<CRMColumnDef<BlacklistHitLogItem, unknown>[]>(
    () => [
      {
        id: 'hitTime',
        header: t('blacklistPage.hitLog.col.time'),
        accessorFn: row => row.hitTime ?? '',
        cell: ({ row }) => (
          <span className="whitespace-nowrap">{row.original.hitTime || '--'}</span>
        ),
        label: t('blacklistPage.hitLog.col.time'),
        size: 170,
      },
      {
        id: 'sceneCode',
        header: t('blacklistPage.hitLog.col.scene'),
        accessorFn: row => row.sceneCode ?? '',
        cell: ({ row }) => {
          const code = row.original.sceneCode;
          if (!code) return <span>--</span>;
          return (
            <RrhTag type="info">
              {t(`blacklistPage.hitLog.sceneName.${code}`, { defaultValue: code })}
            </RrhTag>
          );
        },
        label: t('blacklistPage.hitLog.col.scene'),
        size: 190,
      },
      {
        id: 'btype',
        header: t('blacklistPage.hitLog.col.type'),
        accessorFn: row => row.btype,
        cell: ({ row }) => {
          const btype = row.original.btype;
          return (
            <span>
              {btype != null ? t(`blacklistPage.type.${btype}`, { defaultValue: btype }) : '--'}
            </span>
          );
        },
        label: t('blacklistPage.hitLog.col.type'),
        size: 110,
      },
      {
        id: 'hitValue',
        header: t('blacklistPage.hitLog.col.value'),
        accessorFn: row => row.hitValue ?? '',
        cell: ({ row }) => {
          const item = row.original;
          if (item.btype === 8) {
            const meta = [item.network, item.currency || t('blacklistPage.currencyAll')]
              .filter(Boolean)
              .join(' · ');
            return (
              <div className="flex flex-col">
                <span className="break-all">{item.hitValue || '--'}</span>
                <span className="text-muted-foreground text-xs">{meta}</span>
              </div>
            );
          }
          if (item.btype === 2) {
            return <span className="break-all">{item.countryName || item.hitValue || '--'}</span>;
          }
          return <span className="break-all">{item.hitValue || '--'}</span>;
        },
        label: t('blacklistPage.hitLog.col.value'),
      },
      {
        id: 'hitSource',
        header: t('blacklistPage.hitLog.hitSource'),
        accessorFn: row => row.hitSource ?? '',
        cell: ({ row }) => {
          const source = row.original.hitSource;
          if (source === 1) {
            return <RrhTag type="success">{t('blacklistPage.hitLog.source.1')}</RrhTag>;
          }
          if (source === 2) {
            return <RrhTag type="warning">{t('blacklistPage.hitLog.source.2')}</RrhTag>;
          }
          return <span>--</span>;
        },
        label: t('blacklistPage.hitLog.hitSource'),
        size: 130,
      },
      {
        id: 'operIp',
        header: t('blacklistPage.hitLog.col.ip'),
        accessorFn: row => row.operIp ?? '',
        cell: ({ row }) => {
          const { operIp, operLocation } = row.original;
          if (!operIp && !operLocation) return <span>--</span>;
          return (
            <div className="flex flex-col">
              <span>{operIp || '--'}</span>
              {operLocation && (
                <span className="text-muted-foreground text-xs">{operLocation}</span>
              )}
            </div>
          );
        },
        label: t('blacklistPage.hitLog.col.ip'),
      },
      {
        id: 'browser',
        header: t('blacklistPage.hitLog.col.env'),
        accessorFn: row => row.browser ?? '',
        cell: ({ row }) => {
          const { browser, os } = row.original;
          if (!browser && !os) return <span>--</span>;
          return (
            <div className="flex flex-col">
              <span>{browser || '--'}</span>
              {os && <span className="text-muted-foreground text-xs">{os}</span>}
            </div>
          );
        },
        label: t('blacklistPage.hitLog.col.env'),
      },
      {
        id: 'userId',
        header: t('blacklistPage.hitLog.col.user'),
        accessorFn: row => row.userId ?? '',
        cell: ({ row }) => {
          const item = row.original;
          const userName = [item.lastName?.trim(), item.name?.trim()].filter(Boolean).join(' ');
          const showId = item.showId?.trim() ?? '';
          if (!userName && !showId) {
            return <span>{item.userId || '--'}</span>;
          }
          return (
            <div className="flex flex-col">
              <span>{userName || showId}</span>
              {userName && showId && (
                <span className="text-muted-foreground text-xs">{showId}</span>
              )}
            </div>
          );
        },
        label: t('blacklistPage.hitLog.col.user'),
      },
    ],
    [t],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('blacklist-hit-log-table', allColumns);

  const handleExport = () => {
    exportBlacklistHitLog(filterParams);
  };

  return (
    <TableContentWrapper>
      <div className="bg-muted/50 text-muted-foreground mb-3 rounded-md p-3 text-sm">
        {t('blacklistPage.hitLog.panelTip')}
      </div>

      <HitLogStatsCards stats={stats} loading={statsLoading} />

      <div className="mt-4 mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-base font-semibold">{t('blacklistPage.hitLog.tableTitle')}</div>
          <div className="text-muted-foreground text-xs">
            {t('blacklistPage.hitLog.count', { total })}
          </div>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="w-64">
          <RrhInputWithIcon
            key={resetKey}
            className="h-9"
            placeholder={t('blacklistPage.hitLog.keywordPlaceholder')}
            leftIcon={<Search className="size-4" />}
            onLeftIconClick={value => {
              setPageNum(0);
              setApplied(prev => ({ ...prev, keyword: value.trim() }));
            }}
            data-testid="blacklist-hitlog-keyword-input"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canExport && (
            <RrhButton
              type="button"
              variant="outline"
              data-testid="blacklist-hitlog-export-button"
              onClick={handleExport}
            >
              <Download className="size-4" />
              {t('blacklistPage.hitLog.btn.export')}
            </RrhButton>
          )}
          <RrhButton
            type="button"
            variant="ghost"
            className="size-8"
            onClick={() => {
              void refetch();
              void refetchStats();
            }}
          >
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
              <RrhButton
                type="button"
                variant="ghost"
                className="size-8"
                data-testid="blacklist-hitlog-filter-button"
              >
                <Funnel />
              </RrhButton>
            }
          >
            <HitLogFilterDrawer
              values={applied}
              onSubmit={handleFilterSubmit}
              onReset={reset}
              loading={isLoading}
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
        data={data?.rows ?? []}
        pageCount={Math.ceil(total / pageSize)}
        pageIndex={pageNum}
        pageSize={pageSize}
        onPageChange={setPageNum}
        onPageSizeChange={size => {
          setPageSize(size);
          setPageNum(0);
        }}
        loading={isLoading}
      />
    </TableContentWrapper>
  );
}
