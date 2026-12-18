import { useTranslation } from 'react-i18next';
import type { BlacklistHitLogStats } from '@/api/hooks/system/blacklist';
import { BLACKLIST_HIT_SCENE_CODES } from '../blacklistUtils';

/**
 * 命中日志统计卡片：命中总数 + 9 个业务场景命中数。
 * 对齐旧页 `blacklist.html` 的 `renderHitStats` 卡片口径。
 */
export function HitLogStatsCards({
  stats,
  loading = false,
}: {
  stats?: BlacklistHitLogStats;
  loading?: boolean;
}) {
  const { t } = useTranslation();
  const cardClass = 'bg-card rounded-md border p-4 shadow-sm';
  const labelClass = 'text-muted-foreground text-xs';
  const valueClass = 'my-1 text-2xl font-semibold';

  return (
    <div
      className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5"
      data-testid="blacklist-hitlog-stats"
    >
      <div className={cardClass}>
        <div className={labelClass}>{t('blacklistPage.hitLog.stats.total')}</div>
        <div className={valueClass}>{loading ? '--' : (stats?.total ?? 0)}</div>
        <div className={labelClass}>{t('blacklistPage.hitLog.stats.totalSub')}</div>
      </div>
      {BLACKLIST_HIT_SCENE_CODES.map(code => (
        <div key={code} className={cardClass}>
          <div className={labelClass}>{t(`blacklistPage.hitLog.sceneName.${code}`)}</div>
          <div className={valueClass}>{loading ? '--' : (stats?.byScene?.[code] ?? 0)}</div>
          <div className={labelClass}>{t(`blacklistPage.hitLog.sceneSub.${code}`)}</div>
        </div>
      ))}
    </div>
  );
}
