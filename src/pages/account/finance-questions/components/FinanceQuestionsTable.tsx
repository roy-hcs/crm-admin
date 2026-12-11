import { forwardRef } from 'react';

import type { FinanceQuestionItem } from '@/api/hooks/account/financeQuestion';
import { DataTable } from '@/components/table/DataTable';
import type { CRMColumnDef, DataTableRef } from '@/components/table/DataTable';

/** 纯展示表格：列定义与显隐由页面通过 useColumnVisibility 提供 */
export const FinanceQuestionsTable = forwardRef<
  DataTableRef,
  {
    columns: CRMColumnDef<FinanceQuestionItem, unknown>[];
    data: FinanceQuestionItem[];
    pageCount: number;
    pageIndex: number;
    pageSize: number;
    onPageChange: (pageIndex: number) => void;
    onPageSizeChange: (pageSize: number) => void;
    onSelectionChange?: (rows: FinanceQuestionItem[]) => void;
    loading?: boolean;
  }
>(
  (
    {
      columns,
      data,
      pageCount,
      pageIndex,
      pageSize,
      onPageChange,
      onPageSizeChange,
      onSelectionChange,
      loading = false,
    },
    ref,
  ) => (
    <DataTable
      ref={ref}
      columns={columns}
      data={data}
      pageCount={pageCount}
      pageSize={pageSize}
      pageIndex={pageIndex}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      onSelectionChange={onSelectionChange}
      loading={loading}
    />
  ),
);

FinanceQuestionsTable.displayName = 'FinanceQuestionsTable';
