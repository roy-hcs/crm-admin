import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { CRMColumnDef, DataTable } from '@/components/table';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDialog } from '@/components/common/RrhDialog';
import { HasPerm } from '@/components/common/HasPerm';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  useBindPermPackage,
  useBoundPermPackages,
  useSearchPermPackages,
  useUnbindPermPackage,
  useUserSpreadAggregate,
  useUserSpreadLinkList,
} from '@/api/hooks/setting/crmUserSpread';
import type { BoundPermPackageItem, UserSpreadLinkRow } from '@/api/hooks/setting/spreadLinkTypes';
import { useRemoveSpreadLink } from '@/api/hooks/setting/spreadLink';
import { SpreadLinkFormDialog } from '@/pages/setting/promotion/spread-links/components/SpreadLinkFormDialog';
import { RemovePersonalLinkDialog } from '@/pages/setting/promotion/spread-links/components/RemovePersonalLinkDialog';

/**
 * CRM 客户详情「推广」tab（P3c 批 5）。
 * 复刻旧 crmUserSpread/manage_spread.html 的 tab 内容（整页模板不迁移，承接为 tab 组件）：
 * - 权限包段：已分配权限包卡片（生效/失效徽标 + direct_bind 解绑）+「权限明细」弹窗
 *   （汇聚权限，C-M6-02 计数口径；聚合数据走 REQ-6，未落地前如实空）+「管理推广权限包」
 *   弹窗（搜索/绑定/解绑，view/assign 权限门控）
 * - 链接段：平台/个人双口径切换 + 关键字/类型筛选 + 链接表格（注册/开户/入金/点击 4 项
 *   统计列随行返回，实时计算）+ 行操作（编辑/删除复用推广链接弹窗组件）
 * 可见性：仅非用户账户（accountType != 1）+ system:crmUser:detail:spread（AgentTabsPage 门控）。
 */
const LINK_TAB_KEYS = ['platform', 'personal'] as const;
type LinkTabKey = (typeof LINK_TAB_KEYS)[number];

/**
 * 名单模式归一：只有明确的 2 才算黑名单，缺省/null/历史脏值都按白名单。
 * 与 `PermPackageDialog.toApplicableMode` 同口径；这里用宽松比较是为了兼容
 * 后端 Map 值被序列化成字符串的极端情况（`Long → String` 是全局配置）。
 */
const isBlacklistMode = (mode?: number | string | null) => String(mode) === '2';

