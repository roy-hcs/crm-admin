import { Ellipsis, Funnel, RefreshCcw, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useExportFinanceQuestion,
  useFinanceQuestionList,
  useRemoveFinanceQuestion,
} from '@/api/hooks/account/financeQuestion';
import type {
  FinanceQuestionFormValues,
  FinanceQuestionItem,
  FinanceQuestionQuery,
} from '@/api/hooks/account/financeQuestion';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { ExportButton } from '@/components/common/ExportButton';
import { HasPerm } from '@/components/common/HasPerm';
import { PageInfo } from '@/components/common/PageInfo';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDeleteAlert } from '@/components/common/RrhDeleteAlert';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import { RrhDropdown } from '@/components/common/RrhDropdown';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { RrhInputWithIcon } from '@/components/RrhInputWithIcon';
import { Checkbox } from '@/components/ui/checkbox';
import type { CRMColumnDef, DataTableRef } from '@/components/table/DataTable';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { useHasPerm } from '@/hooks/useHasPerm';
import { FinanceQuestionDialog } from './components/FinanceQuestionDialog';
import { FinanceQuestionsFilterForm } from './components/FinanceQuestionsFilterForm';
import { FinanceQuestionsTable } from './components/FinanceQuestionsTable';

const EMPTY_QUERY: FinanceQuestionQuery = {
  userId: '',
  monthsDealExp: '',
  lastDealCounts: '',
  lastOtc: '',
};

const toFormValues = (item: FinanceQuestionItem): FinanceQuestionFormValues => ({
  id: item.id ?? '',
  userId: item.userId ?? '',
  monthsDealExp: item.monthsDealExp ?? '',
  lastDealCounts: item.lastDealCounts ?? '',
  lastOtc: item.lastOtc ?? '',
});

/**
 * 财务情况调查问题（fe-a-04）
 * 旧 RuoYi 页 templates/system/crmUserFinanceQuestion/crmUserFinanceQuestion.html 的 SPA 复刻：
 * 四个筛选项、列表、新增/编辑、单选/批量删除、导出。
 * 5 个业务端点均为真实后端接口且已登记契约，无 Mock、无待补接口。
 * 老页 GET /edit/{id} 返回 HTML（后端直出），SPA 编辑回显直接取列表行数据。
 */
