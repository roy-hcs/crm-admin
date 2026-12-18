import { useTranslation } from 'react-i18next';
import { PageInfo } from '@/components/common/PageInfo';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useHasPerm } from '@/hooks/useHasPerm';
import { BlacklistListTab } from './components/BlacklistListTab';
import { BlacklistHitLogTab } from './components/BlacklistHitLogTab';
import { BlacklistBizScopeTab } from './components/BlacklistBizScopeTab';

/**
 * 黑名单管理页面（旧 RuoYi 页 `/system/blacklist`）。
 * 三个页签：黑名单列表 / 命中日志 / 业务拦截。
 */
export function BlacklistPage() {
  const { t } = useTranslation();
  const canView = useHasPerm('system:blacklist:view');
  const canHitLog = useHasPerm('system:blacklist:hitLog');
  const canBizScope = useHasPerm('system:blacklist:bizScope');

  return (
    <div data-testid="blacklist-page">
      <PageInfo title={t('blacklistPage.title')} desc={t('blacklistPage.desc')} />
      <Tabs defaultValue="list" className="mt-4">
        <TabsList className="dark:bg-accent bg-slate-100">
          {canView && <TabsTrigger value="list">{t('blacklistPage.tabs.list')}</TabsTrigger>}
          {canHitLog && <TabsTrigger value="hitLog">{t('blacklistPage.tabs.hitLog')}</TabsTrigger>}
          {canBizScope && (
            <TabsTrigger value="bizScope">{t('blacklistPage.tabs.bizScope')}</TabsTrigger>
          )}
        </TabsList>
        {canView && (
          <TabsContent value="list">
            <BlacklistListTab />
          </TabsContent>
        )}
        {canHitLog && (
          <TabsContent value="hitLog">
            <BlacklistHitLogTab />
          </TabsContent>
        )}
        {canBizScope && (
          <TabsContent value="bizScope">
            <BlacklistBizScopeTab />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