export function CrmUserSpreadPage({ userId }: { userId: string }) {
  const { t } = useTranslation();

  // 权限包段
  const {
    data: boundPackages,
    isLoading: boundLoading,
    refetch: refetchBound,
  } = useBoundPermPackages(userId, { enabled: !!userId });
  // TODO(P3c-REQ-6)：聚合端点落地后改为 { enabled: !!userId }
  useUserSpreadAggregate(userId, { enabled: false });

  // 链接段
  const [linkTab, setLinkTab] = useState<LinkTabKey>('platform');
  const [keyword, setKeyword] = useState('');
  const [linkType, setLinkType] = useState('');
  const [query, setQuery] = useState({ keyword: '', linkType: '' });
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const {
    data: linkRows,
    isLoading: linksLoading,
    refetch: refetchLinks,
  } = useUserSpreadLinkList(
    {
      userId,
      belongType: linkTab === 'platform' ? '0' : '1',
      keyword: query.keyword,
      linkType: query.linkType,
      pageNum: pageNum + 1,
      pageSize,
    },
    { enabled: !!userId },
  );

  // 弹窗
  const [detailOpen, setDetailOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [current, setCurrent] = useState<UserSpreadLinkRow | undefined>(undefined);
  const [removeTarget, setRemoveTarget] = useState<UserSpreadLinkRow | undefined>(undefined);
  const { mutateAsync: removeLink } = useRemoveSpreadLink();

  const search = useCallback(() => {
    setPageNum(0);
    setQuery({ keyword, linkType });
  }, [keyword, linkType]);

  const reset = useCallback(() => {
    setKeyword('');
    setLinkType('');
    setQuery({ keyword: '', linkType: '' });
    setPageNum(0);
  }, []);

  const columns = useMemo<CRMColumnDef<UserSpreadLinkRow, unknown>[]>(
    () => [
      {
        id: 'linkName',
        header: t('crmUserSpreadTab.col.linkName'),
        cell: ({ row }) => row.original.linkName || '-',
      },
      {
        id: 'linkType',
        header: t('crmUserSpreadTab.col.type'),
        cell: ({ row }) =>
          row.original.linkType === 1
            ? t('spreadLinkPage.personal.type.direct')
            : row.original.linkType === 2
              ? t('spreadLinkPage.personal.type.agent')
              : '-',
      },
      {
        id: 'spreadCode',
        header: t('crmUserSpreadTab.col.code'),
        cell: ({ row }) => row.original.spreadCode || '-',
      },
      {
        id: 'stat',
        header: t('crmUserSpreadTab.col.stat'),
        cell: ({ row }) =>
          [
            row.original.userCount ?? 0,
            row.original.accountCount ?? 0,
            row.original.depositCount ?? 0,
          ].join(' / '),
      },
      {
        id: 'operate',
        header: t('crmUserSpreadTab.col.operate'),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            {String(row.original.belongType) === '1' && (
              <HasPerm perms="system:spreadLink:edit">
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  data-testid="spread-tab-edit-button"
                  onClick={() => {
                    setCurrent(row.original);
                    setFormOpen(true);
                  }}
                >
                  {t('spreadLinkPage.other.front.edit')}
                </Button>
              </HasPerm>
            )}
            <Button
              type="button"
              variant="link"
              size="sm"
              data-testid={'spread-tab-copy-' + row.original.id}
              onClick={() => {
                void navigator.clipboard.writeText(String(row.original.url ?? ''));
                toast.success(t('crmUserSpreadTab.copy.success'));
              }}
            >
              {t('crmUserSpreadTab.copy.label')}
            </Button>
            {String(row.original.belongType) === '1' && (
              <HasPerm perms="system:spreadLink:remove">
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  data-testid="spread-tab-delete-button"
                  onClick={() => setRemoveTarget(row.original)}
                >
                  {t('spreadLinkPage.other.front.delete')}
                </Button>
              </HasPerm>
            )}
          </div>
        ),
      },
    ],
    [t],
  );

  const onConfirmPlatformRemove = useCallback(async () => {
    if (!removeTarget) return;
    try {
      await removeLink(String(removeTarget.id));
      toast.success(t('common.success'));
      setRemoveTarget(undefined);
      await refetchLinks();
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  }, [removeTarget, removeLink, refetchLinks, t]);

  return (
    <div data-testid="crm-user-spread-tab" className="space-y-4">
      {/* 权限包段 */}
      <section className="rounded-md border p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">{t('crmUserSpreadTab.perm.package')}</h3>
          <div className="flex items-center gap-2">
            <HasPerm perms="system:spreadPermPackage:view">
              <RrhButton
                type="button"
                variant="outline"
                size="sm"
                data-testid="spread-tab-perm-detail-button"
                onClick={() => setDetailOpen(true)}
              >
                {t('crmUserSpreadTab.perm.detail.title')}
              </RrhButton>
            </HasPerm>
            <HasPerm perms={['system:spreadPermPackage:view', 'system:spreadPermPackage:assign']}>
              <RrhButton
                type="button"
                variant="outline"
                size="sm"
                data-testid="spread-tab-perm-manage-button"
                onClick={() => setManageOpen(true)}
              >
                {t('crmUserSpreadTab.perm.manage.label')}
              </RrhButton>
            </HasPerm>
          </div>
        </div>
        <div className="flex flex-wrap gap-2" data-testid="spread-tab-bound-list">
          {boundLoading && <span className="text-muted-foreground text-sm">...</span>}
          {!boundLoading && (boundPackages?.data ?? []).length === 0 && (
            <span className="text-muted-foreground text-sm">{t('crmUserSpreadTab.perm.none')}</span>
          )}
          {(boundPackages?.data ?? []).map((pkg: BoundPermPackageItem) => (
            <span
              key={pkg.id}
              className={
                pkg.status === 1
                  ? 'flex items-center gap-2 rounded-md border border-emerald-500 bg-emerald-50 px-3 py-1.5 text-sm dark:bg-emerald-950/30'
                  : 'text-muted-foreground flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm'
              }
              data-testid={`spread-tab-bound-${pkg.id}`}
            >
              {pkg.name}
              <span
                className={
                  pkg.status === 1
                    ? 'rounded-full bg-emerald-600 px-2 py-0.5 text-xs text-white'
                    : 'rounded-full bg-gray-400 px-2 py-0.5 text-xs text-white'
                }
              >
                {pkg.status === 1
                  ? t('crmUserSpreadTab.perm.status.enabled')
                  : t('crmUserSpreadTab.perm.status.disabled')}
              </span>
            </span>
          ))}
        </div>
      </section>

      {/* 链接段 */}
      <section className="rounded-md border p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {LINK_TAB_KEYS.map(key => (
            <button
              key={key}
              type="button"
              className={
                linkTab === key
                  ? 'bg-primary text-primary-foreground rounded-md px-3 py-1.5 text-sm'
                  : 'hover:bg-accent rounded-md px-3 py-1.5 text-sm'
              }
              data-testid={`spread-tab-link-tab-${key}`}
              onClick={() => {
                setLinkTab(key);
                setPageNum(0);
                setQuery({ keyword, linkType });
              }}
            >
              {key === 'platform'
                ? t('spreadLinkPage.plateform.link')
                : t('spreadLinkPage.personal.link')}
            </button>
          ))}
          <Input
            className="w-44"
            value={keyword}
            placeholder={t('crmUserSpreadTab.search.placeholder')}
            onChange={event => setKeyword(event.target.value)}
          />
          <select
            aria-label={t('spreadLinkPage.link.type')}
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            value={linkType}
            onChange={event => setLinkType(event.target.value)}
          >
            <option value="">{t('crmUserSpreadTab.type.all')}</option>
            <option value="1">{t('spreadLinkPage.link.type1')}</option>
            <option value="2">{t('spreadLinkPage.link.type2')}</option>
          </select>
          <RrhButton type="button" data-testid="spread-tab-search-button" onClick={search}>
            {t('common.Search')}
          </RrhButton>
          <RrhButton type="button" variant="outline" onClick={reset}>
            {t('common.Reset')}
          </RrhButton>
          <span className="text-muted-foreground ml-auto text-xs">
            {t('crmUserSpreadTab.stat.summary')}
          </span>
        </div>
        <DataTable
          columns={columns}
          data={linkRows?.rows ?? []}
          pageCount={Math.ceil(Number(linkRows?.total ?? 0) / pageSize)}
          pageIndex={pageNum}
          pageSize={pageSize}
          onPageChange={setPageNum}
          onPageSizeChange={setPageSize}
          loading={linksLoading}
        />
      </section>

      {/* 权限明细弹窗（聚合走 REQ-6，未落地前如实展示绑定列表 + 空聚合） */}
      <RrhDialog
        title={t('crmUserSpreadTab.perm.detail.title')}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onCancel={() => setDetailOpen(false)}
        footerShow={false}
        variant="large"
        type="view"
      >
        <PermDetailBody userId={userId} />
      </RrhDialog>

      <PermManageDialog
        userId={userId}
        open={manageOpen}
        setOpen={setManageOpen}
        onBoundChanged={() => void refetchBound()}
      />

      <SpreadLinkFormDialog
        open={formOpen}
        setOpen={setFormOpen}
        mode="edit"
        linkType={
          String(current?.belongType ?? '0') === '1' ? '3' : current?.linkType === 2 ? '2' : '1'
        }
        item={current as never}
        onSuccess={() => void refetchLinks()}
      />

      <RemovePersonalLinkDialog
        target={removeTarget as never}
        migrateOptions={[]}
        open={Boolean(removeTarget && String(removeTarget.belongType) === '1')}
        setOpen={open => !open && setRemoveTarget(undefined)}
        onSuccess={() => void refetchLinks()}
      />
      <RrhDialog
        title={t('common.SystemPrompt')}
        open={Boolean(removeTarget && String(removeTarget.belongType) !== '1')}
        onOpenChange={open => !open && setRemoveTarget(undefined)}
        onCancel={() => setRemoveTarget(undefined)}
        onConfirm={() => void onConfirmPlatformRemove()}
        type="view"
      >
        {t('spreadLinkPage.other.front.delete')} {removeTarget?.linkName ?? ''}？
      </RrhDialog>
    </div>
  );
}

