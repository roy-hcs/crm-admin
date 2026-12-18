import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ellipsis, Funnel, Plus, RefreshCcw, Search, Upload } from 'lucide-react';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDeleteAlert } from '@/components/common/RrhDeleteAlert';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import { RrhDropdown } from '@/components/common/RrhDropdown';
import { TextEllipsis } from '@/components/common/TextEllipsis';
import { RrhInputWithIcon } from '@/components/RrhInputWithIcon';
import { CRMColumnDef, DataTable } from '@/components/table';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { useHasPerm } from '@/hooks/useHasPerm';
import { useBlacklistList, useRemoveBlacklist } from '@/api/hooks/system/blacklist';
import type { BlacklistItem } from '@/api/hooks/system/blacklist';
import { BlacklistFormDialog } from './BlacklistFormDialog';
import { BlacklistFilterDrawer } from './BlacklistFilterDrawer';
import { BlacklistImportDialog } from './BlacklistImportDialog';
import { UniversalBlacklistSwitch } from './UniversalBlacklistSwitch';
import {
  BLACKLIST_FILTER_ALL,
  EMPTY_BLACKLIST_FILTER,
  type BlacklistFilterValues,
} from '../blacklistUtils';

/**
 * 黑名单列表页签：关键词/类型/来源筛选、新增（手动/Excel 批量导入）、编辑、删除、
 * 启用通用黑名单开关。接口口径见 `src/api/hooks/system/blacklist/api.ts` 头注。
 */
