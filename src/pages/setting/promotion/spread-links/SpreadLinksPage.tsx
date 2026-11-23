import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { CRMColumnDef, DataTable } from '@/components/table';
import { PageInfo } from '@/components/common/PageInfo';
import { TableContentWrapper } from '@/components/common/TableContentWrapper';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDialog } from '@/components/common/RrhDialog';
import { HasPerm } from '@/components/common/HasPerm';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  useRemoveSpreadLink,
  useSetShowPromoteLink,
  useShowPromoteLinkConfig,
  useSpreadLinkList,
} from '@/api/hooks/setting/spreadLink';
import type { SpreadLinkItem } from '@/api/hooks/setting/spreadLinkTypes';
import {
  SpreadLinkFormDialog,
  type SpreadLinkFormLinkType,
} from './components/SpreadLinkFormDialog';
import { RemovePersonalLinkDialog } from './components/RemovePersonalLinkDialog';
import { SetOpenAccountDialog } from './components/SetOpenAccountDialog';
import { PreferenceDialog } from './components/PreferenceDialog';
import { UserSearchPicker } from './components/UserSearchPicker';
import type { SpreadLinkUserOption } from '@/api/hooks/setting/spreadLink';

/**
 * 推广链接（P3c 批 3）——旧 RuoYi 页 `templates/system/spreadLink/spreadLink.html` 的 SPA 复刻：
 * 平台链接/个人链接双 tab（belongType 0/1，切换联动搜索字段与列显隐）、搜索 6 字段、
 * 工具栏（新增平台链接[直客/代理]、新增个人链接、开户限制设置、权限包管理入口、
 * 偏好设置、首页显示推广链接开关）、列表 12 列、行操作（编辑/删除，个人链接删除走
 * 来源迁移弹窗）。
 * 交互口径：功能语义 1:1，组件用仓内 Tabs/DataTable/Popover 等原语（P3c 任务卡样式基准节）。
 */
const TAB_KEYS = ['platform', 'personal'] as const;
type TabKey = (typeof TAB_KEYS)[number];