export const FinanceQuestionsPage = () => {
  const { t } = useTranslation();
  const canEdit = useHasPerm('system:crmUserFinanceQuestion:edit');
  const canRemove = useHasPerm('system:crmUserFinanceQuestion:remove');

  const [query, setQuery] = useState<FinanceQuestionQuery>(EMPTY_QUERY);
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [resetKey, setResetKey] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedRows, setSelectedRows] = useState<FinanceQuestionItem[]>([]);
  const [editingItem, setEditingItem] = useState<FinanceQuestionItem | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteIds, setDeleteIds] = useState<string | null>(null);
  const [batchDeleteOpen, setBatchDeleteOpen] = useState(false);
  const quickSearchRef = useRef<HTMLInputElement>(null);
  const tableRef = useRef<DataTableRef>(null);

  const { data, isLoading, refetch } = useFinanceQuestionList({
    ...query,
    pageNum: pageNum + 1,
    pageSize,
  });
  const { mutateAsync: exportQuestions, isPending: exportLoading } = useExportFinanceQuestion();
  const { mutateAsync: removeQuestions } = useRemoveFinanceQuestion();

  const search = useCallback((userId?: string) => {
    setQuery(prev => ({ ...prev, userId: userId ?? quickSearchRef.current?.value ?? '' }));
    setPageNum(0);
  }, []);

  const reset = useCallback(() => {
    setQuery(EMPTY_QUERY);
    setPageNum(0);
    setPageSize(10);
    setResetKey(value => value + 1);
    setSelectedRows([]);
  }, []);

  const applyFilter = useCallback((params: FinanceQuestionQuery) => {
    setQuery(params);
    setPageNum(0);
    setFilterOpen(false);
  }, []);

  /** 翻页 / 筛选变更 / 重置后清空勾选，避免旧页选中态残留导致批量删除误删 */
  const clearSelection = useCallback(() => {
    setSelectedRows([]);
    tableRef.current?.selectionClear?.();
  }, []);

  useEffect(() => {
    clearSelection();
  }, [pageNum, pageSize, query, clearSelection]);

  const allColumns = useMemo<CRMColumnDef<FinanceQuestionItem, unknown>[]>(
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
            onCheckedChange={(value: boolean) => table.toggleAllPageRowsSelected(!!value)}
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            className="data-[state=checked]:border-slate-700"
            checked={row.getIsSelected()}
            onCheckedChange={(value: boolean) => row.toggleSelected(!!value)}
            aria-label="Select row"
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
      {
        id: 'index',
        header: t('table.index'),
        label: t('table.index'),
        cell: ({ row }) => row.index + 1,
        enableSorting: false,
        enableHiding: false,
        size: 70,
      },
      {
        id: 'userId',
        header: t('financeQuestions.userId'),
        label: t('financeQuestions.userId'),
        accessorFn: row => row.userId,
        cell: ({ row }) => row.original.userId || '--',
      },
      {
        id: 'monthsDealExp',
        header: t('financeQuestions.monthsDealExp'),
        label: t('financeQuestions.monthsDealExp'),
        accessorFn: row => row.monthsDealExp,
        cell: ({ row }) => row.original.monthsDealExp || '--',
      },
      {
        id: 'lastDealCounts',
        header: t('financeQuestions.lastDealCounts'),
        label: t('financeQuestions.lastDealCounts'),
        accessorFn: row => row.lastDealCounts,
        cell: ({ row }) => row.original.lastDealCounts || '--',
      },
      {
        id: 'lastOtc',
        header: t('financeQuestions.lastOtc'),
        label: t('financeQuestions.lastOtc'),
        accessorFn: row => row.lastOtc,
        cell: ({ row }) => row.original.lastOtc || '--',
      },
      {
        id: 'operation',
        header: () => <div className="flex justify-center">{t('common.Operation')}</div>,
        label: t('common.Operation'),
        fixed: 'right',
        size: 50,
        cell: ({ row }) => {
          const menu = [
            ...(canEdit ? [{ label: t('common.Edit'), value: 'edit' }] : []),
            ...(canRemove ? [{ label: t('common.delete'), value: 'delete' }] : []),
          ];
          if (menu.length === 0) return null;
          return (
            <div className="flex justify-center">
              <RrhDropdown
                Trigger={<Ellipsis className="size-4" />}
                dropdownList={menu}
                callToAction={action => {
                  if (action === 'edit') {
                    setEditingItem(row.original);
                    setEditOpen(true);
                  } else if (action === 'delete') {
                    setDeleteIds(row.original.id);
                  }
                }}
              />
            </div>
          );
        },
      },
    ],
    [t, canEdit, canRemove],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('finance-questions-table', allColumns);

  const batchIds = selectedRows
    .map(row => row.id)
    .filter(Boolean)
    .join(',');

  return (
    <div>
      <PageInfo title={t('financeQuestions.title')} desc={t('financeQuestions.desc')} />
      <TableContentWrapper>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="w-64">
            <RrhInputWithIcon
              key={resetKey}
              ref={quickSearchRef}
              className="h-9"
              placeholder={t('financeQuestions.userIdPlaceholder')}
              leftIcon={<Search className="size-4" />}
              onLeftIconClick={value => search(value)}
            />
          </div>
          <RrhButton type="button" onClick={() => search()}>
            {t('common.Search')}
          </RrhButton>
          <RrhButton type="button" variant="outline" onClick={reset}>
            {t('common.Reset')}
          </RrhButton>
          <div className="ml-auto flex items-center gap-2">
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
              open={filterOpen}
              setOpen={setFilterOpen}
              responsiveDirection={{ mobile: 'bottom', desktop: 'right' }}
              footerShow={false}
              Trigger={
                <RrhButton type="button" variant="ghost" className="size-8">
                  <Funnel />
                </RrhButton>
              }
            >
              <FinanceQuestionsFilterForm
                params={query}
                onSubmit={applyFilter}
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
            <HasPerm perms="system:crmUserFinanceQuestion:add">
              <FinanceQuestionDialog mode="add" onSuccess={() => void refetch()} />
            </HasPerm>
            <HasPerm perms="system:crmUserFinanceQuestion:remove">
              <RrhButton
                type="button"
                variant="outline"
                disabled={!batchIds}
                onClick={() => setBatchDeleteOpen(true)}
              >
                {t('financeQuestions.batchDelete')}
              </RrhButton>
            </HasPerm>
            <HasPerm perms="system:crmUserFinanceQuestion:export">
              <ExportButton
                exportFunction={exportQuestions}
                params={query}
                exportLoading={exportLoading}
                title={t('financeQuestions.title')}
              />
            </HasPerm>
          </div>
        </div>

        <FinanceQuestionsTable
          ref={tableRef}
          columns={tableColumns}
          data={data?.rows ?? []}
          pageCount={Math.ceil(Number(data?.total ?? 0) / pageSize)}
          pageIndex={pageNum}
          pageSize={pageSize}
          onPageChange={setPageNum}
          onPageSizeChange={setPageSize}
          onSelectionChange={setSelectedRows}
          loading={isLoading}
        />
      </TableContentWrapper>

      {editingItem && (
        <FinanceQuestionDialog
          mode="edit"
          open={editOpen}
          onOpenChange={v => {
            if (!v) setEditingItem(null);
            setEditOpen(v);
          }}
          initialValues={toFormValues(editingItem)}
          onSuccess={() => {
            setEditingItem(null);
            void refetch();
          }}
        />
      )}

      <RrhDeleteAlert<{ ids: string }>
        open={Boolean(deleteIds)}
        setOpen={open => !open && setDeleteIds(null)}
        onSuccess={() => {
          clearSelection();
          void refetch();
        }}
        confirmFunction={removeQuestions}
        params={{ ids: deleteIds ?? '' }}
        tipsText={t('financeQuestions.deleteTips')}
      />
      <RrhDeleteAlert<{ ids: string }>
        open={batchDeleteOpen}
        setOpen={setBatchDeleteOpen}
        onSuccess={() => {
          clearSelection();
          void refetch();
        }}
        confirmFunction={removeQuestions}
        params={{ ids: batchIds }}
        tipsText={t('financeQuestions.batchDeleteTips', { count: selectedRows.length })}
      />
    </div>
  );
};
