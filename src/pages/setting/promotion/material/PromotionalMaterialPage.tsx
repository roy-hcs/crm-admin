import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ellipsis,
  Funnel,
  Image as ImageIcon,
  RefreshCcw,
} from 'lucide-react';
import { PageInfo } from '@/components/common/PageInfo';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDeleteAlert } from '@/components/common/RrhDeleteAlert';
import { RrhTag } from '@/components/common/RrhTag';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import { RrhDropdown } from '@/components/common/RrhDropdown';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CRMColumnDef, DataTable, type DataTableRef } from '@/components/table';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { useHasPerm } from '@/hooks/useHasPerm';
import {
  useBatchUpdateMaterialStatus,
  usePromotionalMaterialList,
  useRemovePromotionalMaterial,
  useToggleMaterialStatus,
} from '@/api/hooks/setting/promotionalMaterial';
import type { MaterialItem } from '@/api/hooks/setting/promotionalMaterial';
import { MaterialDialog } from './components/MaterialDialog';
import { MaterialCardGrid } from './components/MaterialCardGrid';
import { MaterialFilterDrawer } from './components/MaterialFilterDrawer';
import { EMPTY_MATERIAL_FILTER, type MaterialFilterValues } from './materialUtils';
import { cn } from '@/lib/utils';

type ViewType = 'list' | 'card';

type RowAction = {
  key: string;
  label: string;
  testId: string;
  onClick: () => void;
};

const statusTagType = (value?: number | null) => {
  if (value === 1) return 'success' as const;
  if (value === 2) return 'error' as const;
  return 'default' as const;
};

/** 素材标签串 → 标签数组 */
function splitTags(item: MaterialItem): string[] {
  if (item.tagList && item.tagList.length > 0) return item.tagList.filter(Boolean);
  if (!item.tag) return [];
  return item.tag
    .split(',')
    .map(tag => tag.trim())
    .filter(Boolean);
}

/**
 * 推广素材管理（fe-a-11）。
 * 旧 RuoYi 页 `templates/system/crmPromotionalMaterials/{promotional_materials,add}.html` 的 SPA 复刻：
 * 名称/分类/状态/尺寸筛选（抽屉）、列表/卡片视图切换、上传素材、批量上架/下架、编辑/上下架/删除。
 * 接口口径见 `src/api/hooks/setting/promotionalMaterial/api.ts` 头注。
 */
