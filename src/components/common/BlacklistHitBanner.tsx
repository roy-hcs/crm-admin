import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BlacklistHitItem } from '@/api/hooks/review';

/**
 * 审核详情页顶部黑名单命中横幅（CAP-31939）：打开详情即展示，不阻断审核。
 * 口径与审核通过前的黑名单软提示一致（服务端 matchForDisplay，不写命中日志）。
 * 样式参照旧版 bl-hit-banner（红色警示）与站内 IpWarningBanner 的结构。
 */
export const BlacklistHitBanner = ({
  hits,
  onOpenBlacklist,
}: {
  hits?: BlacklistHitItem[] | null;
  onOpenBlacklist?: () => void;
}) => {
  const { t } = useTranslation();

  if (!hits?.length) {
    return null;
  }

  return (
    <div className="mb-3 rounded-lg border border-l-2 border-[#FFCCC7] border-l-[#FF4D4F] bg-[#FFF1F0] px-4 py-3">
      <div className="mb-2 flex flex-wrap items-center gap-2.5">
        <TriangleAlert className="size-4 shrink-0 text-[#FF4D4F]" />
        <span className="text-sm font-semibold text-[#FF4D4F]">{t('blacklistHit.title')}</span>
        <span className="rounded-full border border-[#FFA39E] bg-white/60 px-2.5 py-0.5 text-xs text-[#FF4D4F]">
          {t('blacklistHit.hitCount', { count: hits.length })}
        </span>
      </div>
      <div className="flex flex-col">
        {hits.map((hit, index) => (
          <div
            key={`${hit.btype}-${hit.hitValue}-${index}`}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1"
          >
            <span className="rounded border border-[#FFA39E] bg-[#FFF1F0] px-2 py-0.5 text-xs text-[#FF4D4F]">
              {hit.btypeName}
            </span>
            <span className="max-w-full min-w-0 font-semibold break-all text-[#333333]">
              {hit.hitValue || '-'}
            </span>
            {hit.sceneCode && (
              <span className="text-muted-foreground text-xs">
                {t(`blacklistHit.scene.${hit.sceneCode}`, { defaultValue: hit.sceneCode })}
              </span>
            )}
            {hit.hitSource === 1 ? (
              onOpenBlacklist ? (
                <button
                  type="button"
                  className="text-primary shrink-0 text-sm hover:underline"
                  onClick={onOpenBlacklist}
                >
                  {t('blacklistHit.sourceLocal')}
                </button>
              ) : (
                <span className="text-primary text-sm">{t('blacklistHit.sourceLocal')}</span>
              )
            ) : (
              <span className="text-muted-foreground text-sm">
                {t('blacklistHit.sourceGeneral')}
              </span>
            )}
            {hit.hitTime && <span className="text-muted-foreground text-xs">{hit.hitTime}</span>}
          </div>
        ))}
      </div>
    </div>
  );
};
