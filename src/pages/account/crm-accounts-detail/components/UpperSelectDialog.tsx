import { useGetRebateUpperList } from '@/api/hooks/agent/agent';
import type { CrmUserItem } from '@/api/hooks/account';
import { RrhDialog } from '@/components/common/RrhDialog';
import { DataTable } from '@/components/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

type UpperSelectDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 当前用户 id（后端据此排除自己与全部下级） */
  userId: string;
  /** 返佣层级 id（model=2 已选层级时传入，后端按层级设置过滤候选） */
  levelId?: string;
  onSelect: (user: CrmUserItem) => void;
};

/**
 * 上级选择弹窗（替代旧版 /system/crmUser/dialog?route=1 Thymeleaf 弹窗页）。
 * 数据源 POST /system/crmUser/getRebateUpperList：后端按层级设置过滤候选、
 * 排除自己与全部下级（notInviteBoss 的前置收敛）。
 */
export const UpperSelectDialog = ({
  open,
  onOpenChange,
  userId,
  levelId,
  onSelect,
}: UpperSelectDialogProps) => {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [pageNum, setPageNum] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<CrmUserItem | null>(null);

  const { data, isLoading } = useGetRebateUpperList(
    {
      userId,
      level: levelId || undefined,
      name: name || undefined,
      pageNum: pageNum + 1,
      pageSize,
      orderByColumn: '',
      isAsc: 'asc',
    },
    { enabled: open && !!userId },
  );

  const rows = data?.rows ?? [];

  const displayName = (user: CrmUserItem) =>
    `${user.lastName ?? ''}${user.name ? ` ${user.name}` : ''} (${user.showId ?? ''})`;

  const handleConfirm = () => {
    if (!selected) return;
    onSelect(selected);
    setSelected(null);
    setName('');
    setPageNum(0);
    onOpenChange(false);
  };

  const handleClose = (next: boolean) => {
    if (!next) {
      setSelected(null);
      setName('');
      setPageNum(0);
    }
    onOpenChange(next);
  };

  return (
    <RrhDialog
      title={t('common.SELECT_USER')}
      open={open}
      onOpenChange={handleClose}
      variant="large"
      onConfirm={handleConfirm}
      confirmText={t('common.Confirm')}
      isConfirmDisabled={!selected}
    >
      <div className="flex flex-col gap-3">
        <Input
          className="h-9 max-w-60"
          value={name}
          placeholder={t('front.name')}
          onChange={e => {
            setName(e.target.value);
            setPageNum(0);
          }}
        />
        <DataTable
          columns={[
            {
              id: 'select',
              header: () => null,
              cell: ({ row }) => (
                <Checkbox
                  checked={selected?.id === row.original.id}
                  onCheckedChange={() => setSelected(row.original)}
                />
              ),
              enableSorting: false,
              size: 40,
            },
            {
              id: 'No.',
              header: t('front.id'),
              cell: ({ row }) => <div>{row.index + 1 + pageNum * pageSize}</div>,
            },
            {
              id: 'userName',
              header: t('front.name'),
              cell: ({ row }) => <div>{displayName(row.original)}</div>,
            },
            {
              id: 'mobile',
              header: t('front.phone'),
              cell: ({ row }) => <div>{row.original.mobile || '-'}</div>,
            },
            {
              id: 'email',
              header: t('front.email'),
              cell: ({ row }) => <div>{row.original.email || '-'}</div>,
            },
            {
              id: 'rebateLevel',
              header: t('front.promote.link.r'),
              cell: ({ row }) =>
                row.original.crmRebateLevel
                  ? `${row.original.crmRebateLevel.levelName} (${row.original.crmRebateLevel.level}${t('sys.common.level')})`
                  : '-',
            },
          ]}
          data={rows}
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
