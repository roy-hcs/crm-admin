import { useGetUpperAllList } from '@/api/hooks/agent/agent';
import { RrhDialog } from '@/components/common/RrhDialog';
import { useTranslation } from 'react-i18next';

type UpperChainDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 上级 id（空链路不展示数据） */
  inviterId: string;
  /** 是否展示层级列（旧版仅 model=2 显示） */
  showLevel?: boolean;
};

/**
 * 查看完整上级链弹窗（CAP-32160 / CAP-32291）。
 * 数据源 POST /system/crmUser/getUpperAllList（沿 inviter 递归、倒序=顶层→本人、
 * 每级附返佣层级、@DataMask 脱敏），替代旧版 Thymeleaf 片段页 connectUpperAccount。
 */
export const UpperChainDialog = ({
  open,
  onOpenChange,
  inviterId,
  showLevel = false,
}: UpperChainDialogProps) => {
  const { t } = useTranslation();
  const { data, isLoading } = useGetUpperAllList(
    { userId: inviterId },
    { enabled: open && !!inviterId },
  );
  const rows = data?.rows ?? [];

  return (
    <RrhDialog
      title={t('user.reabte.setting.template10')}
      open={open}
      onOpenChange={onOpenChange}
      type="view"
      variant="middle"
      formLoading={isLoading}
    >
      {rows.length === 0 ? (
        <div className="text-muted-foreground py-6 text-center text-sm">{t('common.noData')}</div>
      ) : (
        <div className="flex flex-col">
          <div className="text-muted-foreground flex items-center border-b py-2 text-xs font-medium">
            <span className="w-12 shrink-0 text-center">{t('front.id')}</span>
            <span className="flex-1">{t('front.name')}</span>
            {showLevel && <span className="w-40 shrink-0">{t('front.promote.link.r')}</span>}
          </div>
          {rows.map((user, index) => (
            <div key={user.id} className="flex items-center border-b py-2 text-sm last:border-b-0">
              <span className="w-12 shrink-0 text-center">{index + 1}</span>
              <span className="flex-1 truncate">
                {`${user.lastName ?? ''}${user.name ? ` ${user.name}` : ''}`}
                {user.showId ? ` (${user.showId})` : ''}
              </span>
              {showLevel && (
                <span className="w-40 shrink-0">
                  {user.crmRebateLevel
                    ? `${user.crmRebateLevel.levelName} (${user.crmRebateLevel.level}${t('sys.common.level')})`
                    : '—'}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </RrhDialog>
  );
};
