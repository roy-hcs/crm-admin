import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RrhDialog } from '@/components/common/RrhDialog';
import { CRMColumnDef, DataTable } from '@/components/table';
import { usePersonalizedRateApplicableUsers } from '@/api/hooks/setting/personalizedRate';
import type { ApplicableUserRow } from '@/api/hooks/setting/personalizedRate';

/** 旧页 `row.accountType` 的 4 个取值（`applicableUserList.html` 的 formatter） */
const ACCOUNT_TYPE_LABEL_KEYS: Record<number, string> = {
  1: 'accountTypeCustomer',
  2: 'accountTypeIb',
  3: 'accountTypeBiz',
  4: 'accountTypeSales',
};

/** 标签最多展示 3 个，其余折叠为 +N（旧页 `maxDisplayTags=3`） */
const MAX_VISIBLE_TAGS = 3;

function TagCells({ tags }: { tags?: string | null }) {
  const list = (tags ?? '')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
  if (list.length === 0) return <>-</>;
  const visible = list.slice(0, MAX_VISIBLE_TAGS);
  const rest = list.slice(MAX_VISIBLE_TAGS);
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {visible.map(tag => (
        <span key={tag} className="bg-muted rounded px-1.5 py-0.5 text-xs">
          {tag}
        </span>
      ))}
      {rest.length > 0 && (
        <span className="text-muted-foreground text-xs" title={rest.join(', ')}>
          +{rest.length}
        </span>
      )}
    </div>
  );
}

/**
 * 适用用户清单弹窗（旧页 `GET /applicableUserList/{id}` 打开的 `applicableUserList.html`）。
 * 数据源是后端统一的 `POST /system/crmApplicableUserSettings/applicableUserList`
 * （`businessCode=personalyRate`），分页由后端 `selectApplicableUsers` 内部完成。
 */
export const ApplicableUserListDialog = ({
  open,
  setOpen,
  rateId,
  rateLabel,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  rateId: string;
  rateLabel: string;
}) => {
  const { t } = useTranslation();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  // 弹窗是常驻挂载的，不重置页码会导致「关掉后在列表第 3 页点开另一行」直接落在第 3 页
  useEffect(() => {
    if (open) setPageNum(0);
  }, [open, rateId]);

  const { data, isLoading } = usePersonalizedRateApplicableUsers(
    { id: rateId, pageNum: pageNum + 1, pageSize },
    { enabled: open && rateId.length > 0 },
  );

  const columns = useMemo<CRMColumnDef<ApplicableUserRow, unknown>[]>(
    () => [
      {
        id: 'No',
        header: t('table.index'),
        cell: ({ row }) => pageNum * pageSize + row.index + 1,
      },
      {
        id: 'userName',
        header: t('exchangeRateSettingPage.personalized.userName'),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span>{row.original.userName || '-'}</span>
            <span className="text-muted-foreground text-xs">{row.original.showId || ''}</span>
          </div>
        ),
      },
      {
        id: 'accountType',
        header: t('exchangeRateSettingPage.personalized.accountType'),
        cell: ({ row }) => {
          const key = ACCOUNT_TYPE_LABEL_KEYS[Number(row.original.accountType)];
          return key ? t(`exchangeRateSettingPage.personalized.${key}`) : '-';
        },
      },
      {
        id: 'role',
        header: t('exchangeRateSettingPage.personalized.role'),
        cell: ({ row }) => row.original.role || '-',
      },
      {
        id: 'countryName',
        header: t('exchangeRateSettingPage.personalized.countryId'),
        cell: ({ row }) => row.original.countryName || '-',
      },
      {
        id: 'tags',
        header: t('exchangeRateSettingPage.personalized.tags'),
        cell: ({ row }) => <TagCells tags={row.original.tags} />,
      },
    ],
    [pageNum, pageSize, t],
  );

  return (
    <RrhDialog
      title={`${t('exchangeRateSettingPage.personalized.applicableUserList')}${rateLabel ? ` · ${rateLabel}` : ''}`}
      open={open}
      onOpenChange={setOpen}
      onCancel={() => setOpen(false)}
      footerShow={false}
      variant="large"
    >
      <div data-testid="personalized-rate-applicable-user-dialog">
        <DataTable
          columns={columns}
          data={data?.rows || []}
          pageCount={Math.ceil(+(data?.total || 0) / pageSize)}
          pageIndex={pageNum}
          pageSize={pageSize}
          onPageChange={setPageNum}
          onPageSizeChange={setPageSize}
          loading={isLoading}
        />
      </div>
    </RrhDialog>
  );
};
