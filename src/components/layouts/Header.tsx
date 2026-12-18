import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Bot, FolderGit, Menu, Search, Settings, Store } from 'lucide-react';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { ProfileDropdown } from './components/ProfileDropdown';
import { TabNavigation } from './TabNavigation';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import { RrhDrawer } from '../common/RrhDrawer';
import { Sidebar } from './Sidebar';
import { RrhButton } from '../common/RrhButton';
import { Input } from '../ui/input';
import { RrhDialog } from '../common/RrhDialog';
import { useGlobalSearch } from '@/api/hooks/common';
import { useAiChatStatus } from '@/api/hooks/ai';
import { useTabStore } from '@/store/tabStore';
import { useState, useRef, useEffect } from 'react';
import { debounce } from 'es-toolkit';
import { RrhCircleLoading } from '../common/RrhCircleLoading';
import { useTranslation } from 'react-i18next';

export function Header() {
  const { mutate: search, data: searchRes, isPending } = useGlobalSearch();
  const { refetch: checkAiStatus } = useAiChatStatus();
  const { addTab } = useTabStore();
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState('');
  const { t } = useTranslation();
  const debouncedSearchRef = useRef<ReturnType<typeof debounce> | null>(null);

  useEffect(() => {
    debouncedSearchRef.current = debounce((value: string) => {
      if (value.trim()) {
        search({ nameCn: value });
      }
    }, 500);

    return () => {
      debouncedSearchRef.current?.cancel?.();
    };
  }, [search]);

  const handleSearch = (value: string) => {
    setKeyword(value);
    debouncedSearchRef.current?.(value);
  };

  /**
   * 顶栏 AI 入口：对齐旧 index.html 的 openAiChat()——点击时才请求 status，
   * 灰度关闭/用户不在白名单时给出后端 reason，不静默隐藏入口。
   */
  const openAiChat = async () => {
    // React Query v5 refetch() 失败是 resolve（带 isError/error），不进 catch：
    // 必须按 error/data 区分「探测失败」与「灰度关闭」，否则失败会误报为无权限。
    const { data, isError } = await checkAiStatus();
    if (isError || !data) {
      toast.error(t('aiChat.statusFailed'));
      return;
    }
    if (data.code === 0 && data.data?.available) {
      // 与 Sidebar/ProfileDropdown 入口一致注册页签，否则 TabNavigation 不会出现该页、
      // CachedRoute 也拿不到 activeTab 缓存键
      addTab({
        key: '/ai/chat',
        title: t('aiChat.title'),
        path: '/ai/chat',
        closable: true,
      });
      navigate('/ai/chat');
    } else {
      toast.error(data.data?.reason || data.msg || t('aiChat.unavailable'));
    }
  };

  return (
    <header className="bg-primary-foreground text-card-foreground flex flex-col">
      <div className="flex items-center justify-between px-3 py-2 md:px-6 md:py-0">
        <div className="flex items-center">
          <RrhDrawer
            asChild
            headerShow={false}
            footerShow={false}
            direction="left"
            Trigger={
              <button className="hover:bg-accent block cursor-pointer rounded-md pr-2 md:hidden">
                <Menu className="size-5" />
              </button>
            }
          >
            <Sidebar cls="w-full" />
          </RrhDrawer>
          {/* <h1 className="ml-4 block text-xl font-semibold md:hidden">CRM Admin</h1> */}
        </div>

        <div className="flex flex-1 items-center justify-between">
          <RrhDialog
            title={t('common.globalSearch')}
            footerShow={false}
            trigger={
              <div className="relative mr-2 flex md:mr-0">
                <RrhButton variant="ghost" className="absolute top-0 left-0 h-full !px-2">
                  <Search className="size-5" />
                </RrhButton>
                <Input className="bg-background pl-7" />
              </div>
            }
          >
            <div>
              <div className="relative flex">
                <RrhButton variant="ghost" className="absolute top-0 left-0 h-full !px-2">
                  <Search className="size-5" />
                </RrhButton>
                <Input
                  className="bg-background pl-7"
                  value={keyword}
                  onChange={e => handleSearch(e.target.value)}
                />
              </div>
              <div>
                <div className="my-2">{t('common.searchResult')}</div>
                {isPending ? (
                  <div className="min-h-25">
                    <RrhCircleLoading />
                  </div>
                ) : keyword.trim() ? (
                  <div className="max-h-[70vh] min-h-25 overflow-auto">
                    {searchRes?.data?.map(item => {
                      // TODO：搜索结果字段待定（nameCn / nameEn 选哪个 + 字段权限是否处理）；
                      // pagePath 是旧系统路径，与本仓路由不匹配，需映射表或换本仓路径
                      return (
                        <div key={item.id}>
                          {item.nameCn} {item.pagePath}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="min-h-25"></div>
                )}
              </div>
            </div>
          </RrhDialog>
          <div className="flex items-center gap-2">
            <RrhButton
              variant="ghost"
              className="!px-0 md:!px-2"
              onClick={() => void openAiChat()}
              title={t('aiChat.title')}
              aria-label={t('aiChat.title')}
              data-testid="header-ai-chat-entry"
            >
              <Bot className="size-5" />
              <span className="hidden md:block">{t('aiChat.title')}</span>
            </RrhButton>
            <RrhButton variant="ghost" className="!px-0 md:!px-2">
              <FolderGit className="size-5" />
              <span className="hidden md:block">{t('common.newVersion')}</span>
            </RrhButton>
            <RrhButton variant="ghost" className="!px-0 md:!px-2">
              <Store className="size-5" />
              <span className="hidden md:block">{t('common.marketplace')}</span>
            </RrhButton>

            <LanguageSwitcher showLabel={false} />

            <ThemeSwitcher />
            <RrhButton variant="ghost" className="!px-0 md:!px-2">
              <Settings className="size-5" />
            </RrhButton>

            <ProfileDropdown />
          </div>
        </div>
      </div>

      <TabNavigation />
    </header>
  );
}