export const SpreadLinksPage = () => {
  const { t } = useTranslation();
  const [tab, setTab] = useState<TabKey>('platform');
  const belongType = tab === 'platform' ? '0' : '1';

  // 搜索（编辑中）与已提交查询（search 时才生效，对齐旧页 $.table.search）
  const [linkName, setLinkName] = useState('');
  const [spreadCode, setSpreadCode] = useState('');
  const [channel, setChannel] = useState('');
  const [linkType, setLinkType] = useState('');
  const [owner, setOwner] = useState<SpreadLinkUserOption | null>(null);
  const [accountScope, setAccountScope] = useState<SpreadLinkUserOption | null>(null);
  const [drirectFlag, setDrirectFlag] = useState('a');
  const [query, setQuery] = useState({
    linkName: '',
    spreadCode: '',
    channel: '',
    linkType: '',
    userId: '',
    accounts: '',
    drirectFlag: 'a',
  });

  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  // 弹窗
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'add' | 'edit'>('add');
  const [formLinkType, setFormLinkType] = useState<SpreadLinkFormLinkType>('1');
  const [current, setCurrent] = useState<SpreadLinkItem | undefined>(undefined);
  const [removeTarget, setRemoveTarget] = useState<SpreadLinkItem | undefined>(undefined);
  const [openAccountOpen, setOpenAccountOpen] = useState(false);
  const [preferenceOpen, setPreferenceOpen] = useState(false);

  const { data, isLoading, refetch } = useSpreadLinkList(
    {
      pageNum: pageNum + 1,
      pageSize,
      belongType,
      linkName: query.linkName,
      spreadCode: query.spreadCode,
      channel: query.channel,
      linkType: query.linkType,
      userId: query.userId,
      accounts: query.accounts,
      drirectFlag: query.drirectFlag,
    },
    { enabled: true },
  );

  const { data: showPromoteLinkRaw, refetch: refetchShowPromote } = useShowPromoteLinkConfig();
  const showPromoteLink = showPromoteLinkRaw === '1';
  const { mutateAsync: setShowPromote } = useSetShowPromoteLink();
  const { mutateAsync: remove } = useRemoveSpreadLink();

  const search = useCallback(() => {
    setPageNum(0);
    setQuery({
      linkName,
      spreadCode,
      channel,
      linkType,
      userId: owner?.id ?? '',
      accounts: accountScope?.id ?? '',
      drirectFlag,
    });
  }, [linkName, spreadCode, channel, linkType, owner, accountScope, drirectFlag]);

  /** 旧页 resetSearchForm()：清空条件保留当前 tab，回到第一页 */
  const reset = useCallback(() => {
    setLinkName('');
    setSpreadCode('');
    setChannel('');
    setLinkType('');
    setOwner(null);
    setAccountScope(null);
    setDrirectFlag('a');
    setQuery({
      linkName: '',
      spreadCode: '',
      channel: '',
      linkType: '',
      userId: '',
      accounts: '',
      drirectFlag: 'a',
    });
    setPageNum(0);
    setPageSize(10);
  }, []);

  const onToggleShowPromote = useCallback(
    async (checked: boolean) => {
      try {
        await setShowPromote(checked ? '1' : '0');
        toast.success(t('common.success'));
        await refetchShowPromote();
      } catch {
        toast.error(t('common.AnErrorOccurred'));
      }
    },
    [setShowPromote, refetchShowPromote, t],
  );

  const openAddPlatform = useCallback((type: '1' | '2') => {
    setCurrent(undefined);
    setFormMode('add');
    setFormLinkType(type);
    setFormOpen(true);
  }, []);

  const openAddPersonal = useCallback(() => {
    setCurrent(undefined);
    setFormMode('add');
    setFormLinkType('3');
    setFormOpen(true);
  }, []);

  const openEdit = useCallback((item: SpreadLinkItem) => {
    setCurrent(item);
    setFormMode('edit');
    setFormLinkType(String(item.belongType) === '1' ? '3' : item.linkType === 2 ? '2' : '1');
    setFormOpen(true);
  }, []);

  const onConfirmPlatformRemove = useCallback(
    async (target: SpreadLinkItem) => {
      try {
        await remove(target.id);
        toast.success(t('common.success'));
        setRemoveTarget(undefined);
        await refetch();
      } catch {
        toast.error(t('common.AnErrorOccurred'));
      }
    },
    [remove, refetch, t],
  );

  const columns = useMemo<CRMColumnDef<SpreadLinkItem, unknown>[]>(
    () => [
      {
        id: 'index',
        header: t('spreadLinkPage.other.front.id'),
        // 每页从 1 重新计数，对齐旧页 bootstrap-table formatter（index 为页内行号）
        cell: ({ row }) => row.index + 1,
      },
      {
        id: 'linkName',
        header: t('spreadLinkPage.promoteLink.c'),
        cell: ({ row }) => row.original.linkName || '-',
      },
      {
        id: 'linkType',
        header: t('spreadLinkPage.link.type'),
        cell: ({ row }) =>
          row.original.linkType === 1
            ? t('spreadLinkPage.link.type1')
            : row.original.linkType === 2
              ? t('spreadLinkPage.link.type2')
              : '-',
      },
      {
        id: 'linkAddr',
        header: t('spreadLinkPage.promoteLinkGroup.f'),
        cell: ({ row }) => (
          <span className="block max-w-96 truncate" title={row.original.linkAddr}>
            {row.original.linkAddr || '-'}
          </span>
        ),
      },
      {
        id: 'spreadCode',
        header: t('spreadLinkPage.promoteLink.d'),
        cell: ({ row }) => row.original.spreadCode || '-',
      },
      {
        id: 'channel',
        header: t('spreadLinkPage.promoteLink.e'),
        cell: ({ row }) => row.original.channel || '-',
      },
      ...(tab === 'platform'
        ? [
            {
              id: 'sort',
              header: t('spreadLinkPage.other.common.sort'),
              cell: ({ row }: { row: { original: SpreadLinkItem } }) => row.original.sort ?? '-',
            },
            {
              id: 'visibleRange',
              header: t('spreadLinkPage.visible.range.label'),
              cell: ({ row }: { row: { original: SpreadLinkItem } }) => {
                const range = row.original.visibleRange;
                if (range === 1) return t('spreadLinkPage.visible.range1');
                if (range === 2) return t('spreadLinkPage.visible.range2');
                if (range === 3) return t('spreadLinkPage.visible.range3');
                if (range === 4) return t('spreadLinkPage.other.common.DESIGNATED_USER_RANG');
                return '-';
              },
            } satisfies CRMColumnDef<SpreadLinkItem, unknown>,
          ]
        : [
            {
              id: 'userName',
              header: t('spreadLinkPage.belong.account'),
              cell: ({ row }: { row: { original: SpreadLinkItem } }) =>
                row.original.userName ? (
                  <Link
                    className="text-primary hover:underline"
                    to={`/account/crm-accounts/detail?id=${row.original.userId ?? ''}`}
                  >
                    <div>{row.original.userName}</div>
                    <div className="text-muted-foreground text-xs">{row.original.showId}</div>
                  </Link>
                ) : (
                  '-'
                ),
            } satisfies CRMColumnDef<SpreadLinkItem, unknown>,
          ]),
      {
        id: 'createByName',
        header: t('spreadLinkPage.other.common.CREATOR'),
        cell: ({ row }) => row.original.createByName || '-',
      },
      {
        id: 'modifyTime',
        header: t('spreadLinkPage.other.front.operate.time'),
        cell: ({ row }) => row.original.modifyTime || row.original.createTime || '-',
      },
      {
        id: 'operate',
        header: t('spreadLinkPage.other.front.operate.label'),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <HasPerm perms="system:spreadLink:edit">
              <Button
                type="button"
                variant="link"
                size="sm"
                data-testid="spread-link-edit-button"
                onClick={() => openEdit(row.original)}
              >
                {t('spreadLinkPage.other.front.edit')}
              </Button>
            </HasPerm>
            <HasPerm perms="system:spreadLink:remove">
              <Button
                type="button"
                variant="link"
                size="sm"
                data-testid="spread-link-delete-button"
                onClick={() => setRemoveTarget(row.original)}
              >
                {t('spreadLinkPage.other.front.delete')}
              </Button>
            </HasPerm>
          </div>
        ),
      },
    ],
    [openEdit, tab, t],
  );

  return (
    <div data-testid="spread-link-screen">
      <PageInfo title={t('spreadLinkPage.plateform.link')} />
      <div className="mb-2 flex gap-2" role="tablist" data-testid="spread-link-tabs">
        {TAB_KEYS.map(key => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={
              tab === key
                ? 'bg-primary text-primary-foreground rounded-md px-3 py-1.5 text-sm'
                : 'hover:bg-accent rounded-md px-3 py-1.5 text-sm'
            }
            data-testid={`spread-link-tab-${key}`}
            onClick={() => {
              setTab(key);
              // 对齐旧页切 tab 即重置条件并回第一页（belongType 切换后列表口径不同）
              setPageNum(0);
              setQuery({
                linkName: '',
                spreadCode: '',
                channel: '',
                linkType: '',
                userId: '',
                accounts: '',
                drirectFlag: 'a',
              });
              setLinkName('');
              setSpreadCode('');
              setChannel('');
              setLinkType('');
              setOwner(null);
              setAccountScope(null);
            }}
          >
            {key === 'platform'
              ? t('spreadLinkPage.plateform.link')
              : t('spreadLinkPage.personal.link')}
          </button>
        ))}
      </div>
      <TableContentWrapper>
        <p className="text-muted-foreground mb-3 text-sm">
          {tab === 'platform'
            ? t('spreadLinkPage.plateform.description')
            : t('spreadLinkPage.personal.description')}
        </p>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Input
            className="w-44"
            value={linkName}
            placeholder={t('spreadLinkPage.other.placeholder.front.promote.link.c.tip')}
            onChange={event => setLinkName(event.target.value)}
          />
          <Input
            className="w-44"
            value={spreadCode}
            placeholder={t('spreadLinkPage.other.placeholder.front.promote.link.d.tip')}
            onChange={event => setSpreadCode(event.target.value)}
          />
          <Input
            className="w-44"
            value={channel}
            placeholder={t('spreadLinkPage.other.placeholder.front.promote.link.e.tip')}
            onChange={event => setChannel(event.target.value)}
          />
          <select
            aria-label={t('spreadLinkPage.link.type')}
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            value={linkType}
            onChange={event => setLinkType(event.target.value)}
          >
            <option value="">{t('common.select')}</option>
            <option value="1">{t('spreadLinkPage.link.type1')}</option>
            <option value="2">{t('spreadLinkPage.link.type2')}</option>
          </select>
          {tab === 'personal' && (
            <>
              <UserSearchPicker
                value={owner}
                onChange={setOwner}
                placeholder={t('spreadLinkPage.ownership')}
                testId="spread-link-owner-picker"
                className="h-9"
              />
              <UserSearchPicker
                value={accountScope}
                onChange={setAccountScope}
                placeholder={t('spreadLinkPage.other.common.accountGroup.q')}
                testId="spread-link-account-scope-picker"
                className="h-9"
              />
              <select
                aria-label={t('spreadLinkPage.other.front.user.sub.client')}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm"
                value={drirectFlag}
                onChange={event => setDrirectFlag(event.target.value)}
              >
                <option value="a">{t('spreadLinkPage.other.front.user.sub.client')}</option>
                <option value="d">{t('spreadLinkPage.other.front.user.direct.client')}</option>
              </select>
            </>
          )}
          <RrhButton type="button" data-testid="spread-link-search-button" onClick={search}>
            {t('common.Search')}
          </RrhButton>
          <RrhButton
            type="button"
            variant="outline"
            data-testid="spread-link-reset-button"
            onClick={reset}
          >
            {t('common.Reset')}
          </RrhButton>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          {tab === 'platform' ? (
            <HasPerm perms="system:spreadLink:add">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <RrhButton type="button" data-testid="spread-link-add-platform-button">
                    {t('spreadLinkPage.other.background.form.add')}
                    {t('spreadLinkPage.plateform.link')}
                  </RrhButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem
                    data-testid="spread-link-add-direct-item"
                    onClick={() => openAddPlatform('1')}
                  >
                    {t('spreadLinkPage.type1')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    data-testid="spread-link-add-agent-item"
                    onClick={() => openAddPlatform('2')}
                  >
                    {t('spreadLinkPage.type2')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </HasPerm>
          ) : (
            <HasPerm perms="system:spreadLink:add">
              <RrhButton
                type="button"
                data-testid="spread-link-add-personal-button"
                onClick={openAddPersonal}
              >
                {t('spreadLinkPage.other.background.form.add')}
                {t('spreadLinkPage.personal.link')}
              </RrhButton>
            </HasPerm>
          )}
          <HasPerm perms="system:spreadLink:accountLimit">
            <RrhButton
              type="button"
              variant="outline"
              data-testid="spread-link-open-account-button"
              onClick={() => setOpenAccountOpen(true)}
            >
              {t('spreadLinkPage.promoteLink.b')}
            </RrhButton>
          </HasPerm>
          <HasPerm perms="system:spreadPermPackage:view">
            <Button
              type="button"
              variant="outline"
              asChild
              data-testid="spread-link-perm-package-button"
            >
              <Link to="/settings/promotion/perm-package">
                {t('spreadLinkPage.other.background.menu.sz.tg.qxbgl')}
              </Link>
            </Button>
          </HasPerm>
          <HasPerm perms="system:spreadLink:preference">
            <RrhButton
              type="button"
              variant="outline"
              data-testid="spread-link-preference-button"
              onClick={() => setPreferenceOpen(true)}
            >
              {t('spreadLinkPage.other.sys.menu.preference.setting')}
            </RrhButton>
          </HasPerm>
          <div className="ml-auto flex items-center gap-2">
            <span className="text-sm">{t('spreadLinkPage.promoteLink.u')}</span>
            <Switch
              checked={showPromoteLink}
              onCheckedChange={checked => void onToggleShowPromote(checked)}
              data-testid="spread-link-show-homepage-switch"
            />
          </div>
        </div>

        <div data-testid="spread-link-list">
          <DataTable
            columns={columns}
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

      <SpreadLinkFormDialog
        open={formOpen}
        setOpen={setFormOpen}
        mode={formMode}
        linkType={formLinkType}
        item={current}
        onSuccess={() => void refetch()}
      />

      {/* 个人链接删除走来源迁移弹窗；平台链接删除走通用确认（对齐旧页分流）。
          迁移候选依赖 REQ-3 detail 端点的 otherLinkOptions，未落地前为空列表 */}
      <RemovePersonalLinkDialog
        target={removeTarget}
        migrateOptions={[]}
        open={Boolean(removeTarget && String(removeTarget.belongType) === '1')}
        setOpen={open => !open && setRemoveTarget(undefined)}
        onSuccess={() => void refetch()}
      />
      <RrhDialog
        title={t('common.SystemPrompt')}
        open={Boolean(removeTarget && String(removeTarget.belongType) !== '1')}
        onOpenChange={open => !open && setRemoveTarget(undefined)}
        onCancel={() => setRemoveTarget(undefined)}
        onConfirm={() => void onConfirmPlatformRemove(removeTarget as SpreadLinkItem)}
        type="view"
      >
        {t('spreadLinkPage.other.front.delete')} {removeTarget?.linkName ?? ''}？
      </RrhDialog>

      <SetOpenAccountDialog open={openAccountOpen} setOpen={setOpenAccountOpen} />
      <PreferenceDialog open={preferenceOpen} setOpen={setPreferenceOpen} />
    </div>
  );
};
