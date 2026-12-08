import { useMemo, useRef, useState } from 'react';
import { AccountScope, useAccountScopeToolbar } from '@/components/common/AccountScope';
import { RrhDrawer } from '@/components/common/RrhDrawer';
import {
  CrmDealAccountListItem,
  useCrmDealAccountList,
  useGetDealAccountGroupList,
} from '@/api/hooks/account';
import { Funnel, Search, RefreshCcw, Ellipsis } from 'lucide-react';
import { RrhInputWithIcon } from '@/components/RrhInputWithIcon';
import { useTranslation } from 'react-i18next';
import { RrhButton } from '@/components/common/RrhButton';
import { CrmDealAccountListParams } from '@/api/hooks/account';
import { BasicParams } from '@/api/types';
import { CRMColumnDef, DataTable, DataTableRef } from '@/components/table';
import { RrhDropdown } from '@/components/common/RrhDropdown';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { PageInfo } from '@/components/common/PageInfo';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { Checkbox } from '@/components/ui/checkbox';
import { SetBrokerDialog } from './components/SetBrokerDialog';
import { ResetPasswordDialog } from './components/ResetPasswordDialog';
import { DeleteAccountDialog } from './components/DeleteAccountDialog';

import { TradingAccountsForm } from './components/TradingAccountsForm';
import { useInitServerId } from '@/hooks/useInitServerId';
import { toast } from 'sonner';
import { SetOrderAsyncDialog } from './components/SetOrderAsyncDialog';
import { BalanceAdjustDialog } from './components/BalanceAdjustDialog';
import { SetAccountGroupDialog } from './components/SetAccountGroupDialog';
import { AddAccountDialog } from './components/AddAccountDialog';
import { SetAccountBelongDialog } from './components/SetAccountBelongDialog';
import { useTabActions } from '@/hooks/useTabActions';

