import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Ellipsis, Funnel, Plus, RefreshCcw } from 'lucide-react';
import { CRMColumnDef, DataTable } from '@/components/table';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import { RrhDropdown } from '@/components/common/RrhDropdown';
import { RrhDeleteAlert } from '@/components/common/RrhDeleteAlert';
import { RrhDialog } from '@/components/common/RrhDialog';
import { HasPerm } from '@/components/common/HasPerm';
import { useHasPerm } from '@/hooks/useHasPerm';
import { Switch } from '@/components/ui/switch';
import {
  PERSONALIZED_RATE_STATUS,
  isRateOpen,
  usePersonalizedRateList,
  useRemovePersonalizedRate,
  useUpdatePersonalizedRateStatus,
  type PersonalizedRateItem,
  type PersonalizedRateListParams,
} from '@/api/hooks/setting/personalizedRate';
import { PersonalizedRateFilterForm } from './PersonalizedRateFilterForm';
import { EMPTY_RATE_FILTERS, type PersonalizedRateFilterValues } from './filterTypes';
import { PersonalizedRateDialog } from './PersonalizedRateDialog';
import { ApplicableUserListDialog } from './ApplicableUserListDialog';

/** 汇率展示：固定 5 位小数（旧页 `parseFloat(x).toFixed(5)`），空值显示 - */
function formatRate(value?: number | string | null): string {
  if (value === null || value === undefined || value === '') return '-';
  const num = Number(value);
  return Number.isNaN(num) ? String(value) : num.toFixed(5);
}

function ratePairLabel(row: PersonalizedRateItem): string {
  const s = row.sCurrency ?? row.scurrency ?? '';
  const t = row.tCurrency ?? row.tcurrency ?? '';
  return s || t ? `${s || '-'}/${t || '-'}` : '-';
}

/**
 * 个性化汇率面板（fe-a-06 批次二）
 *
 * 对应旧页 `system/personalizedExchangeRate/personalizedExchangeRate.html`：
 * 7 项筛选 + 列表 + 新增/编辑弹窗 + 删除 + 启停 + 适用用户清单弹窗。
 * 旧页的「适用用户」是服务端渲染片段，这里换成 `ApplicableUserFields` 的多选组件组合。
 */
