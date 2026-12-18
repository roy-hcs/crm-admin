import { useCallback, useMemo, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Ellipsis, Plus, RefreshCcw } from 'lucide-react';
import { toast } from 'sonner';
import { PageInfo } from '@/components/common/PageInfo';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhTag } from '@/components/common/RrhTag';
import { RrhDeleteAlert } from '@/components/common/RrhDeleteAlert';
import { RrhDropdown } from '@/components/common/RrhDropdown';
import { HasPerm } from '@/components/common/HasPerm';
import { ColumnVisibilityButton } from '@/components/common/ColumnVisibilityButton';
import { CRMColumnDef, DataTable } from '@/components/table';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useColumnVisibility } from '@/hooks/useColumnVisibility';
import { useHasPerm } from '@/hooks/useHasPerm';
import { cn } from '@/lib/utils';
import {
  onboardingFlowQueryKeys,
  useChangeOnboardingFlowStatus,
  useOnboardingFlowList,
  useRemoveOnboardingFlow,
} from '@/api/hooks/setting/onboardingFlow/api';
import type { OnboardingFlowItem } from '@/api/hooks/setting/onboardingFlow/types';
import { parseJsonStringArray } from './helpers';

/** 列表状态开关：受控本地态，接口失败回滚（旧页 toggleStatus 失败时 el.checked = !el.checked） */
function FlowStatusSwitch({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  disabled: boolean;
  onChange: (next: boolean) => Promise<boolean>;
}) {
  const [value, setValue] = useState(checked);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    setValue(checked);
  }, [checked]);
  return (
    <Switch
      className="cursor-pointer bg-white data-[state=checked]:bg-green-500"
      checked={value}
      disabled={disabled || pending}
      onCheckedChange={async next => {
        if (pending) return;
        setPending(true);
        setValue(next);
        try {
          const ok = await onChange(next);
          if (!ok) setValue(!next);
        } finally {
          setPending(false);
        }
      }}
    />
  );
}

/**
 * Onboarding 流程配置列表（fe-n-02）。
 * 旧 RuoYi 页 templates/system/crmOnboardingFlow/crmOnboarding.html 的 SPA 复刻：
 * 列表（默认方案置顶）、新增、启停（默认方案禁改）、编辑 / 删除（默认方案不展示操作）。
 * 菜单挂在「设置 - CRM设置 - Onboarding流程」，SPA 路由 /settings/crm/onboarding-flow。
 */