export function TradingAccountsPage() {
  const { t } = useTranslation();
  const tableRef = useRef<DataTableRef>(null);
  const { serverId, setServerId, server, serverLoading } = useInitServerId();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [resetKey, setResetKey] = useState(0);

  const [params, setParams] = useState<CrmDealAccountListParams['params']>({
    regStartTime: '',
    regEndTime: '',
    fuzzyAccount: '',
    fuzzyName: '',
    accounts: '',
    threeCons: '',
  });
  const [otherParams, setOtherParams] = useState<
    Omit<CrmDealAccountListParams, 'params' | keyof BasicParams>
  >({
    serverGroupList: '',
    accounts: '',
    accountGroupList: '',
  });

  const { openTab } = useTabActions();

  const {
    data: data,
    isLoading: dataLoading,
    refetch: refetch,
  } = useCrmDealAccountList(
    {
      pageSize,
      pageNum: pageNum + 1,
      orderByColumn: '',
      isAsc: 'asc',
      server: serverId,
      ...otherParams,
      params,
    },
    { enabled: Boolean(serverId) },
  );

  const { data: dealAccountGroupRes } = useGetDealAccountGroupList(); // 账户组数据 表单 弹窗都有使用

  const dealAccountGroup = useMemo(() => {
    return (
      dealAccountGroupRes?.map(item => ({
        label: item.name,
        value: item.id,
      })) || []
    );
  }, [dealAccountGroupRes]);

  const [isResetPasswordDialogOpen, setIsResetPasswordDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [info, setInfo] = useState<CrmDealAccountListItem | null>(null);

  const {
    accountScope,
    onChange: onAccountScopeChange,
    resetScope,
  } = useAccountScopeToolbar(setParams, setOtherParams, setPageNum);

  const reset = (preserveAccountScope = false) => {
    if (!preserveAccountScope) resetScope();
    setParams(prev => ({
      ...(preserveAccountScope ? prev : {}),

      regStartTime: '',
      regEndTime: '',
      fuzzyAccount: '',
      fuzzyName: '',
      accounts: preserveAccountScope ? prev.accounts : '',
      threeCons: '',
    }));
    setOtherParams(prev => ({
      ...(preserveAccountScope ? prev : {}),

      serverGroupList: '',
      accounts: preserveAccountScope ? prev.accounts : '',
      accountGroupList: '',
    }));
    setResetKey(k => k + 1);
    setPageNum(0);
    setPageSize(10);
  };
  const allColumns = useMemo<CRMColumnDef<CrmDealAccountListItem, unknown>[]>(
    () => [
      {
        id: 'select',
        label: t('table.select'),
        header: ({ table }) => (
          <Checkbox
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
            checked={row.getIsSelected()}
            onCheckedChange={value => row.toggleSelected(!!value)}
            aria-label="Select row"
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
      {
        id: 'No.',
        size: 50,
        header: t('overview.Index'),
        cell: ({ row }) => <div>{row.index + 1}</div>,
      },
      {
        id: 'name',
        header: t('tradingAccountTransactions.name'),
        accessorFn: row => row.name || '-',
      },
      {
        id: 'account',
        header: t('tradingAccountTransactions.login'),
        cell: ({ row }) => {
          return (
            <div>
              {row.original.account +
                ' ' +
                (row.original.serviceProperty === 1 ? t('common.live') : t('common.demo'))}
            </div>
          );
        },
      },
      {
        id: 'accountTypeName',
        header: t('common.accountType'),
        accessorFn: row => row.accountTypeName || '-',
      },
      {
        id: 'server',
        header: t('common.server'),
        accessorFn: row => row.serverName || '-',
      },
      {
        id: 'userName',
        header: t('tradingAccountDataStats.username'),
        cell: ({ row }) => {
          if (row.original.userId == null || row.original.params?.aspShowId == null) {
            return '-';
          }
          const aspName = String(row.original.params['aspName'] || '');
          const aspShowId = String(row.original.params['aspShowId'] || '');
          return (
            <div>
              <div>{aspName}</div>
              <div>{aspShowId}</div>
            </div>
          );
        },
        /** 缺少弹窗功能
       *  if (null == row.userId || undefined == row.userId || undefined == row.params["aspShowId"] || null == row.params["aspShowId"]) {
                            return '-';
                        } else {
                            var actions = [];
                            actions.push('<a class="" onclick="$.modal.openTab(\'' + row.params["aspName"].replaceAll("'", "\\'") + '\',\'' + userPrefix + '/manage/1/' + row.userId + '\')"> ' + '<div>' + row.params["aspName"] + '</div><div>' + row.params["aspShowId"] + '</div></a> ');
                            return actions.join('');
                        }
       */
      },
      {
        id: 'roleName',
        header: t('table.role'),
        accessorFn: row => row.roleName || '-',
      },
      {
        id: 'serverName',
        header: t('table.directAgent'),
        cell: ({ row }) => {
          if (row.original.directBroker == null || row.original.params?.brokerShowId == null) {
            return '-';
          }
          const brokerName = String(row.original.params['brokerName'] || '');
          const brokerShowId = String(row.original.params['brokerShowId'] || '');
          return (
            <div>
              <div>{brokerName}</div>
              <div>{brokerShowId}</div>
            </div>
          );
        },
        /** 缺少弹窗功能
       *  if (null == row.directBroker || undefined == row.directBroker || undefined == row.params["brokerShowId"] || null == row.params["brokerShowId"]) {
                            return '-';
                        } else {
                            var actions = [];
                            actions.push('<a class="" onclick="$.modal.openTab(\'' + row.params["brokerName"].replaceAll("'", "\\'") + '\',\'' + userPrefix + '/manage/1/' + row.directBroker + '\')"> ' + '<div>' + row.params["brokerName"] + '</div><div>' + row.params["brokerShowId"] + '</div></a> ');
                            return actions.join('');
                        }
       */
      },
      {
        id: 'accountGroupName',
        header: t('table.accountGroup'),
        accessorFn: row => row.accountGroupName || '-',
      },
      {
        id: 'serverGroup',
        header: t('table.groups'),
        accessorFn: row => row.serverGroup || '-',
      },
      {
        id: 'lever',
        header: t('common.level'),
        accessorFn: row => row.lever || '-',
      },
      {
        id: 'balance',
        header: t('table.balance'),
        accessorFn: row => row.balance || '-',
      },
      {
        id: 'netWorth',
        header: t('home.Net'),
        accessorFn: row => row.netWorth || '-',
      },
      {
        id: 'creditAmount',
        header: t('table.creditAmount'),
        accessorFn: row => row.creditAmount || '-',
      },
      {
        id: 'registerTimeStr',
        header: t('CRMAccountPage.registerTime'),
        accessorFn: row => row.registerTimeStr || '-',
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
                {
                  label: t('common.resetPassword'),
                  value: 'resetPassword',
                },
                { label: t('common.delete'), value: 'delete' },
              ]}
              callToAction={action => {
                switch (action) {
                  case 'view': {
                    const url = `/account/trading-accounts/detail?id=${row.original.id}&serviceType=${row.original.serviceType}`;
                    openTab({
                      key: url,
                      title: t('trading.tradingAccountDetail'),
                      path: url,
                    });
                    break;
                  }
                  case 'resetPassword':
                    setInfo(row.original);
                    setIsResetPasswordDialogOpen(true);
                    break;
                  case 'delete':
                    setInfo(row.original);
                    setIsDeleteDialogOpen(true);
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
    [t, openTab, setInfo, setIsResetPasswordDialogOpen, setIsDeleteDialogOpen],
  );
  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('trading-accounts-table', allColumns);

  const [ids, setIds] = useState<string[]>([]);
  const [accounts, setAccounts] = useState<string[]>([]);
  type DialogKey =
    | 'broker'
    | 'orderAsync'
    | 'balanceAdjust'
    | 'accountGroup'
    | 'accountBelong'
    | null;
  const [openDialog, setOpenDialog] = useState<DialogKey>(null);

  const onSuccess = () => {
    setIds([]);
    tableRef.current?.selectionClear?.();
    refetch();
  };

  const onSelectionChange = (its: CrmDealAccountListItem[]) => {
    const ids = its.filter(i => i.id).map(j => j.id || '');
    const accounts = its.filter(i => i.account).map(j => j.account || '');
    setIds(ids);
    setAccounts(accounts);
  };

  return (
    <div>
      <PageInfo title={t('tradingAccounts.title')} />
      <TableContentWrapper>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <AccountScope value={accountScope} onChange={onAccountScopeChange} server={serverId} />
            <RrhInputWithIcon
              key={resetKey}
              placeholder={t('common.pleaseInput', {
                field: t('tradingAccountTransactions.login'),
              })}
              className="h-9"
              leftIcon={<Search className="size-4 cursor-pointer" />}
              onLeftIconClick={e => {
                setParams(prev => ({ ...prev, fuzzyAccount: e }));
                setPageNum(0);
              }}
            />
          </div>
          <div className="flex items-center gap-2">
            <RrhButton variant="ghost" className="size-8 cursor-pointer" onClick={() => reset()}>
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
                <RrhButton variant="ghost" className="size-8">
                  <Funnel />
                </RrhButton>
              }
            >
              <TradingAccountsForm
                setParams={setParams}
                setOtherParams={setOtherParams}
                setServerId={setServerId}
                serverOptions={server?.rows || []}
                initialServerId={serverId}
                loading={dataLoading || serverLoading}
                reset={reset}
                params={params}
                otherParams={otherParams}
                dealAccountGroup={dealAccountGroup}
              />
            </RrhDrawer>
            <RrhDropdown
              Trigger={<Ellipsis className="size-4" />}
              dropdownList={[
                { label: t('tradingAccountTransactions.batchSetAgents'), value: 'broker' },
                { label: t('tradingAccountTransactions.batchOrderAsync'), value: 'orderAsync' },
                { label: t('tradingAccountTransactions.balanceAdjust'), value: 'balanceAdjust' },
                {
                  label: t('tradingAccountTransactions.batchSetAccountGroup'),
                  value: 'accountGroup',
                },
                {
                  label: t('tradingAccountTransactions.batchSetAccountBelong'),
                  value: 'accountBelong',
                },
              ]}
              callToAction={action => {
                if (ids && ids?.length === 0) {
                  toast.error(t('tradingAccountTransactions.atLeastOneAccount'));
                  return;
                }
                setOpenDialog(action as DialogKey);
              }}
            />
            <ColumnVisibilityButton
              columnMeta={columnMeta}
              visibleColumns={visibleColumns}
              onToggle={toggleColumn}
              onBatchReorder={batchUpdateColumns}
              columns={columns}
            />
            <AddAccountDialog onSuccess={refetch} dealAccountGroup={dealAccountGroup} />
          </div>
        </div>
        <DataTable
          ref={tableRef}
          columns={tableColumns}
          data={data?.rows || []}
          pageCount={Math.ceil(+(data?.total || 0) / pageSize)}
          pageIndex={pageNum}
          pageSize={pageSize}
          onPageChange={setPageNum}
          onPageSizeChange={setPageSize}
          loading={dataLoading || serverLoading}
          onSelectionChange={onSelectionChange}
        />
        <ResetPasswordDialog
          info={info}
          title={t('common.resetPassword')}
          open={isResetPasswordDialogOpen}
          setOpen={setIsResetPasswordDialogOpen}
        />
        {info?.id && (
          <DeleteAccountDialog
            id={info?.id}
            title={t('common.deleteAccount')}
            open={isDeleteDialogOpen}
            setOpen={setIsDeleteDialogOpen}
          />
        )}
        <SetBrokerDialog
          onSuccess={onSuccess}
          ids={ids}
          open={openDialog === 'broker'}
          setOpen={val => (val ? setOpenDialog('broker') : setOpenDialog(null))}
        />
        <SetOrderAsyncDialog
          open={openDialog === 'orderAsync'}
          setOpen={val => (val ? setOpenDialog('orderAsync') : setOpenDialog(null))}
          onSuccess={onSuccess}
          accounts={accounts}
          serverId={serverId}
        />
        <BalanceAdjustDialog
          open={openDialog === 'balanceAdjust'}
          setOpen={val => (val ? setOpenDialog('balanceAdjust') : setOpenDialog(null))}
          onSuccess={onSuccess}
          accounts={accounts}
          serverId={serverId}
        />
        <SetAccountGroupDialog
          open={openDialog === 'accountGroup'}
          setOpen={val => (val ? setOpenDialog('accountGroup') : setOpenDialog(null))}
          onSuccess={onSuccess}
          ids={ids}
          dealAccountGroup={dealAccountGroup}
        />
        <SetAccountBelongDialog
          open={openDialog === 'accountBelong'}
          setOpen={val => (val ? setOpenDialog('accountBelong') : setOpenDialog(null))}
          onSuccess={onSuccess}
          ids={ids}
        />
      </TableContentWrapper>
    </div>
  );
}