export const PromotionalMaterialPage = () => {
  const { t } = useTranslation();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [viewType, setViewType] = useState<ViewType>('list');
  const [query, setQuery] = useState<MaterialFilterValues>(EMPTY_MATERIAL_FILTER);
  const [orderByColumn, setOrderByColumn] = useState('');
  const [isAsc, setIsAsc] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const tableRef = useRef<DataTableRef>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<'add' | 'edit'>('add');
  const [current, setCurrent] = useState<MaterialItem | undefined>(undefined);
  const [deleteAlertOpen, setDeleteAlertOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MaterialItem | undefined>(undefined);

  const canAdd = useHasPerm('system:promotionalMaterial:add');
  const canEdit = useHasPerm('system:promotionalMaterial:edit');
  const canRemove = useHasPerm('system:promotionalMaterial:remove');
  const canShelved = useHasPerm('system:promotionalMaterial:shelved');
  const canDown = useHasPerm('system:promotionalMaterial:down');
  // 后端 toggleStatus / batchUpdateStatus 注解为 system:promotionalMaterial:edit，
  // 旧页按钮按 shelved/down 显隐；两者同时满足才展示，避免出现可点但后端拒绝的按钮。
  const canShelveAction = canEdit && canShelved;
  const canDelistAction = canEdit && canDown;

  const { data, isLoading, refetch } = usePromotionalMaterialList({
    pageNum: pageNum + 1,
    pageSize,
    orderByColumn,
    isAsc,
    name: query.name,
    category: query.category,
    status: query.status,
    type: query.type,
  });
  const { mutateAsync: toggleStatus } = useToggleMaterialStatus();
  const { mutateAsync: batchUpdateStatus } = useBatchUpdateMaterialStatus();
  const { mutateAsync: removeMaterial } = useRemovePromotionalMaterial();

  const clearSelection = useCallback(() => {
    tableRef.current?.selectionClear();
    setSelectedIds([]);
  }, []);

  const search = useCallback(
    (values: MaterialFilterValues) => {
      setPageNum(0);
      setQuery(values);
      clearSelection();
    },
    [clearSelection],
  );

  const reset = useCallback(() => {
    setQuery(EMPTY_MATERIAL_FILTER);
    setPageNum(0);
    setPageSize(10);
    setOrderByColumn('');
    setIsAsc('');
    clearSelection();
  }, [clearSelection]);

  const toggleSort = useCallback(
    (column: 'downloadCount' | 'updateTime') => {
      if (orderByColumn !== column) {
        setOrderByColumn(column);
        setIsAsc('desc');
      } else if (isAsc === 'desc') {
        setIsAsc('asc');
      } else {
        setOrderByColumn('');
        setIsAsc('');
      }
      setPageNum(0);
    },
    [orderByColumn, isAsc],
  );

  const openAdd = useCallback(() => {
    setCurrent(undefined);
    setDialogMode('add');
    setDialogOpen(true);
  }, []);

  const openEdit = useCallback((item: MaterialItem) => {
    setCurrent(item);
    setDialogMode('edit');
    setDialogOpen(true);
  }, []);

  const onToggleStatus = useCallback(
    async (item: MaterialItem) => {
      const targetStatus: 1 | 2 = item.status === 1 ? 2 : 1;
      try {
        const res = await toggleStatus({ id: item.id, status: targetStatus });
        if (res.code === 0) {
          toast.success(t('common.success'));
          await refetch();
        } else {
          toast.error(res.msg || t('common.AnErrorOccurred'));
        }
      } catch {
        toast.error(t('common.AnErrorOccurred'));
      }
    },
    [refetch, t, toggleStatus],
  );

  const onBatchStatus = useCallback(
    async (targetStatus: 1 | 2) => {
      if (selectedIds.length === 0) {
        toast.warning(t('promotionalMaterialPage.selectAtLeastOne'));
        return;
      }
      try {
        const res = await batchUpdateStatus({
          ids: selectedIds.join(','),
          status: targetStatus,
        });
        if (res.code === 0) {
          toast.success(t('common.success'));
          clearSelection();
          await refetch();
        } else {
          toast.error(res.msg || t('common.AnErrorOccurred'));
        }
      } catch {
        toast.error(t('common.AnErrorOccurred'));
      }
    },
    [batchUpdateStatus, clearSelection, refetch, selectedIds, t],
  );

  const renderSortHeader = useCallback(
    (column: 'downloadCount' | 'updateTime', label: string) => {
      const active = orderByColumn === column;
      const Icon = !active ? ArrowUpDown : isAsc === 'asc' ? ArrowUp : ArrowDown;
      return (
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1"
          onClick={() => toggleSort(column)}
        >
          <span>{label}</span>
          <Icon className="size-3.5" />
        </button>
      );
    },
    [orderByColumn, isAsc, toggleSort],
  );

  const buildRowActions = useCallback(
    (item: MaterialItem): RowAction[] => {
      const actions: RowAction[] = [];
      if (canEdit) {
        actions.push({
          key: 'edit',
          label: t('common.Edit'),
          testId: 'promotional-material-edit-button',
          onClick: () => openEdit(item),
        });
      }
      if (item.status === 1) {
        if (canDelistAction) {
          actions.push({
            key: 'delist',
            label: t('promotionalMaterialPage.actionDelist'),
            testId: 'promotional-material-toggle-button',
            onClick: () => void onToggleStatus(item),
          });
        }
      } else if (canShelveAction) {
        actions.push({
          key: 'shelve',
          label: t('promotionalMaterialPage.actionList'),
          testId: 'promotional-material-toggle-button',
          onClick: () => void onToggleStatus(item),
        });
      }
      if (canRemove) {
        actions.push({
          key: 'delete',
          label: t('common.delete'),
          testId: 'promotional-material-delete-button',
          onClick: () => {
            setDeleteTarget(item);
            setDeleteAlertOpen(true);
          },
        });
      }
      return actions;
    },
    [canDelistAction, canEdit, canRemove, canShelveAction, onToggleStatus, openEdit, t],
  );

  // 表格操作栏：多个操作收敛为下拉菜单（与其他列表一致），仅一个操作时直接展示按钮
  const renderTableActions = useCallback(
    (item: MaterialItem) => {
      const actions = buildRowActions(item);
      if (actions.length === 0) return '-';
      if (actions.length === 1) {
        const [action] = actions;
        return (
          <Button
            type="button"
            variant="link"
            size="sm"
            data-testid={action.testId}
            onClick={action.onClick}
          >
            {action.label}
          </Button>
        );
      }
      return (
        <div className="flex justify-center">
          <RrhDropdown
            Trigger={
              <span data-testid="promotional-material-action-trigger">
                <Ellipsis className="size-4" />
              </span>
            }
            dropdownList={actions.map(action => ({
              label: action.label,
              value: action.key,
            }))}
            callToAction={value => {
              actions.find(action => action.key === value)?.onClick();
            }}
          />
        </div>
      );
    },
    [buildRowActions],
  );

  // 卡片视图操作区保持平铺按钮（对齐旧页卡片操作区）
  const renderCardActions = useCallback(
    (item: MaterialItem) => {
      const actions = buildRowActions(item);
      return (
        <div className="flex flex-wrap items-center gap-1">
          {actions.map(action => (
            <Button
              key={action.key}
              type="button"
              variant="link"
              size="sm"
              data-testid={action.testId}
              onClick={action.onClick}
            >
              {action.label}
            </Button>
          ))}
        </div>
      );
    },
    [buildRowActions],
  );

  const allColumns = useMemo<CRMColumnDef<MaterialItem, unknown>[]>(
    () => [
      {
        id: 'select',
        header: ({ table }) => (
          <Checkbox
            className="data-[state=checked]:border-slate-700"
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() && 'indeterminate')
            }
            onCheckedChange={(value: boolean) => table.toggleAllPageRowsSelected(!!value)}
            aria-label={t('common.selectAll')}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            className="data-[state=checked]:border-slate-700"
            checked={row.getIsSelected()}
            onCheckedChange={(value: boolean) => row.toggleSelected(!!value)}
            aria-label={t('common.select')}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
      {
        id: 'name',
        header: t('promotionalMaterialPage.material'),
        cell: ({ row }) => {
          const item = row.original;
          const thumbnail = item.imgList?.[0] ?? '';
          const tags = splitTags(item);
          return (
            <div className="flex items-center gap-3 py-1">
              <div className="bg-muted flex size-13 shrink-0 items-center justify-center overflow-hidden rounded-md">
                {thumbnail ? (
                  <img src={thumbnail} alt={item.name} className="size-full object-cover" />
                ) : (
                  <ImageIcon className="text-muted-foreground size-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium" title={item.name}>
                  {item.name || '-'}
                </div>
                {item.describe && (
                  <div className="text-muted-foreground truncate text-xs" title={item.describe}>
                    {item.describe.length > 30 ? `${item.describe.slice(0, 30)}...` : item.describe}
                  </div>
                )}
                {tags.length > 0 && (
                  <div className="mt-0.5 flex flex-wrap gap-1">
                    {tags.map(tag => (
                      <span
                        key={tag}
                        className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        },
      },
      {
        id: 'category',
        header: t('promotionalMaterialPage.category'),
        cell: ({ row }) =>
          row.original.category == null
            ? '-'
            : t(`promotionalMaterialPage.category${row.original.category}`),
      },
      {
        id: 'sizeList',
        header: t('promotionalMaterialPage.sizeVersion'),
        cell: ({ row }) => {
          const sizes = row.original.sizeList ?? [];
          if (sizes.length === 0) return '-';
          return (
            <div className="flex flex-wrap gap-1">
              {sizes.map((size, index) => (
                <span
                  key={`${size}-${index}`}
                  className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-xs text-sky-600"
                >
                  {size}
                </span>
              ))}
            </div>
          );
        },
      },
      {
        id: 'sort',
        header: t('promotionalMaterialPage.sort'),
        cell: ({ row }) => row.original.sort ?? '-',
      },
      {
        id: 'status',
        header: t('promotionalMaterialPage.status'),
        cell: ({ row }) => {
          const value = row.original.status;
          return (
            <RrhTag type={statusTagType(value)}>
              {value == null ? '-' : t(`promotionalMaterialPage.status${value}`)}
            </RrhTag>
          );
        },
      },
      {
        id: 'downloadCount',
        header: () => renderSortHeader('downloadCount', t('promotionalMaterialPage.downloadCount')),
        cell: ({ row }) => row.original.downloadCount ?? 0,
      },
      {
        id: 'updateTime',
        header: () => renderSortHeader('updateTime', t('promotionalMaterialPage.updateTime')),
        cell: ({ row }) => row.original.updateTime || '-',
      },
      {
        id: 'operate',
        header: () => <div className="text-center">{t('common.Operation')}</div>,
        cell: ({ row }) => renderTableActions(row.original),
        fixed: 'right',
      },
    ],
    [renderSortHeader, renderTableActions, t],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('setting-promotion-material-table', allColumns);

  const items = data?.rows ?? [];

  return (
    <div data-testid="promotional-material-screen">
      <PageInfo title={t('promotionalMaterialPage.title')} />

      <TableContentWrapper>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {canAdd && (
              <RrhButton
                type="button"
                data-testid="promotional-material-add-button"
                onClick={openAdd}
              >
                {t('promotionalMaterialPage.upload')}
              </RrhButton>
            )}
            {viewType === 'list' && canShelveAction && (
              <RrhButton
                type="button"
                variant="outline"
                data-testid="promotional-material-batch-shelve-button"
                onClick={() => void onBatchStatus(1)}
              >
                {t('promotionalMaterialPage.batchList')}
              </RrhButton>
            )}
            {viewType === 'list' && canDelistAction && (
              <RrhButton
                type="button"
                variant="outline"
                data-testid="promotional-material-batch-delist-button"
                onClick={() => void onBatchStatus(2)}
              >
                {t('promotionalMaterialPage.batchDelist')}
              </RrhButton>
            )}
            <div className="border-input inline-flex overflow-hidden rounded-md border">
              <button
                type="button"
                data-testid="promotional-material-view-list"
                className={cn(
                  'cursor-pointer px-3 py-1.5 text-sm',
                  viewType === 'list' ? 'bg-primary text-white' : 'bg-background',
                )}
                onClick={() => setViewType('list')}
              >
                {t('promotionalMaterialPage.viewList')}
              </button>
              <button
                type="button"
                data-testid="promotional-material-view-card"
                className={cn(
                  'cursor-pointer px-3 py-1.5 text-sm',
                  viewType === 'card' ? 'bg-primary text-white' : 'bg-background',
                )}
                onClick={() => setViewType('card')}
              >
                {t('promotionalMaterialPage.viewCard')}
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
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
                  data-testid="promotional-material-filter-button"
                >
                  <Funnel />
                </RrhButton>
              }
            >
              <MaterialFilterDrawer
                values={query}
                onSubmit={search}
                onReset={reset}
                loading={isLoading}
              />
            </RrhDrawer>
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

        {viewType === 'list' ? (
          <div data-testid="promotional-material-list">
            <DataTable
              ref={tableRef}
              columns={tableColumns}
              data={items}
              pageCount={Math.ceil(Number(data?.total ?? 0) / pageSize)}
              pageIndex={pageNum}
              pageSize={pageSize}
              onPageChange={setPageNum}
              onPageSizeChange={value => {
                setPageSize(value);
                setPageNum(0);
              }}
              loading={isLoading}
              onSelectionChange={rows => setSelectedIds(rows.map(row => row.id))}
            />
          </div>
        ) : (
          <MaterialCardGrid
            items={items}
            loading={isLoading}
            pageNum={pageNum}
            pageSize={pageSize}
            total={Number(data?.total ?? 0)}
            onPageChange={setPageNum}
            onPageSizeChange={setPageSize}
            onCardClick={openEdit}
            renderActions={renderCardActions}
          />
        )}
      </TableContentWrapper>

      <MaterialDialog open={dialogOpen} setOpen={setDialogOpen} mode={dialogMode} item={current} />
      <RrhDeleteAlert
        open={deleteAlertOpen}
        setOpen={setDeleteAlertOpen}
        onSuccess={() => {
          setDeleteTarget(undefined);
          clearSelection();
          void refetch();
        }}
        confirmFunction={removeMaterial}
        params={{ ids: String(deleteTarget?.id ?? '') }}
        tipsText={
          deleteTarget
            ? t('promotionalMaterialPage.deleteConfirm', { name: deleteTarget.name })
            : ''
        }
      />
    </div>
  );
};