export const PersonalizedRatePanel = () => {
  const { t } = useTranslation();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [filters, setFilters] = useState<PersonalizedRateFilterValues>(EMPTY_RATE_FILTERS);

  const listParams = useMemo<PersonalizedRateListParams>(
    () => ({
      pageNum: pageNum + 1,
      pageSize,
      orderByColumn: '',
      isAsc: 'asc',
      exchangeRateId: filters.exchangeRateId,
      userId: filters.userId,
      agentSubId: filters.agentSubId,
      userSubId: filters.userSubId,
      roleId: filters.roleId,
      // 多选标签按逗号串提交：后端 SQL 用 REPLACE(...,',','|') 拼正则，支持多值
      tagId: filters.tagIds.join(','),
      countryId: filters.countryId,
    }),
    [pageNum, pageSize, filters],
  );

  const { data, isLoading, refetch } = usePersonalizedRateList(listParams);
  const { mutateAsync: removeRate } = useRemovePersonalizedRate();
  const { mutateAsync: updateStatus } = useUpdatePersonalizedRateStatus();
  // 启停开关的权限门控（旧页 updateStatusFlag）：无权限时只读展示
  const canUpdateStatus = useHasPerm('system:personalizedExchangeRate:status');
  // 操作列按项门控：HasPerm 是「任一命中」语义，包住整个下拉会让只有 edit 权限的人
  // 也看到「删除」并点出 403，所以两个权限点各自判一次
  const canEdit = useHasPerm('system:personalizedExchangeRate:edit');
  const canDelete = useHasPerm('system:personalizedExchangeRate:del');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<'add' | 'edit'>('add');
  const [editingItem, setEditingItem] = useState<PersonalizedRateItem | undefined>(undefined);
  const [deleteItem, setDeleteItem] = useState<PersonalizedRateItem | undefined>(undefined);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [statusItem, setStatusItem] = useState<PersonalizedRateItem | undefined>(undefined);
  const [statusOpen, setStatusOpen] = useState(false);
  const [userListItem, setUserListItem] = useState<PersonalizedRateItem | undefined>(undefined);
  const [userListOpen, setUserListOpen] = useState(false);

  const openAdd = () => {
    setDialogMode('add');
    setEditingItem(undefined);
    setDialogOpen(true);
  };

  const openEdit = (row: PersonalizedRateItem) => {
    setDialogMode('edit');
    setEditingItem(row);
    setDialogOpen(true);
  };

  const onSearch = (values: PersonalizedRateFilterValues) => {
    setPageNum(0);
    setFilters(values);
  };

  const onResetFilters = () => {
    setPageNum(0);
    setFilters(EMPTY_RATE_FILTERS);
  };

  const onToggleStatus = async () => {
    if (!statusItem) return;
    const next = isRateOpen(statusItem.status)
      ? PERSONALIZED_RATE_STATUS.CLOSED
      : PERSONALIZED_RATE_STATUS.OPEN;
    try {
      const res = await updateStatus({ id: statusItem.id, targetStatus: next });
      if (res?.code === 0) {
        toast.success(t('common.success'));
        refetch();
      } else {
        toast.error(res?.msg || t('common.AnErrorOccurred'));
      }
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    } finally {
      setStatusOpen(false);
      setStatusItem(undefined);
    }
  };

  const allColumns = useMemo<CRMColumnDef<PersonalizedRateItem, unknown>[]>(
    () => [
      {
        id: 'No',
        header: t('table.index'),
        cell: ({ row }) => pageNum * pageSize + row.index + 1,
      },
      {
        id: 'currencyPair',
        header: t('exchangeRateSettingPage.personalized.currencyPair'),
        cell: ({ row }) => ratePairLabel(row.original),
      },
      {
        id: 'applicableUserCount',
        header: t('exchangeRateSettingPage.personalized.applicableUserCount'),
        cell: ({ row }) => (
          <button
            type="button"
            className="text-primary cursor-pointer underline-offset-2 hover:underline"
            data-testid={`personalized-rate-user-count-${row.original.id}`}
            onClick={() => {
              setUserListItem(row.original);
              setUserListOpen(true);
            }}
          >
            {row.original.applicableUserCount ?? 0}
          </button>
        ),
      },
      {
        id: 'inRate',
        header: t('exchangeRateSettingPage.personalized.inRate'),
        cell: ({ row }) => formatRate(row.original.inRate),
      },
      {
        id: 'outRate',
        header: t('exchangeRateSettingPage.personalized.outRate'),
        cell: ({ row }) => formatRate(row.original.outRate),
      },
      {
        id: 'status',
        header: t('table.status'),
        cell: ({ row }) => {
          const checked = isRateOpen(row.original.status);
          return (
            <Switch
              checked={checked}
              disabled={!canUpdateStatus}
              data-testid={`personalized-rate-status-${row.original.id}`}
              onCheckedChange={() => {
                setStatusItem(row.original);
                setStatusOpen(true);
              }}
            />
          );
        },
      },
      {
        id: 'sort',
        header: t('exchangeRateSettingPage.personalized.sort'),
        cell: ({ row }) => row.original.sort ?? '-',
      },
      {
        id: 'updateTime',
        header: t('table.updateTime'),
        cell: ({ row }) => row.original.updateTime || '-',
      },
      {
        id: 'operate',
        header: () => t('common.Operation'),
        cell: ({ row }) => {
          const dropdownList = [
            ...(canEdit ? [{ label: t('common.Edit'), value: 'edit' }] : []),
            ...(canDelete ? [{ label: t('common.delete'), value: 'delete' }] : []),
          ];
          if (dropdownList.length === 0) return null;
          return (
            <RrhDropdown
              Trigger={<Ellipsis className="size-4" />}
              dropdownList={dropdownList}
              callToAction={action => {
                if (action === 'edit') {
                  openEdit(row.original);
                } else if (action === 'delete') {
                  setDeleteItem(row.original);
                  setDeleteOpen(true);
                }
              }}
            />
          );
        },
        fixed: 'right',
      },
    ],
    [pageNum, pageSize, t, canUpdateStatus, canEdit, canDelete],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('setting-payment-personalized-rate-table', allColumns);

  const statusNextLabel = statusItem
    ? isRateOpen(statusItem.status)
      ? t('exchangeRateSettingPage.personalized.statusOff')
      : t('exchangeRateSettingPage.personalized.statusOn')
    : '';

  return (
    <div>
      <TableContentWrapper>
        <div className="mb-3 flex items-center justify-end gap-2">
          <RrhButton
            variant="ghost"
            className="size-8 cursor-pointer"
            onClick={() => {
              setPageNum(0);
              setPageSize(10);
              refetch();
            }}
          >
            <RefreshCcw className="size-3.5" />
          </RrhButton>
          {/* 筛选区走抽屉，与仓内其他列表页一致（Funnel 图标触发，桌面右侧滑出） */}
          <RrhDrawer
            headerShow={false}
            asChild
            responsiveDirection={{ mobile: 'bottom', desktop: 'right' }}
            footerShow={false}
            Trigger={
              <RrhButton variant="ghost" className="size-8 cursor-pointer">
                <Funnel className="size-4" />
              </RrhButton>
            }
          >
            <PersonalizedRateFilterForm
              values={filters}
              loading={isLoading}
              onSubmit={onSearch}
              onReset={onResetFilters}
            />
          </RrhDrawer>
          <ColumnVisibilityButton
            columnMeta={columnMeta}
            visibleColumns={visibleColumns}
            onToggle={toggleColumn}
            onBatchReorder={batchUpdateColumns}
            columns={columns}
          />
          <HasPerm perms="system:personalizedExchangeRate:add">
            <RrhButton type="button" Icon={<Plus className="size-3.5" />} onClick={openAdd}>
              {t('common.add')}
            </RrhButton>
          </HasPerm>
        </div>

        <DataTable
          columns={tableColumns}
          data={data?.rows || []}
          pageCount={Math.ceil(+(data?.total || 0) / pageSize)}
          pageIndex={pageNum}
          pageSize={pageSize}
          onPageChange={setPageNum}
          onPageSizeChange={setPageSize}
          loading={isLoading}
        />

        <PersonalizedRateDialog
          open={dialogOpen}
          setOpen={setDialogOpen}
          mode={dialogMode}
          item={editingItem}
          onSuccess={refetch}
        />

        <ApplicableUserListDialog
          open={userListOpen}
          setOpen={setUserListOpen}
          rateId={String(userListItem?.id ?? '')}
          rateLabel={userListItem ? ratePairLabel(userListItem) : ''}
        />

        <RrhDeleteAlert<{ ids: string }>
          open={deleteOpen}
          setOpen={setDeleteOpen}
          onSuccess={refetch}
          confirmFunction={removeRate}
          params={{ ids: String(deleteItem?.id ?? '') }}
          tipsText={t('exchangeRateSettingPage.personalized.deleteConfirm')}
        />

        <RrhDialog
          title={t('exchangeRateSettingPage.personalized.statusConfirmTitle')}
          open={statusOpen}
          onOpenChange={setStatusOpen}
          onCancel={() => {
            setStatusOpen(false);
            setStatusItem(undefined);
          }}
          onConfirm={onToggleStatus}
          variant="small"
        >
          <p className="text-sm">
            {t('exchangeRateSettingPage.personalized.statusConfirm', {
              status: statusNextLabel,
              pair: statusItem ? ratePairLabel(statusItem) : '',
            })}
          </p>
        </RrhDialog>
      </TableContentWrapper>
    </div>
  );
};