export function BlacklistListTab() {
  const { t } = useTranslation();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [applied, setApplied] = useState<BlacklistFilterValues>(EMPTY_BLACKLIST_FILTER);
  const [resetKey, setResetKey] = useState(0);

  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [currentItem, setCurrentItem] = useState<BlacklistItem | null>(null);

  const canAdd = useHasPerm('system:blacklist:add');
  const canImport = useHasPerm('system:blacklist:import');
  const canEdit = useHasPerm('system:blacklist:edit');
  const canRemove = useHasPerm('system:blacklist:remove');

  const { data, isLoading, refetch } = useBlacklistList({
    pageNum: pageNum + 1,
    pageSize,
    keyword: applied.keyword,
    btype: applied.btype === BLACKLIST_FILTER_ALL ? '' : applied.btype,
    source: applied.source === BLACKLIST_FILTER_ALL ? '' : applied.source,
  });
  const { mutateAsync: removeBlacklist } = useRemoveBlacklist();

  const handleFilterSubmit = (values: BlacklistFilterValues) => {
    setPageNum(0);
    setApplied({
      keyword: values.keyword.trim(),
      btype: values.btype,
      source: values.source,
    });
  };

  const reset = () => {
    setApplied(EMPTY_BLACKLIST_FILTER);
    setPageNum(0);
    setPageSize(10);
    setResetKey(value => value + 1);
  };

  const allColumns = useMemo<CRMColumnDef<BlacklistItem, unknown>[]>(
    () => [
      {
        id: 'btype',
        header: t('blacklistPage.col.type'),
        accessorFn: row => row.btype,
        cell: ({ row }) => (
          <span>
            {t(`blacklistPage.type.${row.original.btype}`, { defaultValue: row.original.btype })}
          </span>
        ),
        label: t('blacklistPage.col.type'),
        size: 110,
      },
      {
        id: 'bvalue',
        header: t('blacklistPage.col.value'),
        accessorFn: row => row.bvalue,
        cell: ({ row }) => {
          const item = row.original;
          if (item.btype === 2 && item.bvalueName) {
            return <span className="break-all">{item.bvalueName}</span>;
          }
          if (item.btype === 5) {
            // 证件号类型：第一行证件号，第二行「国家 · 证件类型」
            const idTypeLabel =
              item.idType != null && [0, 1, 2, 3].includes(Number(item.idType))
                ? t(`blacklistPage.idType.${item.idType}`)
                : '';
            const meta = [item.countryName, idTypeLabel].filter(Boolean).join(' · ');
            if (meta) {
              return (
                <div className="flex flex-col">
                  <span className="break-all">{item.bvalue || '--'}</span>
                  <span className="text-muted-foreground text-xs">{meta}</span>
                </div>
              );
            }
          }
          if (item.btype === 8) {
            const meta = [item.network, item.currency || t('blacklistPage.currencyAll')]
              .filter(Boolean)
              .join(' · ');
            return (
              <div className="flex flex-col">
                <span className="break-all">{item.bvalue || '--'}</span>
                <span className="text-muted-foreground text-xs">{meta}</span>
              </div>
            );
          }
          return <TextEllipsis value={item.bvalue} maxWidthClassName="max-w-[220px]" />;
        },
        label: t('blacklistPage.col.value'),
      },
      {
        id: 'matchMethod',
        header: t('blacklistPage.col.match'),
        accessorFn: row => row.matchMethod,
        cell: ({ row }) => (
          <span>
            {t(`blacklistPage.match.${row.original.matchMethod}`, {
              defaultValue: row.original.matchMethod,
            })}
          </span>
        ),
        label: t('blacklistPage.col.match'),
        size: 150,
      },
      {
        id: 'standardValue',
        header: t('blacklistPage.col.standard'),
        accessorFn: row => row.standardValue ?? '',
        cell: ({ row }) => {
          const item = row.original;
          if (item.btype === 2 && item.bvalueName) {
            return <span className="break-all">{item.bvalueName}</span>;
          }
          return (
            <TextEllipsis
              value={item.standardValue}
              fallback="--"
              maxWidthClassName="max-w-[220px]"
            />
          );
        },
        label: t('blacklistPage.col.standard'),
      },
      {
        id: 'source',
        header: t('blacklistPage.col.source'),
        accessorFn: row => row.source ?? '',
        cell: ({ row }) => {
          const source = row.original.source;
          return (
            <span>
              {source != null
                ? t(`blacklistPage.source.${source}`, { defaultValue: source })
                : '--'}
            </span>
          );
        },
        label: t('blacklistPage.col.source'),
        size: 90,
      },
      {
        id: 'reason',
        header: t('blacklistPage.col.reason'),
        accessorFn: row => row.reason ?? '',
        cell: ({ row }) => (
          <TextEllipsis
            value={row.original.reason}
            fallback="--"
            maxWidthClassName="max-w-[200px]"
          />
        ),
        label: t('blacklistPage.col.reason'),
      },
      {
        id: 'operation',
        header: () => <div className="flex justify-center">{t('blacklistPage.col.operate')}</div>,
        cell: ({ row }) => {
          const item = row.original;
          const actions = [
            ...(canEdit ? [{ label: t('blacklistPage.btn.edit'), value: 'edit' }] : []),
            ...(canRemove ? [{ label: t('blacklistPage.btn.remove'), value: 'remove' }] : []),
          ];
          if (!actions.length) {
            return <div className="text-center">--</div>;
          }
          return (
            <div className="flex justify-center">
              <RrhDropdown
                Trigger={<Ellipsis className="size-4" />}
                dropdownList={actions}
                callToAction={action => {
                  setCurrentItem(item);
                  if (action === 'edit') {
                    setEditOpen(true);
                  } else if (action === 'remove') {
                    setDeleteOpen(true);
                  }
                }}
              />
            </div>
          );
        },
        fixed: 'right',
        size: 70,
        label: t('blacklistPage.col.operate'),
      },
    ],
    [t, canEdit, canRemove],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('blacklist-list-table', allColumns);

  return (
    <TableContentWrapper>
      <div className="bg-muted/50 text-muted-foreground mb-3 rounded-md p-3 text-sm">
        {t('blacklistPage.panelTip')}
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="w-64">
          <RrhInputWithIcon
            key={resetKey}
            className="h-9"
            placeholder={t('blacklistPage.search.keywordPlaceholder')}
            leftIcon={<Search className="size-4" />}
            onLeftIconClick={value => {
              setPageNum(0);
              setApplied(prev => ({ ...prev, keyword: value.trim() }));
            }}
            data-testid="blacklist-keyword-input"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canAdd && (
            <RrhButton
              type="button"
              data-testid="blacklist-add-button"
              onClick={() => setAddOpen(true)}
            >
              <Plus className="size-4" />
              {t('blacklistPage.btn.add')}
            </RrhButton>
          )}
          {canImport && (
            <RrhButton
              type="button"
              variant="outline"
              data-testid="blacklist-import-button"
              onClick={() => setImportOpen(true)}
            >
              <Upload className="size-4" />
              {t('blacklistPage.btn.import')}
            </RrhButton>
          )}
          <UniversalBlacklistSwitch />
          <RrhButton
            type="button"
            variant="ghost"
            className="size-8"
            onClick={() => void refetch()}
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
                data-testid="blacklist-filter-button"
              >
                <Funnel />
              </RrhButton>
            }
          >
            <BlacklistFilterDrawer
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
        pageCount={Math.ceil(Number(data?.total ?? 0) / pageSize)}
        pageIndex={pageNum}
        pageSize={pageSize}
        onPageChange={setPageNum}
        onPageSizeChange={size => {
          setPageSize(size);
          setPageNum(0);
        }}
        loading={isLoading}
      />

      <BlacklistFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        mode="add"
        onSuccess={() => void refetch()}
        onOpenImport={() => {
          setAddOpen(false);
          setImportOpen(true);
        }}
      />
      <BlacklistFormDialog
        open={editOpen}
        onOpenChange={open => {
          setEditOpen(open);
          if (!open) setCurrentItem(null);
        }}
        mode="edit"
        item={currentItem ?? undefined}
        onSuccess={() => void refetch()}
      />
      <BlacklistImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onSuccess={() => void refetch()}
      />
      <RrhDeleteAlert<{ ids: string }>
        open={deleteOpen}
        setOpen={setDeleteOpen}
        onSuccess={() => void refetch()}
        confirmFunction={removeBlacklist}
        params={{ ids: String(currentItem?.id ?? '') }}
        tipsText={t('blacklistPage.delete.confirm')}
      />
    </TableContentWrapper>
  );
}
