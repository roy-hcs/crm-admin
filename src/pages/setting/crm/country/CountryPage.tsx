import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, RefreshCcw } from 'lucide-react';
import { CRMColumnDef, DataTable } from '@/components/table';
import { PageInfo } from '@/components/common/PageInfo';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhInputWithIcon } from '@/components/RrhInputWithIcon';
import { Button } from '@/components/ui/button';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { HasPerm } from '@/components/common/HasPerm';
import { RrhStatusAlert } from '@/components/common/RrhStatusAlert';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { useChangeCountryStatus, useCountryList } from '@/api/hooks/setting/country/api';
import type { CountryChangeStatusParams, CountryItem } from '@/api/hooks/setting/country/types';
import { EditCountryDialog } from './components/EditCountryDialog';
import { BatchSettingDialog } from './components/BatchSettingDialog';

/** 批量设置弹窗拉全量国家的 pageSize（国家总数远小于该值） */
const ALL_COUNTRIES_PAGE_SIZE = 1000;

/**
 * 国家管理（fe-a-03）
 * 旧 RuoYi 页 templates/system/crmCountry/crmCountry.html 的 SPA 复刻：
 * countryName 搜索 / 重置、列表、编辑、启停、批量设置。
 * 状态列用公用 RrhStatusAlert（switch + 二次确认）对齐旧页 statusTools + $.modal.confirm。
 * 页面入口只有「批量设置」，与原版一致；chooseCountryDialog 是其它页复用的选择器，不在本页挂载。
 * 5 个业务端点均为真实后端接口，无 Mock、无待补接口。
 */
export const CountryPage = () => {
  const { t } = useTranslation();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [queryName, setQueryName] = useState('');
  const [resetKey, setResetKey] = useState(0);
  /** RrhInputWithIcon 不向外抛 value，用 ref 读取当前输入（对齐 PammProductsPage 用法） */
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [editTarget, setEditTarget] = useState<CountryItem | undefined>(undefined);
  const [batchOpen, setBatchOpen] = useState(false);

  const { data, isLoading, refetch } = useCountryList({
    pageNum: pageNum + 1,
    pageSize,
    countryName: queryName,
  });
  /** 批量设置弹窗专用：全量国家（仅打开时激活；关闭后仍留在缓存，需成功后主动 refetch） */
  const { data: allCountriesData, refetch: refetchAllCountries } = useCountryList(
    { pageNum: 1, pageSize: ALL_COUNTRIES_PAGE_SIZE, countryName: '' },
    { enabled: batchOpen },
  );
  const { mutateAsync: changeStatus } = useChangeCountryStatus();

  const search = useCallback((value?: string) => {
    setPageNum(0);
    setQueryName(value ?? nameInputRef.current?.value ?? '');
  }, []);

  const reset = useCallback(() => {
    setQueryName('');
    setPageNum(0);
    setPageSize(10);
    setResetKey(value => value + 1);
  }, []);

  const allColumns = useMemo<CRMColumnDef<CountryItem, unknown>[]>(
    () => [
      {
        id: 'index',
        header: t('countryPage.index'),
        cell: ({ row }) => row.index + 1,
        enableSorting: false,
        enableHiding: false,
        size: 70,
        label: t('countryPage.index'),
      },
      {
        id: 'countryName',
        header: t('countryPage.countryName'),
        accessorFn: row => row.countryName,
        cell: ({ row }) => row.original.countryName || '--',
        label: t('countryPage.countryName'),
      },
      {
        id: 'continentName',
        header: t('countryPage.continentName'),
        accessorFn: row => row.continentName,
        cell: ({ row }) => row.original.continentName || '--',
        label: t('countryPage.continentName'),
      },
      {
        id: 'status',
        header: t('countryPage.status'),
        // 对齐旧页 statusTools：可点击 switch 切换启停，点击后二次确认
        cell: ({ row }) => (
          <HasPerm perms="system:country:edit">
            <RrhStatusAlert<CountryChangeStatusParams>
              params={{ id: row.original.id, status: !row.original.status }}
              tipsText={
                row.original.status
                  ? t('countryPage.confirmDisable')
                  : t('countryPage.confirmEnable')
              }
              checked={row.original.status}
              confirmFunction={changeStatus}
              onSuccess={() => void refetch()}
            />
          </HasPerm>
        ),
        label: t('countryPage.status'),
      },
      {
        id: 'sort',
        header: t('countryPage.sort'),
        accessorFn: row => row.sort,
        cell: ({ row }) => row.original.sort ?? '--',
        label: t('countryPage.sort'),
      },
      {
        id: 'operate',
        header: () => <div className="flex justify-center">{t('common.Operation')}</div>,
        cell: ({ row }) => (
          <div className="flex items-center justify-center gap-2">
            <HasPerm perms="system:country:edit">
              <Button
                type="button"
                variant="link"
                size="sm"
                data-testid="country-edit-button"
                onClick={() => setEditTarget(row.original)}
              >
                {t('common.Edit')}
              </Button>
            </HasPerm>
          </div>
        ),
        fixed: 'right',
        size: 90,
        label: t('common.Operation'),
      },
    ],
    [t, changeStatus, refetch],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('country-table', allColumns);

  return (
    <div data-testid="country-screen">
      <PageInfo title={t('countryPage.title')} desc={t('countryPage.desc')} />
      <TableContentWrapper>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="w-64">
            <RrhInputWithIcon
              key={resetKey}
              ref={nameInputRef}
              className="h-9"
              placeholder={t('countryPage.namePlaceholder')}
              leftIcon={<Search className="size-4" />}
              onLeftIconClick={value => search(value)}
            />
          </div>
          <RrhButton type="button" data-testid="country-search-button" onClick={() => search()}>
            {t('common.Search')}
          </RrhButton>
          <RrhButton type="button" variant="outline" onClick={reset}>
            {t('common.Reset')}
          </RrhButton>
          <div className="ml-auto flex items-center gap-2">
            <HasPerm perms="system:country:edit">
              <RrhButton
                type="button"
                variant="outline"
                data-testid="country-batch-setting-button"
                onClick={() => setBatchOpen(true)}
              >
                {t('countryPage.batchSetting')}
              </RrhButton>
            </HasPerm>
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

        <div data-testid="country-list">
          <DataTable
            columns={tableColumns}
            data={data?.rows ?? []}
            pageCount={Math.ceil(Number(data?.total ?? 0) / pageSize)}
            pageIndex={pageNum}
            pageSize={pageSize}
            onPageChange={setPageNum}
            onPageSizeChange={setPageSize}
            loading={isLoading}
          />
        </div>
      </TableContentWrapper>

      <EditCountryDialog
        open={Boolean(editTarget)}
        setOpen={open => !open && setEditTarget(undefined)}
        item={editTarget}
        onSuccess={() => void refetch()}
      />
      <BatchSettingDialog
        open={batchOpen}
        setOpen={setBatchOpen}
        countries={allCountriesData?.rows ?? []}
        onSuccess={() => {
          void refetch();
          // 全量 query 在弹窗关闭期间处于 disabled，refetch 会强制重新请求，
          // 保证下次打开时勾选态反映批量设置后的最新 status
          void refetchAllCountries();
        }}
      />
    </div>
  );
};
