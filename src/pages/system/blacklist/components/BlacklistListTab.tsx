import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ellipsis, Plus, RefreshCcw, Search, Upload } from 'lucide-react';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDeleteAlert } from '@/components/common/RrhDeleteAlert';
import { RrhDropdown } from '@/components/common/RrhDropdown';
import { RrhSelect } from '@/components/common/RrhSelect';
import { TextEllipsis } from '@/components/common/TextEllipsis';
import { RrhInputWithIcon } from '@/components/RrhInputWithIcon';
import { CRMColumnDef, DataTable } from '@/components/table';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { useHasPerm } from '@/hooks/useHasPerm';
import { useBlacklistList, useRemoveBlacklist } from '@/api/hooks/system/blacklist';
import type { BlacklistItem } from '@/api/hooks/system/blacklist';
import { BlacklistFormDialog } from './BlacklistFormDialog';
import { BlacklistImportDialog } from './BlacklistImportDialog';
import { UniversalBlacklistSwitch } from './UniversalBlacklistSwitch';

const ALL_OPTION = 'all';

type FilterValues = {
  keyword: string;
  btype: string;
  source: string;
};

const EMPTY_FILTER: FilterValues = {
  keyword: '',
  btype: ALL_OPTION,
  source: ALL_OPTION,
};

/**
 * 黑名单列表页签：关键词/类型/来源筛选、新增（手动/Excel 批量导入）、编辑、删除、
 * 启用通用黑名单开关。接口口径见 `src/api/hooks/system/blacklist/api.ts` 头注。
 */
export function BlacklistListTab() {
  const { t } = useTranslation();
  const keywordInputRef = useRef<HTMLInputElement>(null);
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [draft, setDraft] = useState<Pick<FilterValues, 'btype' | 'source'>>({
    btype: ALL_OPTION,
    source: ALL_OPTION,
  });
  const [applied, setApplied] = useState<FilterValues>(EMPTY_FILTER);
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
    btype: applied.btype === ALL_OPTION ? '' : applied.btype,
    source: applied.source === ALL_OPTION ? '' : applied.source,
  });
  const { mutateAsync: removeBlacklist } = useRemoveBlacklist();

  const typeOptions = useMemo(
    () => [
      { value: ALL_OPTION, label: t('blacklistPage.search.typeAll') },
      ...[1, 2, 3, 4, 5, 6, 7, 8].map(code => ({
        value: String(code),
        label: t(`blacklistPage.type.${code}`),
      })),
    ],
    [t],
  );

  const sourceOptions = useMemo(
    () => [
      { value: ALL_OPTION, label: t('blacklistPage.search.sourceAll') },
      { value: '1', label: t('blacklistPage.source.1') },
      { value: '2', label: t('blacklistPage.source.2') },
    ],
    [t],
  );

  const search = () => {
    setPageNum(0);
    setApplied({
      keyword: keywordInputRef.current?.value.trim() ?? '',
      btype: draft.btype,
      source: draft.source,
    });
  };

  const reset = () => {
    setDraft({ btype: ALL_OPTION, source: ALL_OPTION });
    setApplied(EMPTY_FILTER);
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

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="w-64">
          <RrhInputWithIcon
            key={resetKey}
            ref={keywordInputRef}
            className="h-9"
            placeholder={t('blacklistPage.search.keywordPlaceholder')}
            leftIcon={<Search className="size-4" />}
            onLeftIconClick={() => search()}
            data-testid="blacklist-keyword-input"
          />
        </div>
        <RrhSelect
          className="w-40"
          options={typeOptions}
          value={draft.btype}
          showRowValue={false}
          onValueChange={value => setDraft(prev => ({ ...prev, btype: value }))}
        />
        <RrhSelect
          className="w-36"
          options={sourceOptions}
          value={draft.source}
          showRowValue={false}
          onValueChange={value => setDraft(prev => ({ ...prev, source: value }))}
        />
        <RrhButton type="button" data-testid="blacklist-search-button" onClick={search}>
          <Search className="size-4" />
          {t('blacklistPage.btn.search')}
        </RrhButton>
        <RrhButton type="button" variant="outline" onClick={reset}>
          <RefreshCcw className="size-4" />
          {t('blacklistPage.btn.reset')}
        </RrhButton>
        <div className="ml-auto flex flex-wrap items-center gap-2">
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