export const OnboardingFlowPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);

  const canAdd = useHasPerm('system:onboarding:add');
  const canSwitch = useHasPerm('system:onboarding:switch');
  const canEdit = useHasPerm('system:onboarding:edit');
  const canDelete = useHasPerm('system:onboarding:del');

  const { data, isLoading, refetch } = useOnboardingFlowList({
    pageNum: pageNum + 1,
    pageSize,
  });
  const { mutateAsync: changeStatus } = useChangeOnboardingFlowStatus();
  const { mutateAsync: removeFlow } = useRemoveOnboardingFlow();

  const handleStatusChange = useCallback(
    async (flow: OnboardingFlowItem, next: boolean) => {
      try {
        const res = await changeStatus({ id: flow.id, status: next ? 1 : 0 });
        if (res.code !== 0) {
          toast.error(res.msg || t('common.AnErrorOccurred'));
          return false;
        }
        toast.success(t('common.success'));
        // 同步失效详情缓存，避免切完状态再进编辑页拿到旧 status 被覆盖回原值
        void queryClient.invalidateQueries({ queryKey: onboardingFlowQueryKeys.all });
        return true;
      } catch {
        toast.error(t('common.AnErrorOccurred'));
        return false;
      }
    },
    [changeStatus, queryClient, t],
  );

  /** 行操作：多个操作收敛为下拉菜单，仅一个操作时直接展示按钮（与项目其他列表一致） */
  const renderOperate = useCallback(
    (flow: OnboardingFlowItem) => {
      if (flow.isDefault === 1) return null;
      const actions: { key: string; label: string; testId: string; onClick: () => void }[] = [];
      if (canEdit) {
        actions.push({
          key: 'edit',
          label: t('common.Edit'),
          testId: `onboarding-flow-edit-${flow.id}`,
          onClick: () => navigate(`/settings/crm/onboarding-flow/edit/${flow.id}`),
        });
      }
      if (canDelete) {
        actions.push({
          key: 'delete',
          label: t('common.delete'),
          testId: `onboarding-flow-delete-${flow.id}`,
          onClick: () => setDeleteTarget(flow.id),
        });
      }
      if (actions.length === 0) return null;
      if (actions.length === 1) {
        const [action] = actions;
        return (
          <div className="flex justify-center">
            <Button
              type="button"
              variant="link"
              size="sm"
              className={cn(action.key === 'delete' && 'text-red-500')}
              data-testid={action.testId}
              onClick={action.onClick}
            >
              {action.label}
            </Button>
          </div>
        );
      }
      return (
        <div className="flex justify-center">
          <RrhDropdown
            Trigger={
              <span data-testid={`onboarding-flow-operate-${flow.id}`}>
                <Ellipsis className="size-4" />
                <span className="sr-only">{t('common.Operation')}</span>
              </span>
            }
            dropdownList={actions.map(action => ({
              label:
                action.key === 'delete' ? (
                  <span className="text-red-500">{action.label}</span>
                ) : (
                  action.label
                ),
              value: action.key,
            }))}
            callToAction={value => {
              actions.find(action => action.key === value)?.onClick();
            }}
          />
        </div>
      );
    },
    [canEdit, canDelete, navigate, t],
  );

  const allColumns = useMemo<CRMColumnDef<OnboardingFlowItem, unknown>[]>(
    () => [
      {
        id: 'index',
        header: t('onboardingFlowPage.columns.index'),
        cell: ({ row }) => row.index + 1,
        enableSorting: false,
        enableHiding: false,
        size: 60,
        label: t('onboardingFlowPage.columns.index'),
      },
      {
        id: 'flowName',
        header: t('onboardingFlowPage.columns.flowName'),
        accessorFn: row => row.flowName,
        cell: ({ row }) => {
          const flow = row.original;
          const sub = flow.isDefault === 1 ? t('onboardingFlowPage.defaultSub') : flow.flowCode;
          return (
            <div>
              <div className="font-semibold">{flow.flowName || '--'}</div>
              {sub && <div className="text-muted-foreground text-xs">{sub}</div>}
            </div>
          );
        },
        label: t('onboardingFlowPage.columns.flowName'),
      },
      {
        id: 'countryName',
        header: t('onboardingFlowPage.columns.country'),
        cell: ({ row }) => {
          const flow = row.original;
          if (flow.isDefault === 1 || !flow.countryName) {
            return (
              <div className="flex flex-wrap items-center gap-1">
                <RrhTag type="info">{t('onboardingFlowPage.badgeDefault')}</RrhTag>
                <RrhTag type="default">{t('onboardingFlowPage.badgeOtherRegion')}</RrhTag>
              </div>
            );
          }
          const countries = flow.countryName
            .split(',')
            .map(item => item.trim())
            .filter(Boolean);
          return (
            <div className="flex flex-wrap items-center gap-1">
              {countries.map((country, index) => (
                <RrhTag key={`${country}-${index}`} type="default">
                  {country}
                </RrhTag>
              ))}
            </div>
          );
        },
        label: t('onboardingFlowPage.columns.country'),
      },
      {
        id: 'isDefault',
        header: t('onboardingFlowPage.columns.isDefault'),
        cell: ({ row }) => (
          <RrhTag type={row.original.isDefault === 1 ? 'info' : 'default'}>
            {row.original.isDefault === 1
              ? t('onboardingFlowPage.badgeDefault')
              : t('onboardingFlowPage.badgeRegion')}
          </RrhTag>
        ),
        size: 110,
        label: t('onboardingFlowPage.columns.isDefault'),
      },
      {
        id: 'scope',
        header: t('onboardingFlowPage.columns.scope'),
        cell: ({ row }) => {
          const flow = row.original;
          const types = parseJsonStringArray(flow.customerType);
          const typeText =
            types.length > 0
              ? types
                  .map(type =>
                    t(`onboardingFlowPage.customerTypes.${type}`, { defaultValue: type }),
                  )
                  .join('、')
              : '-';
          return (
            <div>
              <div>{typeText}</div>
              <div className="text-muted-foreground text-xs">
                {flow.productType || t('onboardingFlowPage.allProducts')}
              </div>
            </div>
          );
        },
        label: t('onboardingFlowPage.columns.scope'),
      },
      {
        id: 'admissionPath',
        header: t('onboardingFlowPage.columns.path'),
        cell: ({ row }) => {
          const path = row.original.admissionPath;
          if (!path) return '-';
          return t(`onboardingFlowPage.admissionPaths.${path}`, { defaultValue: path });
        },
        label: t('onboardingFlowPage.columns.path'),
      },
      {
        id: 'status',
        header: t('onboardingFlowPage.columns.status'),
        cell: ({ row }) => (
          <FlowStatusSwitch
            checked={row.original.status === 1}
            disabled={row.original.isDefault === 1 || !canSwitch}
            onChange={next => handleStatusChange(row.original, next)}
          />
        ),
        size: 90,
        label: t('onboardingFlowPage.columns.status'),
      },
      {
        id: 'operate',
        header: () => <div className="flex justify-center">{t('common.Operation')}</div>,
        cell: ({ row }) => renderOperate(row.original),
        fixed: 'right',
        size: 80,
        label: t('common.Operation'),
      },
    ],
    [t, canSwitch, handleStatusChange, renderOperate],
  );

  const { visibleColumns, toggleColumn, batchUpdateColumns, columns, tableColumns, columnMeta } =
    useColumnVisibility('onboarding-flow-table', allColumns);

  return (
    <div data-testid="onboarding-flow-screen">
      <PageInfo title={t('onboardingFlowPage.title')} desc={t('onboardingFlowPage.desc')} />
      <TableContentWrapper>
        <div className="mb-3 flex items-center justify-between gap-2">
          <HasPerm perms="system:onboarding:add">
            <RrhButton
              type="button"
              data-testid="onboarding-flow-add-button"
              disabled={!canAdd}
              onClick={() => navigate('/settings/crm/onboarding-flow/create')}
            >
              <Plus className="mr-1 size-4" />
              {t('onboardingFlowPage.addFlow')}
            </RrhButton>
          </HasPerm>
          <div>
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

        <div data-testid="onboarding-flow-list">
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

      <RrhDeleteAlert
        open={deleteTarget !== null}
        setOpen={open => {
          if (!open) setDeleteTarget(null);
        }}
        onSuccess={() => {
          setDeleteTarget(null);
          // 删除的是当前页最后一条且非首页时，回到上一页再刷新
          if (pageNum > 0 && (data?.rows?.length ?? 0) <= 1) {
            setPageNum(pageNum - 1);
          }
          void queryClient.invalidateQueries({ queryKey: onboardingFlowQueryKeys.all });
        }}
        confirmFunction={removeFlow}
        params={deleteTarget ?? 0}
        tipsText={t('onboardingFlowPage.removeConfirm')}
      />
    </div>
  );
};
