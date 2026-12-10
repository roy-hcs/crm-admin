import { AccountScope, useAccountScopeToolbar } from '@/components/common/AccountScope';
import {
  CrmUserItem,
  CrmUserParams,
  useCrmUser,
  useCustomerLoyaltyPlan,
  useTagUserCountList,
} from '@/api/hooks/account';
import { cn } from '@/lib/utils';
import {
  ChevronDown,
  ChevronUp,
  Ellipsis,
  FileOutput,
  Funnel,
  RefreshCcw,
  Search,
  Tag,
  UserCog,
  UserRoundCog,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CRMAccountsForm, CRMFormRef } from './components/CRMAccountsForm';
import { AddUserDialog } from './components/AddUserDialog';
import { BatchCreateWalletDialog } from './components/BatchCreateWalletDialog';
import { BatchSetAccountTypeDialog } from './components/BatchSetAccountTypeDialog';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import { RrhButton } from '@/components/common/RrhButton';
import { useTranslation } from 'react-i18next';
import { PageInfo } from '@/components/common/PageInfo';
import { CRMColumnDef, DataTable, DataTableRef } from '@/components/table';
import { Checkbox } from '@/components/ui/checkbox';
import { StatusCell } from './components/StatusCell';
import { RrhDropdown } from '@/components/common/RrhDropdown';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { BasicParams } from '@/api/types';
import { ResetPassword } from './components/ResetPassword';
import { DeleteAccount } from './components/DeleteAccount';
import { AccountTags } from './components/AccountTags';
import { RrhInputWithIcon } from '@/components/RrhInputWithIcon';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { useTabActions } from '@/hooks/useTabActions';
import { ToolTip } from '@/components/common/ToolTip';
import { TextEllipsis } from '@/components/common/TextEllipsis';
type DialogType = 'password' | 'fundPassword' | 'delete' | null;
export const CRMAccounts = () => {
  const formRef = useRef<CRMFormRef>(null);
  const [isAsc, setIsAsc] = useState<'asc' | 'desc'>('asc');
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [tags, setTags] = useState('');
  const [resetKey, setResetKey] = useState(0);
  const [params, setParams] = useState<CrmUserParams['params']>({
    threeCons: '',
    regEndTime: '',
    regStartTime: '',
    fuzzyMobile: '',
    fuzzyEmail: '',
    inviter: '',
    accounts: '',
    walletCurrency: [],
  });

  const { t } = useTranslation();
  const [otherParams, setOtherParams] = useState<Omit<CrmUserParams, 'params' | keyof BasicParams>>(
    {
      status: '',
      role: '',
      certiricateNo: '',
      accountType: '',
      accounts: '',
      vipId: '',
    },
  );

  const { data: tagUserCountList, isLoading: tagUserCountListLoading } = useTagUserCountList();
  const { data: loyaltyPlan } = useCustomerLoyaltyPlan();
  const vipNameMap = useMemo(() => {
    const map = new Map<string, string>();
    (loyaltyPlan?.data?.userVipList || []).forEach(item => map.set(item.id, item.name));
    return map;
  }, [loyaltyPlan]);
  const {
    data: crmUsers,
    isLoading: crmUsersLoading,
    refetch: refetchCrmUser,
  } = useCrmUser(
    {
      pageSize,
      pageNum: pageNum + 1,
      orderByColumn: '',
      params,
      isAsc,
      tags,
      ...otherParams,
    },
    'origin=1',
  );

  const {
    accountScope,
    onChange: onAccountScopeChange,
    resetScope,
  } = useAccountScopeToolbar(setParams, setOtherParams, setPageNum);

  const reset = useCallback(
    (preserveAccountScope = false) => {
      if (!preserveAccountScope) resetScope();
      setParams((prev: CrmUserParams['params']) => ({
        ...(preserveAccountScope ? prev : {}),
        threeCons: '',
        regEndTime: '',
        regStartTime: '',
        fuzzyMobile: '',
        fuzzyEmail: '',
        inviter: '',
        accounts: preserveAccountScope ? prev.accounts : '',
        walletCurrency: [],
      }));
      setOtherParams((prev: Omit<CrmUserParams, 'params' | keyof BasicParams>) => ({
        ...(preserveAccountScope ? prev : {}),
        status: '',
        role: '',
        certiricateNo: '',
        accountType: '',
        accounts: preserveAccountScope ? prev.accounts : '',
        vipId: '',
      }));
      setTags('');
      setPageNum(0);
      setResetKey(k => k + 1);
      formRef.current?.onReset();
    },
    [resetScope],
  );

  const { openTab } = useTabActions();
  const [dialogOpen, setDialogOpen] = useState<DialogType>(null);
  const [id, setId] = useState<string>('');
  const tableRef = useRef<DataTableRef>(null);
  const [selectedRows, setSelectedRows] = useState<CrmUserItem[]>([]);
  const [openBatchWallet, setOpenBatchWallet] = useState(false);
  const [openBatchAccountType, setOpenBatchAccountType] = useState(false);

  const clearSelection = useCallback(() => {
    setSelectedRows([]);
    tableRef.current?.selectionClear?.();
  }, []);

  useEffect(() => {
    clearSelection();
  }, [pageNum, pageSize, params, otherParams, tags, clearSelection]);

  const allColumns = useMemo<CRMColumnDef<CrmUserItem, unknown>[]>(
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
            onCheckedChange={value => table.toggleAllPageRowsSelected(!!value)}
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            className="data-[state=checked]:border-slate-700"
            checked={row.getIsSelected()}
            onCheckedChange={value => row.toggleSelected(!!value)}
            aria-label="Select row"
          />
        ),
        enableSorting: false,
        enableHiding: false,
        label: t('common.select'),
      },
      {
        id: 'No.',
        header: t('CRMAccountPage.Index'),
        cell: ({ row }) => <div>{row.index + 1}</div>,
      },
      {
        id: 'userName',
        header: t('CRMAccountPage.UserName'),
        accessorFn: row => row.userName,
        cell: ({ row }) => {
          const exceedLength = row.original.userName.length > 24;
          const content = exceedLength
            ? row.original.userName.slice(0, 24) + '...'
            : row.original.userName;
          return (
            <div>
              {exceedLength ? (
                <ToolTip
                  maxWidth="500px"
                  content={<div className="break-all">{row.original.userName}</div>}
                >
                  <div>{content}</div>
                </ToolTip>
              ) : (
                <div>{content}</div>
              )}
              <div>{row.original.showId}</div>
            </div>
          );
        },
      },
      {
        id: 'status',
        accessorKey: 'status',
        header: t('table.status'),
        cell: ({ row }) => <StatusCell row={row} />,
      },
      {
        id: 'mobile',
        header: t('CRMAccountPage.Mobile'),
        cell: ({ row }) => (
          <div className="max-w-25 whitespace-pre-wrap">
            <span>{row.original.mzone ? `+${row.original.mzone} ` : ''}</span>
            <span>{row.original.mobile}</span>
          </div>
        ),
      },
      {
        id: 'email',
        accessorKey: 'email',
        header: t('table.email'),
      },
      {
        id: 'accountTypeStr',
        accessorKey: 'accountTypeStr',
        header: t('CRMAccountPage.CRMAccountType'),
      },
      {
        id: 'role',
        accessorKey: 'role',
        header: t('table.role'),
        cell: ({ row }) => <TextEllipsis value={row.original.role} />,
      },
      {
        id: 'walletCurrencies',
        accessorKey: 'walletCurrencies',
        header: t('CRMAccountPage.WalletCurrency'),
        cell: ({ row }) => {
          const currencies = (row.original.walletCurrencies || '')
            .split(',')
            .map(currency => currency.trim())
            .filter(Boolean);
          if (currencies.length === 0) return <div>-</div>;
          const remaining = currencies.slice(3);
          return (
            <div className="flex items-center gap-1">
              {currencies.slice(0, 3).map(currency => (
                <span key={currency} className="border-border rounded-md border p-1">
                  {currency}
                </span>
              ))}
              {remaining.length > 0 && (
                <ToolTip
                  maxWidth="300px"
                  content={<div className="break-all">{remaining.join(', ')}</div>}
                >
                  <span className="border-border rounded-md border p-1">+{remaining.length}</span>
                </ToolTip>
              )}
            </div>
          );
        },
      },
      {
        id: 'crmRebateLevel',
        accessorKey: 'crmRebateLevel',
        header: t('CRMAccountPage.Level'),
        cell: ({ row }) => {
          const crmRebateLevel = row.original.crmRebateLevel;
          return crmRebateLevel ? (
            <div>
              {crmRebateLevel?.levelName}({crmRebateLevel?.level} {t('CRMAccountPage.Level')})
            </div>
          ) : (
            '-'
          );
        },
      },
      {
        id: 'vipId',
        accessorKey: 'vipId',
        header: t('CRMAccountPage.LoyaltyLevel'),
        cell: ({ row }) => {
          const vipId = row.original.vipId;
          return <div>{vipId ? vipNameMap.get(vipId) || '-' : '-'}</div>;
        },
      },
      {
        id: 'tags',
        header: t('CRMAccountPage.TagsName'),
        accessorFn: row => row.tags,
        cell: ({ row }) => {
          const tagsString = row.original.tags || '';
          const tags = tagsString.trim() ? tagsString.split(',') : [];
          const length = tags.length;
          if (length === 0) return <div>-</div>;
          return (
            <div className="flex items-center gap-1">
              {tags.slice(0, 3).map((tag, index) => (
                <span key={index} className="border-border rounded-md border p-1">
                  {tag}
                </span>
              ))}
              <span>{length > 3 ? `+${length - 3}` : ''}</span>
            </div>
          );
        },
      },
      {
        id: 'latestFollowupTime',
        accessorKey: 'latestFollowupTime',
        header: () => {
          return (
            <div className="flex items-center justify-between gap-2">
              <div>{t('CRMAccountPage.LatestFollowupTime')}</div>
              <button
                className="gap-.5 flex cursor-pointer flex-col"
                onClick={() => setIsAsc(isAsc === 'asc' ? 'desc' : 'asc')}
              >
                <ChevronUp className={cn('size-3', isAsc === 'asc' ? '' : 'opacity-50')} />
                <ChevronDown className={cn('size-3', isAsc === 'asc' ? 'opacity-50' : '')} />
              </button>
            </div>
          );
        },
        cell: ({ row }) => {
          const latestFollowupTimeArr = (row.original.latestFollowupTime || '-').split(' ');
          return (
            <div>
              {latestFollowupTimeArr.map((line, index) => (
                <div key={index}>{line}</div>
              ))}
            </div>
          );
        },
      },
      {
        id: 'createTime',
        accessorKey: 'createTime',
        header: t('CRMAccountPage.registerTime'),
        cell: ({ row }) => {
          const createTimeArr = (row.original.createTime || '-').split(' ');
          return (
            <div>
              {createTimeArr.map((line, index) => (
                <div key={index}>{line}</div>
              ))}
            </div>
          );
        },
      },
      {
        id: 'upper',
        header: t('CRMAccountPage.Upper'),
        accessorFn: row => row.nameOne + row.nameTwo,
        cell: ({ row }) => {
          if (!row.original.nameOne && !row.original.nameTwo) return <div>-</div>;
          return (
            <div>
              <div>{`${row.original.nameOne} ${row.original.nameTwo}`}</div>
              <div>{row.original.inviterShowId}</div>
            </div>
          );
        },
      },
      {
        id: 'inviterEmail',
        accessorKey: 'inviterEmail',
        header: t('CRMAccountPage.UpperEmail'),
      },
      {
        id: 'mtone',
        accessorKey: 'mtone',
        header: t('CRMAccountPage.RealAccount'),
        cell: ({ row }) => {
          const account = row.original.mtone || '-';
          return (
            <div className="line-clamp-1 w-22.5 text-ellipsis" title={account}>
              {account}
            </div>
          );
        },
      },
      {
        id: 'mttwo',
        accessorKey: 'mttwo',
        header: t('CRMAccountPage.DemoAccount'),
        cell: ({ row }) => {
          const account = row.original.mttwo || '-';
          return (
            <div className="line-clamp-1 w-22.5 text-ellipsis" title={account}>
              {account}
            </div>
          );
        },
      },
      {
        id: 'operation',
        header: () => {
          return <div className="flex justify-center">{t('common.Operation')}</div>;
        },
        cell: ({ row }) => (
          <div>
            <RrhDropdown
              Trigger={<Ellipsis className="size-4" />}
              dropdownList={[
                { label: t('common.View'), value: 'view' },
                { label: t('common.resetPassword'), value: 'resetPassword' },
                { label: t('common.resetFundPassword'), value: 'resetFundPassword' },
                { label: t('common.delete'), value: 'delete' },
              ]}
              callToAction={action => {
                const rowData = row.original;
                setId(rowData.id);
                switch (action) {
                  case 'view':
                    openTab({
                      path: `/account/crm-accounts/detail?id=${rowData.id}`,
                      title: rowData.userName,
                      key: `/account/crm-accounts/detail?id=${rowData.id}`,
                    });
                    break;
                  case 'resetPassword':
                    setDialogOpen('password');
                    break;
                  case 'resetFundPassword':
                    setDialogOpen('fundPassword');
                    break;
                  case 'delete':
                    setDialogOpen('delete');
                    break;
                  default:
                    break;
                }
              }}
            />
          </div>
        ),
        fixed: 'right',
        size: 50,
      },
    ],
    [t, isAsc, openTab, vipNameMap],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, columnMeta, tableColumns } =
    useColumnVisibility('crm-accounts-table', allColumns);
  const btnsList = useMemo(
    () => [
      {
        label: (
          <RrhButton variant="ghost" className="flex w-full items-center justify-start">
            <FileOutput className="size-4" />
            <span>{t('CRMAccountPage.Export')}</span>
          </RrhButton>
        ),
        value: 'export',
      },

      {
        label: (
          <RrhButton variant="ghost" className="flex w-full items-center justify-start">
            <UserRoundCog className="size-4" />
            <span>{t('CRMAccountPage.SetRolesInBatches')}</span>
          </RrhButton>
        ),
        value: 'setRolesInBatches',
      },
      {
        label: (
          <RrhButton variant="ghost" className="flex w-full items-center justify-start">
            <UserCog className="size-4" />
            <span>{t('CRMAccountPage.BatchSetAccountType')}</span>
          </RrhButton>
        ),
        value: 'setAllAccountType',
      },
      {
        label: (
          <RrhButton variant="ghost" className="flex w-full items-center justify-start">
            <Wallet className="size-4" />
            <span>{t('CRMAccountPage.BatchCreateWallet')}</span>
          </RrhButton>
        ),
        value: 'setAllWallet',
      },
      {
        label: (
          <RrhButton variant="ghost" className="flex w-full items-center justify-start">
            <UsersRound className="size-4" />
            <span>{t('CRMAccountPage.UserStatistics')}</span>
          </RrhButton>
        ),
        value: 'userStatistics',
      },
      {
        label: (
          <RrhButton variant="ghost" className="flex w-full items-center justify-start">
            <Tag className="size-4" />
            <span>{t('CRMAccountPage.LifecycleAndUserTags')}</span>
          </RrhButton>
        ),
        value: 'lifecycleAndUserTags',
      },
    ],
    [t],
  );

  return (
    <div>
      <PageInfo
        title={t('CRMAccountPage.title')}
        desc={t('CRMAccountPage.desc')}
        wrapperCls="-mx-6 px-6 pt-2 pb-4"
      />
      <AccountTags
        userCount={crmUsers?.total || '0'}
        setTags={setTags}
        tagUserCountList={tagUserCountList?.data || []}
        tagUserCountListLoading={tagUserCountListLoading}
      />
      <TableContentWrapper>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <AccountScope value={accountScope} onChange={onAccountScopeChange} />
            <RrhInputWithIcon
              key={resetKey}
              placeholder={t('common.pleaseInput', { field: t('CRMAccountPage.NameOrAccountId') })}
              className="h-9 w-95"
              leftIcon={<Search className="size-4" />}
              onLeftIconClick={value => {
                setParams(prev => ({ ...prev, threeCons: value }));
                setPageNum(0);
              }}
            />
            <RrhDrawer
              headerShow={false}
              asChild
              Trigger={
                <Button variant="ghost" className="size-8">
                  <Funnel className="size-4" />
                </Button>
              }
              responsiveDirection={{
                mobile: 'bottom',
                desktop: 'right',
              }}
              footerShow={false}
            >
              <CRMAccountsForm
                tagsUserList={tagUserCountList?.data || []}
                setParams={setParams}
                setOtherParams={setOtherParams}
                setTags={setTags}
                reset={reset}
                params={params}
                otherParams={otherParams}
              />
            </RrhDrawer>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" className="size-8 cursor-pointer" onClick={() => reset()}>
              <RefreshCcw className="size-3.5" />
            </Button>
            <RrhDropdown
              Trigger={<Ellipsis className="size-4" />}
              dropdownList={btnsList}
              callToAction={action => {
                if (action !== 'setAllWallet' && action !== 'setAllAccountType') return;
                if (selectedRows.length === 0) {
                  toast.error(t('CRMAccountPage.selectAtLeastOneAccount'));
                  return;
                }
                if (action === 'setAllWallet') {
                  setOpenBatchWallet(true);
                } else {
                  setOpenBatchAccountType(true);
                }
              }}
            />

            <ColumnVisibilityButton
              columnMeta={columnMeta}
              visibleColumns={visibleColumns}
              onToggle={toggleColumn}
              onBatchReorder={batchUpdateColumns}
              columns={columns}
            />
            <AddUserDialog onSuccess={refetchCrmUser} />
          </div>
        </div>
        <DataTable
          ref={tableRef}
          columns={tableColumns}
          data={crmUsers?.rows || []}
          pageCount={Math.ceil(+(crmUsers?.total || 0) / pageSize)}
          pageIndex={pageNum}
          pageSize={pageSize}
          onPageChange={setPageNum}
          onPageSizeChange={setPageSize}
          loading={crmUsersLoading}
          onSelectionChange={setSelectedRows}
        />
        <BatchCreateWalletDialog
          open={openBatchWallet}
          setOpen={setOpenBatchWallet}
          rows={selectedRows}
          onSuccess={() => {
            clearSelection();
            refetchCrmUser();
          }}
        />
        <BatchSetAccountTypeDialog
          open={openBatchAccountType}
          setOpen={setOpenBatchAccountType}
          rows={selectedRows}
          onSuccess={() => {
            clearSelection();
            refetchCrmUser();
          }}
        />
        <ResetPassword
          id={id}
          type="password"
          title={t('common.resetPassword')}
          isResetDialogOpen={dialogOpen === 'password'}
          setIsResetDialogOpen={(val: boolean) => {
            if (!val) setDialogOpen(null);
          }}
        />
        <ResetPassword
          id={id}
          type="fundPassword"
          title={t('common.resetFundPassword')}
          isResetDialogOpen={dialogOpen === 'fundPassword'}
          setIsResetDialogOpen={(val: boolean) => {
            if (!val) setDialogOpen(null);
          }}
        />
        {id && (
          <DeleteAccount
            id={id}
            title={t('common.deleteAccount')}
            isResetDialogOpen={dialogOpen === 'delete'}
            setIsResetDialogOpen={(val: boolean) => {
              if (!val) setDialogOpen(null);
            }}
          />
        )}
      </TableContentWrapper>
    </div>
  );
};