/** 权限明细弹窗体：已分配权限包 + 汇聚权限（REQ-6 落地前聚合区如实空） */
function PermDetailBody({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const { data: boundPackages } = useBoundPermPackages(userId, { enabled: !!userId });
  // TODO(P3c-REQ-6)：聚合数据（servers/leverList/otherPermCount/permItemCount 等）
  useUserSpreadAggregate(userId, { enabled: false });
  const aggregate = undefined as
    | Awaited<ReturnType<typeof useUserSpreadAggregate>>['data']
    | undefined;

  return (
    <div data-testid="spread-tab-perm-detail" className="space-y-3">
      {/* 副标题取聚合计数（REQ-6 落地前 aggregate 为空，不渲染以免误导为 0/0） */}
      {aggregate?.data && (
        <p className="text-muted-foreground text-sm">
          {t('crmUserSpreadTab.perm.detail.subtitle', {
            0: aggregate.data.categoryCount,
            1: aggregate.data.accountTypeKeyCount,
          })}
        </p>
      )}
      <section>
        <p className="mb-2 text-sm font-semibold">{t('crmUserSpreadTab.perm.assigned.title')}</p>
        <div className="flex flex-wrap gap-2">
          {(boundPackages?.data ?? []).map(pkg => (
            <span key={pkg.id} className="rounded-md border px-3 py-1.5 text-sm">
              {pkg.name}
              <span
                className={
                  pkg.status === 1
                    ? 'ml-2 rounded-full bg-emerald-600 px-2 py-0.5 text-xs text-white'
                    : 'ml-2 rounded-full bg-gray-400 px-2 py-0.5 text-xs text-white'
                }
              >
                {pkg.status === 1
                  ? t('crmUserSpreadTab.perm.status.enabled')
                  : t('crmUserSpreadTab.perm.status.disabled')}
              </span>
            </span>
          ))}
          {(boundPackages?.data ?? []).length === 0 && (
            <span className="text-muted-foreground text-sm">{t('crmUserSpreadTab.perm.none')}</span>
          )}
        </div>
      </section>
      <section>
        <p className="mb-2 text-sm font-semibold">{t('crmUserSpreadTab.perm.aggregated.title')}</p>
        <p className="text-muted-foreground text-xs">
          {t('crmUserSpreadTab.perm.aggregated.subtitle')}
        </p>
        {/* TODO(P3c-REQ-6)：servers 卡片 / 杠杆 tag 行 / 其他权限三列 / 推广操作 */}
        {!aggregate && (
          <p className="text-muted-foreground py-4 text-center text-sm">
            {t('spreadLinkPage.platformFormTodo')}
          </p>
        )}
      </section>
    </div>
  );
}

/** 管理推广权限包弹窗：搜索启用包 → 绑定（追加）；direct_bind 行可解绑
 *
 * CAP-31975 黑名单口径（对齐旧 manage_spread.html）：
 * - 搜索行 `applicableMode == 2`（黑名单包）不可快捷分配：追加进「指定用户」等于把人加入
 *   排除名单，与「分配权限」语义相反 → 禁用按钮 + 提示；
 * - 已绑行 `direct_bind && applicable_mode == 2` 不渲染解绑入口，改显提示（解绑等于放开权限）。
 * 两个字段名不同是后端形态决定的：search 返回实体（驼峰 `applicableMode`），
 * bound 返回 `List<Map>`（蛇形 `applicable_mode`）。
 */
function PermManageDialog({
  userId,
  open,
  setOpen,
  onBoundChanged,
}: {
  userId: string;
  open: boolean;
  setOpen: (open: boolean) => void;
  onBoundChanged: () => void;
}) {
  const { t } = useTranslation();
  const [keyword, setKeyword] = useState('');
  const [appliedKeyword, setAppliedKeyword] = useState('');
  const { data: candidates, isFetching } = useSearchPermPackages(appliedKeyword, {
    enabled: open && appliedKeyword.trim().length > 0,
  });
  const { data: boundPackages, refetch: refetchBound } = useBoundPermPackages(userId, {
    enabled: open && !!userId,
  });
  const { mutateAsync: bind, isPending: binding } = useBindPermPackage();
  const { mutateAsync: unbind, isPending: unbinding } = useUnbindPermPackage();

  const onBind = useCallback(
    async (permPackageId: string, applicableMode?: number) => {
      // 兜底：黑名单包即使按钮被绕过也不提交（旧页 addPermPackage 的同样拦截）
      if (isBlacklistMode(applicableMode)) {
        toast.warning(t('crmUserSpreadTab.perm.manage.blacklist.bindHint'));
        return;
      }
      try {
        await bind({ userId, permPackageId });
        toast.success(t('crmUserSpreadTab.perm.manage.bind.success'));
        await refetchBound();
        onBoundChanged();
      } catch {
        toast.error(t('common.AnErrorOccurred'));
      }
    },
    [bind, userId, refetchBound, onBoundChanged, t],
  );

  const onUnbind = useCallback(
    async (permPackageId: string) => {
      try {
        await unbind({ userId, permPackageId });
        toast.success(t('crmUserSpreadTab.perm.manage.unbind.success'));
        await refetchBound();
        onBoundChanged();
      } catch {
        toast.error(t('common.AnErrorOccurred'));
      }
    },
    [unbind, userId, refetchBound, onBoundChanged, t],
  );

  const boundIds = new Set((boundPackages?.data ?? []).map(pkg => pkg.id));

  return (
    <RrhDialog
      title={t('crmUserSpreadTab.perm.manage.title')}
      open={open}
      onOpenChange={setOpen}
      onCancel={() => setOpen(false)}
      footerShow={false}
      variant="middle"
      type="view"
    >
      <div data-testid="spread-tab-perm-manage" className="space-y-3">
        <div className="flex gap-2">
          <Input
            className="flex-1"
            value={keyword}
            placeholder={t('crmUserSpreadTab.perm.manage.search.placeholder')}
            onChange={event => setKeyword(event.target.value)}
          />
          <RrhButton
            type="button"
            onClick={() => setAppliedKeyword(keyword.trim())}
            data-testid="spread-tab-perm-search-button"
          >
            {t('common.Search')}
          </RrhButton>
        </div>
        <div className="max-h-56 overflow-y-auto" data-testid="spread-tab-perm-candidates">
          {isFetching && <p className="text-muted-foreground text-sm">...</p>}
          {!isFetching && appliedKeyword && (candidates?.data ?? []).length === 0 && (
            <p className="text-muted-foreground text-sm">
              {t('crmUserSpreadTab.perm.manage.search.empty')}
            </p>
          )}
          {(candidates?.data ?? []).map(pkg => {
            const alreadyBound = boundIds.has(pkg.id);
            const blacklist = isBlacklistMode(pkg.applicableMode);
            return (
              <div
                key={pkg.id}
                className={
                  blacklist
                    ? 'text-muted-foreground flex items-center justify-between rounded-md px-2 py-1.5 text-sm'
                    : 'hover:bg-accent/40 flex items-center justify-between rounded-md px-2 py-1.5 text-sm'
                }
                data-testid={`spread-tab-perm-candidate-${pkg.id}`}
                title={blacklist ? t('crmUserSpreadTab.perm.manage.blacklist.bindHint') : undefined}
              >
                <span>
                  {pkg.name}
                  <span className="text-muted-foreground ml-2 text-xs">{pkg.code}</span>
                  {blacklist && (
                    <span
                      className="ml-2 text-xs text-amber-600"
                      data-testid={`spread-tab-perm-blacklist-hint-${pkg.id}`}
                    >
                      {t('crmUserSpreadTab.perm.manage.blacklist.bindHint')}
                    </span>
                  )}
                </span>
                <RrhButton
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={alreadyBound || binding || blacklist}
                  onClick={() => void onBind(pkg.id, pkg.applicableMode)}
                  data-testid={`spread-tab-perm-bind-${pkg.id}`}
                >
                  {alreadyBound
                    ? t('crmUserSpreadTab.perm.manage.status.normal')
                    : t('crmUserSpreadTab.perm.manage.add.btn')}
                </RrhButton>
              </div>
            );
          })}
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">
            {t('crmUserSpreadTab.perm.manage.unbind.label')}
          </p>
          <p className="text-muted-foreground mb-2 text-xs">
            {t('crmUserSpreadTab.perm.manage.indirect.hint')}
          </p>
          <div className="space-y-1" data-testid="spread-tab-perm-bound-rows">
            {(boundPackages?.data ?? []).map(pkg => (
              <div
                key={pkg.id}
                className="flex items-center justify-between rounded-md border px-2 py-1.5 text-sm"
              >
                <span>
                  {pkg.name}
                  {pkg.direct_bind && pkg.bind_operator && (
                    <span className="text-muted-foreground ml-2 text-xs">
                      {pkg.bind_operator} · {pkg.bind_time ?? ''}
                    </span>
                  )}
                  {pkg.direct_bind && isBlacklistMode(pkg.applicable_mode) && (
                    <span
                      className="ml-2 text-xs text-amber-600"
                      data-testid={`spread-tab-perm-blacklist-unbind-hint-${pkg.id}`}
                    >
                      {t('crmUserSpreadTab.perm.manage.blacklist.unbindHint')}
                    </span>
                  )}
                </span>
                {pkg.direct_bind && !isBlacklistMode(pkg.applicable_mode) ? (
                  <RrhButton
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={unbinding}
                    onClick={() => void onUnbind(pkg.id)}
                    data-testid={`spread-tab-perm-unbind-${pkg.id}`}
                  >
                    {t('crmUserSpreadTab.perm.manage.unbind.label')}
                  </RrhButton>
                ) : (
                  <span className="text-muted-foreground text-xs">
                    {pkg.direct_bind
                      ? t('crmUserSpreadTab.perm.manage.blacklist.unbindHint')
                      : t('crmUserSpreadTab.perm.manage.select.hint')}
                  </span>
                )}
              </div>
            ))}
            {(boundPackages?.data ?? []).length === 0 && (
              <p className="text-muted-foreground text-sm">
                {t('crmUserSpreadTab.perm.manage.empty')}
              </p>
            )}
          </div>
        </div>
      </div>
    </RrhDialog>
  );
}
