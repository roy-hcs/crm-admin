import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Users,
  Settings,
  Shield,
  Layout,
  FileBarChart,
  GiftIcon,
  ShoppingBag,
  MessageCircle,
  ClipboardCheck,
  Wallet,
  Percent,
  TicketIcon,
  BarChart3,
  Copy,
  ChevronRight,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { useMenuGroupIcons } from '@/api/hooks/system';
import { getMenuIconComponent } from '@/components/icons/menuIconMap';
import { useHasPerm } from '@/hooks/useHasPerm';
import { cn } from '@/lib/utils';
import { useTabStore } from '@/store/tabStore';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { RrhLogo } from '../icons/RrhLogo';
import { RrhPureLogo } from '../icons/RrhPureLogo';

interface MenuItem {
  /** i18n key（sidebar.menu.*），渲染时取当前语言文案 */
  titleKey: string;
  /** 旧 sys_menu.menu_name：仅顶层用于匹配菜单管理里配置的图标 */
  menuName?: string;
  path?: string;
  icon?: React.ReactNode;
  children?: MenuItem[];
  disabled?: boolean;
}

interface SidebarProps {
  open?: boolean;
  cls?: string;
}

type MenuItemLevel = 0 | 1 | 2 | 3 | 4;

interface AccordionMenuItemProps {
  item: MenuItem;
  level: MenuItemLevel;
}

function checkHasActiveChild(item: MenuItem, currentPath: string): boolean {
  if (item.path === currentPath) return true;
  if (!item.children) return false;
  return item.children.some(child => checkHasActiveChild(child, currentPath));
}

/**
 * 用菜单管理里配置的图标覆盖顶层分组的默认图标。
 *
 * - 只处理顶层：`sys_menu` 的图标只挂在目录（M）上，顶层分组与目录一一对应；
 *   子分组和叶子不参与，避免同名项（如 CopyTrading 下的「设置」）被顶层图标串味。
 * - 匹配键是 `menuName`（= `sys_menu.menu_name`，如「系统管理」）；菜单展示文案
 *   走 i18n key，不能用翻译后的标题匹配图标，否则切换英文后图标全部失效。
 * - 配置值不在 lucide 字典内（旧版 `fa fa-xxx`、`#`）时保留默认图标。
 */
function applyGroupIcons(items: MenuItem[], iconByName: Record<string, string>): MenuItem[] {
  return items.map(item => {
    const ConfiguredIcon = getMenuIconComponent(iconByName[item.menuName ?? item.titleKey]);
    return ConfiguredIcon ? { ...item, icon: <ConfiguredIcon className="size-4" /> } : item;
  });
}

function AccordionMenuItem({ item, level }: AccordionMenuItemProps) {
  const { t } = useTranslation();
  const location = useLocation();
  const isActive = item.path === location.pathname;
  const hasActiveChild = checkHasActiveChild(item, location.pathname);
  const hasChildren = item.children && item.children.length > 0;
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const itemTitle = t(item.titleKey);

  const handleClick = (item: MenuItem) => {
    if (item.disabled) return;
    if (item.path) {
      addTab({ key: item.path, title: t(item.titleKey), path: item.path, closable: true });
      navigate(item.path);
    }
  };

  if (!hasChildren) {
    return (
      <div className="my-1">
        <button
          onClick={() => handleClick(item)}
          disabled={item.disabled}
          title={
            item.disabled ? t('sidebar.underDevelopmentTitle', { title: itemTitle }) : undefined
          }
          className={cn(
            'flex w-full items-center rounded-md py-1.5 pr-2 pl-10 text-sm',
            item.disabled
              ? 'text-muted-foreground cursor-not-allowed opacity-60'
              : isActive
                ? 'text-sidebar-accent-foreground bg-accent'
                : 'hover:bg-accent cursor-pointer',
          )}
        >
          {item.icon && <span className="mr-2">{item.icon}</span>}
          <span>{itemTitle}</span>
          {item.disabled && (
            <span className="ml-2 text-[10px]">{t('sidebar.underDevelopment')}</span>
          )}
        </button>
      </div>
    );
  }

  return (
    <AccordionItem value={`item-${level}-${item.titleKey}`} className="border-none">
      {level < 1 ? (
        <>
          <AccordionTrigger
            className={cn(
              'hover:bg-accent cursor-pointer rounded-md py-1.5 pr-2 pl-4 hover:no-underline',
              isActive ? 'bg-accent text-sidebar-accent-foreground' : '',
            )}
          >
            <div className="flex items-center">
              {item.icon && <span className="mr-2">{item.icon}</span>}
              <span>{itemTitle}</span>
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-0">
            {item.children?.map((child, index) => (
              <AccordionMenuItem key={index} item={child} level={(level + 1) as MenuItemLevel} />
            ))}
          </AccordionContent>
        </>
      ) : (
        <>
          <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
            <PopoverTrigger className="w-full">
              <div
                className={cn(
                  'hover:bg-accent flex w-full cursor-pointer items-center justify-between rounded-md py-1.5 pr-2 pl-10',
                  hasActiveChild ? 'text-sidebar-accent-foreground bg-accent' : '',
                )}
              >
                <span>{itemTitle}</span>
                <ChevronRight className="text-muted-foreground size-4" />
              </div>
            </PopoverTrigger>
            <PopoverContent side="right" className="w-auto min-w-37.5 px-1 py-1.5">
              <ul className="">
                {item.children?.map((child, index) => {
                  const isChildActive = child.path === location.pathname;
                  const childTitle = t(child.titleKey);
                  return (
                    <li
                      key={index}
                      title={
                        child.disabled
                          ? t('sidebar.underDevelopmentTitle', { title: childTitle })
                          : undefined
                      }
                      className={cn(
                        'mb-1 rounded-md py-1.5 pr-2 pl-4 last:mb-0',
                        child.disabled
                          ? 'text-muted-foreground cursor-not-allowed opacity-60'
                          : isChildActive
                            ? 'bg-accent cursor-pointer'
                            : 'hover:bg-accent cursor-pointer',
                      )}
                      onClick={() => {
                        if (child.disabled) return;
                        handleClick(child);
                        setPopoverOpen(false);
                      }}
                    >
                      {child.icon && <span className="mr-2">{child.icon}</span>}
                      <span>{childTitle}</span>
                      {child.disabled && (
                        <span className="ml-2 text-[10px]">{t('sidebar.underDevelopment')}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </PopoverContent>
          </Popover>
        </>
      )}
    </AccordionItem>
  );
}

function CollapsedMenuItem({ item }: { item: MenuItem }) {
  const { t } = useTranslation();
  const location = useLocation();
  const isActive = item.path === location.pathname;
  const itemTitle = t(item.titleKey);

  return (
    <div
      title={item.disabled ? t('sidebar.underDevelopmentTitle', { title: itemTitle }) : itemTitle}
      className={cn(
        'flex justify-center rounded-md py-1.5 pr-2 pl-4',
        item.disabled
          ? 'text-muted-foreground cursor-not-allowed opacity-60'
          : isActive
            ? 'bg-card text-sidebar-accent-foreground'
            : 'hover:bg-accent',
      )}
    >
      {item.path && !item.disabled ? (
        <Link to={item.path}>{<span>{itemTitle.charAt(0)}</span>}</Link>
      ) : (
        <div>{item.icon || <span>{itemTitle.charAt(0)}</span>}</div>
      )}
    </div>
  );
}

export function Sidebar({ open = true, cls }: SidebarProps) {
  const { t } = useTranslation();
  // TODO：按角色/权限过滤菜单清单
  const { data: configuredIcons } = useMenuGroupIcons();
  // 订阅管理：旧 RuoYi 菜单与接口均挂 system:subscription:view；permissions 未加载时 useHasPerm 放行
  const canViewSubscription = useHasPerm('system:subscription:view');
  const staticMenuItems: MenuItem[] = [
    {
      titleKey: 'sidebar.menu.workbench',
      menuName: '工作台',
      icon: <Layout className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.platformOverview',
          path: '/',
        },
        {
          titleKey: 'sidebar.menu.tradingStatistics',
          path: '/workbench/trading-stats',
        },
      ],
    },
    {
      titleKey: 'sidebar.menu.systemManagement',
      menuName: '系统管理',
      icon: <Shield className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.adminAccounts',
          path: '/system/admin-accounts',
        },
        {
          titleKey: 'sidebar.menu.roleManagement',
          path: '/system/roles',
        },
        {
          titleKey: 'sidebar.menu.menuManagement',
          path: '/system/menus',
        },
        {
          titleKey: 'sidebar.menu.blacklistManagement',
          path: '/system/blacklist',
        },
        {
          titleKey: 'sidebar.menu.logManagement',
          children: [
            {
              titleKey: 'sidebar.menu.adminOperationLogs',
              path: '/system/logs/admin-operations',
            },
            {
              titleKey: 'sidebar.menu.adminLoginLogs',
              path: '/system/logs/admin-login',
            },
            {
              titleKey: 'sidebar.menu.crmUserLoginLogs',
              path: '/system/logs/crm-user-login',
            },
            {
              titleKey: 'sidebar.menu.crmUserOperationLogs',
              path: '/system/logs/crm-user-operations',
            },
            {
              titleKey: 'sidebar.menu.emailRecords',
              path: '/system/logs/email',
            },
            {
              titleKey: 'sidebar.menu.paymentLogs',
              path: '/system/logs/payment',
            },
          ],
        },
      ],
    },
    {
      titleKey: 'sidebar.menu.settings',
      menuName: '设置',
      icon: <Settings className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.tradingPlatformSettings',
          children: [
            {
              titleKey: 'sidebar.menu.accountSettings',
              path: '/settings/trading-platform/account',
              disabled: true,
            },
            {
              titleKey: 'sidebar.menu.accountTypes',
              path: '/settings/trading-platform/account-types',
            },
            {
              titleKey: 'sidebar.menu.serverSettings',
              path: '/settings/trading-platform/servers',
            },
            {
              titleKey: 'sidebar.menu.downloadManagement',
              path: '/settings/trading-platform/downloads',
            },
          ],
        },
        {
          titleKey: 'sidebar.menu.crmSettings',
          children: [
            {
              titleKey: 'sidebar.menu.platformSettings',
              path: '/settings/crm/platform',
              disabled: true,
            },
            {
              titleKey: 'sidebar.menu.npsConfiguration',
              path: '/settings/crm/nps',
              disabled: true,
            },
            {
              titleKey: 'sidebar.menu.loginRegistrationSettings',
              path: '/settings/crm/login-register',
              disabled: true,
            },
            {
              titleKey: 'sidebar.menu.agentSettings',
              path: '/settings/crm/agent',
              disabled: true,
            },
            {
              titleKey: 'sidebar.menu.kycSettings',
              path: '/settings/crm/kyc',
              disabled: true,
            },
            {
              // 国家管理：旧 RuoYi 侧 /system/country（Controller 前缀），
              // SPA 路由 /settings/crm/country，与 settingsRoutes.tsx 成对维护。
              titleKey: 'sidebar.menu.countryManagement',
              path: '/settings/crm/country',
            },
            {
              // 钱包设置：旧 RuoYi 侧 /system/config/walletSetting，
              // SPA 路由 /settings/wallet，与 settingsRoutes.tsx 成对维护。
              titleKey: 'sidebar.menu.walletSettings',
              path: '/settings/wallet',
            },
          ],
        },
        {
          titleKey: 'sidebar.menu.depositWithdrawalSettings',
          children: [
            {
              titleKey: 'sidebar.menu.basicSettings',
              path: '/settings/payment/basic',
              disabled: true,
            },
            {
              titleKey: 'sidebar.menu.currencySettings',
              path: '/settings/payment/currency',
            },
            {
              titleKey: 'sidebar.menu.exchangeRateSettings',
              path: '/settings/payment/exchange-rate',
            },
            {
              titleKey: 'sidebar.menu.receivingAccounts',
              path: '/settings/payment/receive-accounts',
            },
            {
              titleKey: 'sidebar.menu.withdrawalChannels',
              path: '/settings/payment/withdraw-channel',
            },
            {
              titleKey: 'sidebar.menu.withdrawalFees',
              path: '/settings/payment/withdraw-fee',
            },
            {
              titleKey: 'sidebar.menu.thirdPartyPaymentSettings',
              path: '/settings/payment/third-party',
            },
          ],
        },
        {
          titleKey: 'sidebar.menu.messageSettings',
          children: [
            {
              titleKey: 'sidebar.menu.outboxSettings',
              path: '/settings/message/outbox',
              disabled: true,
            },
            {
              titleKey: 'sidebar.menu.emailAlerts',
              path: '/settings/message/email-alerts',
              disabled: true,
            },
            {
              titleKey: 'sidebar.menu.emailStyleSettings',
              path: '/settings/message/email-styles',
              disabled: true,
            },
            {
              titleKey: 'sidebar.menu.emailTemplates',
              path: '/settings/message/email-templates',
              disabled: true,
            },
            {
              titleKey: 'sidebar.menu.internalMessageTemplates',
              path: '/message/msgTemplate',
            },
            {
              titleKey: 'sidebar.menu.smsSettings',
              path: '/settings/message/sms',
              disabled: true,
            },
            {
              titleKey: 'sidebar.menu.telegramBotSettings',
              path: '/settings/message/telegram-bot',
              disabled: true,
            },
            {
              titleKey: 'sidebar.menu.telegramTemplates',
              path: '/settings/message/telegram-templates',
              disabled: true,
            },
          ],
        },
        {
          titleKey: 'sidebar.menu.promotionSettings',
          children: [
            // /settings/promotion/links（SpreadLinksPage，复刻旧 /system/spreadLink），
            // 与 settingsRoutes.tsx 成对启用。
            {
              titleKey: 'sidebar.menu.promotionLinks',
              path: '/settings/promotion/links',
            },
            // 与 settingsRoutes.tsx 的 /settings/promotion/perm-package 成对启用。
            {
              titleKey: 'sidebar.menu.permissionPackageManagement',
              path: '/settings/promotion/perm-package',
            },
          ],
        },
        {
          titleKey: 'sidebar.menu.thirdPartyIntegration',
          children: [
            {
              titleKey: 'sidebar.menu.thirdPartyIntegration',
              path: '/settings/integration/third-party',
              disabled: true,
            },
          ],
        },
        ...(canViewSubscription
          ? [
              {
                // 订阅管理：旧 RuoYi 侧菜单挂在「设置」下（/system/subscription）。
                titleKey: 'sidebar.menu.subscriptionManagement',
                path: '/system/subscription',
              },
            ]
          : []),
      ],
    },
    {
      titleKey: 'sidebar.menu.accountManagement',
      menuName: '账户管理',
      icon: <Users className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.profile',
          path: '/account/profile',
        },
        {
          titleKey: 'sidebar.menu.crmAccounts',
          path: '/account/crm-accounts',
        },
        {
          titleKey: 'sidebar.menu.tradingAccounts',
          path: '/account/trading-accounts',
        },
        {
          titleKey: 'sidebar.menu.customerRelationships',
          path: '/account/relationships',
        },
        {
          titleKey: 'sidebar.menu.accountGroupSettings',
          path: '/account/account-groups',
        },
        {
          titleKey: 'sidebar.menu.walletAccounts',
          path: '/account/wallet-accounts',
        },
        {
          titleKey: 'sidebar.menu.customerLoyaltyProgram',
          path: '/account/customer-loyalty-plan',
        },
        {
          titleKey: 'sidebar.menu.financialSecurityQuestions',
          path: '/account/finance-questions',
        },
      ],
    },
    {
      titleKey: 'sidebar.menu.reports',
      menuName: '报表',
      icon: <FileBarChart className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.financialReports',
          children: [
            {
              titleKey: 'sidebar.menu.walletTransactions',
              path: '/reports/financial/wallet-transactions',
            },
            {
              titleKey: 'sidebar.menu.paymentOrders',
              path: '/reports/financial/payment-orders',
            },
            {
              titleKey: 'sidebar.menu.tradingAccountSnapshot',
              path: '/reports/financial/transaction-account-snapshot',
            },
            {
              titleKey: 'sidebar.menu.tradingAccountTransactions',
              path: '/reports/financial/trading-account-transactions',
            },
            {
              titleKey: 'sidebar.menu.refundFailureLogs',
              path: '/reports/financial/refund-failure-logs',
            },
            {
              titleKey: 'sidebar.menu.tradingAccountFundStatistics',
              path: '/reports/financial/trading-account-funds-stats',
            },
            {
              titleKey: 'sidebar.menu.tradingAccountDataStatistics',
              path: '/reports/financial/trading-account-data-stats',
            },
            {
              titleKey: 'sidebar.menu.walletBalanceOverview',
              path: '/reports/financial/wallet-balance-overview',
            },
            {
              titleKey: 'sidebar.menu.systemFundOperations',
              path: '/reports/financial/system-fund-operations',
            },
          ],
        },
        {
          titleKey: 'sidebar.menu.tradingReports',
          children: [
            {
              titleKey: 'sidebar.menu.tradingHistory',
              path: '/reports/trading/history',
            },
            {
              titleKey: 'sidebar.menu.openPositions',
              path: '/reports/trading/open-positions',
            },
            {
              titleKey: 'sidebar.menu.limitOrders',
              path: '/reports/trading/limit-orders',
            },
            {
              titleKey: 'sidebar.menu.tradingAccountHistoryStatistics',
              path: '/reports/trading/account-history-stats',
            },
          ],
        },
        {
          titleKey: 'sidebar.menu.commissionReports',
          children: [
            {
              titleKey: 'sidebar.menu.tradingCommissionReports',
              path: '/reports/commission/trading',
            },
            {
              titleKey: 'sidebar.menu.feeCommissionReports',
              path: '/reports/commission/fees',
            },
            {
              titleKey: 'sidebar.menu.depositCommissionReports',
              path: '/reports/commission/deposits',
            },
            {
              titleKey: 'sidebar.menu.dailyRebateReports',
              path: '/reports/commission/daily-rebate',
            },
            {
              titleKey: 'sidebar.menu.weeklyRebateReports',
              path: '/reports/commission/weekly-rebate',
            },
          ],
        },
        {
          titleKey: 'sidebar.menu.ibReports',
          children: [
            {
              titleKey: 'sidebar.menu.ibClientTracking',
              path: '/reports/ib/client-tracking',
            },
            {
              titleKey: 'sidebar.menu.ibDataOverview',
              path: '/reports/ib/overview',
            },
            {
              titleKey: 'sidebar.menu.ibPerformanceOverview',
              path: '/reports/ib/performance-overview',
            },
          ],
        },
        {
          titleKey: 'sidebar.menu.downloadManagement',
          path: '/reports/downloads',
        },
      ],
    },
    {
      titleKey: 'sidebar.menu.marketingManagement',
      menuName: '营销管理',
      icon: <GiftIcon className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.rewardConfiguration',
          path: '/marketing/reward-config',
        },
        {
          titleKey: 'sidebar.menu.rewardRecords',
          path: '/marketing/reward-records',
        },
        {
          titleKey: 'sidebar.menu.adsManagement',
          path: '/marketing/ads',
        },
        // 【fe-a-11】推广素材管理：与 settingsRoutes.tsx 的 /settings/promotion/material 成对维护。
        {
          titleKey: 'sidebar.menu.promotionalMaterial',
          path: '/settings/promotion/material',
        },
        {
          titleKey: 'sidebar.menu.netDepositBonus',
          children: [
            {
              titleKey: 'sidebar.menu.netDepositBonusConfiguration',
              path: '/marketing/net-bonus/reward-config',
            },
            {
              titleKey: 'sidebar.menu.netDepositBonusRecords',
              path: '/marketing/net-bonus/reward-records',
            },
            {
              titleKey: 'sidebar.menu.netDepositBonusReports',
              path: '/marketing/net-bonus/reward-reports',
            },
            {
              titleKey: 'sidebar.menu.netDepositStatisticsReports',
              path: '/marketing/net-bonus/statistics',
            },
          ],
        },
      ],
    },
    {
      titleKey: 'sidebar.menu.pointsMall',
      menuName: '积分商城',
      icon: <ShoppingBag className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.pointsMallSettings',
          path: '/points-mall/settings',
        },
        {
          titleKey: 'sidebar.menu.productList',
          path: '/points-mall/products',
        },
        {
          titleKey: 'sidebar.menu.redemptionRecords',
          path: '/points-mall/redemption-records',
        },
        {
          titleKey: 'sidebar.menu.pointsHistory',
          path: '/points-mall/points-history',
        },
        {
          titleKey: 'sidebar.menu.pointsBalanceOverview',
          path: '/points-mall/points-balance',
        },
        {
          titleKey: 'sidebar.menu.productCategories',
          path: '/points-mall/product-categories',
        },
      ],
    },
    {
      titleKey: 'sidebar.menu.messageManagement',
      menuName: '消息管理',
      icon: <MessageCircle className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.messageManagement',
          path: '/message/management',
        },
      ],
    },
    {
      titleKey: 'sidebar.menu.review',
      menuName: '审核',
      icon: <ClipboardCheck className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.reviewSettings',
          path: '/review/settings',
        },
        {
          titleKey: 'sidebar.menu.informationReview',
          path: '/review/information',
        },
        {
          titleKey: 'sidebar.menu.accountOpeningReview',
          path: '/review/account-opening',
        },
        {
          titleKey: 'sidebar.menu.bindingReview',
          path: '/review/binding',
        },
        {
          titleKey: 'sidebar.menu.leverageReview',
          path: '/review/leverage',
        },
        {
          titleKey: 'sidebar.menu.depositReview',
          path: '/review/deposit',
        },
        {
          titleKey: 'sidebar.menu.withdrawalReview',
          path: '/review/withdrawal',
        },
        {
          titleKey: 'sidebar.menu.internalTransferReview',
          path: '/review/internal-transfer',
        },
        {
          titleKey: 'sidebar.menu.tradingRebateReview',
          path: '/review/trading-rebate',
        },
        {
          titleKey: 'sidebar.menu.feeRebateReview',
          path: '/review/fee-rebate',
        },
        {
          titleKey: 'sidebar.menu.depositRebateReview',
          path: '/review/deposit-rebate',
        },
        {
          titleKey: 'sidebar.menu.agentReview',
          path: '/review/agent',
        },
      ],
    },
    {
      titleKey: 'sidebar.menu.fundManagement',
      menuName: '资金管理',
      icon: <Wallet className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.walletBalanceAdjustment',
          path: '/fund/wallet-adjustment',
        },
        {
          titleKey: 'sidebar.menu.accountBalanceAdjustment',
          path: '/fund/account-adjustment',
        },
      ],
    },
    {
      titleKey: 'sidebar.menu.rebateManagement',
      menuName: '返佣管理',
      icon: <Percent className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.basicSettings',
          path: '/rebate/basic-settings',
        },
        {
          titleKey: 'sidebar.menu.productGroupSettings',
          path: '/rebate/product-groups',
        },
        {
          titleKey: 'sidebar.menu.pipValueSettings',
          path: '/rebate/pip-value',
        },
        {
          titleKey: 'sidebar.menu.rebateLevelSettings',
          path: '/rebate/level-settings',
        },
        {
          titleKey: 'sidebar.menu.tradingRebateSettings',
          path: '/rebate/trading-settings',
        },
        {
          titleKey: 'sidebar.menu.feeRebateSettings',
          path: '/rebate/fee-settings',
        },
        {
          titleKey: 'sidebar.menu.depositRebateSettings',
          path: '/rebate/deposit-settings',
        },
      ],
    },
    {
      titleKey: 'sidebar.menu.ticketManagement',
      menuName: '工单管理',
      icon: <TicketIcon className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.ticketList',
          path: '/ticket/list',
        },
        {
          titleKey: 'sidebar.menu.myTickets',
          path: '/ticket/my-tickets',
        },
      ],
    },
    {
      titleKey: 'sidebar.menu.pammManagement',
      menuName: 'PAMM管理',
      icon: <BarChart3 className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.pammSettings',
          path: '/pamm/settings',
          disabled: true,
        },
        {
          titleKey: 'sidebar.menu.pammProducts',
          path: '/pamm/products',
        },
        {
          titleKey: 'sidebar.menu.agreementManagement',
          path: '/pamm/agreements',
        },
        {
          titleKey: 'sidebar.menu.review',
          children: [
            {
              titleKey: 'sidebar.menu.commissionReview',
              path: '/pamm/review/commission',
            },
            {
              titleKey: 'sidebar.menu.profitSharingReview',
              path: '/pamm/review/profit-sharing',
            },
            {
              titleKey: 'sidebar.menu.investmentReview',
              path: '/pamm/review/investment',
            },
            {
              titleKey: 'sidebar.menu.productReview',
              path: '/pamm/review/products',
            },
          ],
        },
        {
          titleKey: 'sidebar.menu.reports',
          children: [
            {
              titleKey: 'sidebar.menu.investmentReports',
              path: '/pamm/reports/investment',
            },
            {
              titleKey: 'sidebar.menu.pammCommissionReports',
              path: '/pamm/reports/commission',
            },
            {
              titleKey: 'sidebar.menu.profitSharingReports',
              path: '/pamm/reports/profit-sharing',
            },
            {
              titleKey: 'sidebar.menu.accrualReports',
              path: '/pamm/reports/accrual',
            },
          ],
        },
      ],
    },
    {
      titleKey: 'sidebar.menu.copyTrading',
      menuName: 'CopyTrading',
      icon: <Copy className="size-4" />,
      children: [
        {
          titleKey: 'sidebar.menu.dashboard',
          path: '/copy-trading/dashboard',
        },
        {
          titleKey: 'sidebar.menu.settings',
          path: '/copy-trading/settings',
        },
        {
          titleKey: 'sidebar.menu.signalSources',
          path: '/copy-trading/signals',
        },
        {
          titleKey: 'sidebar.menu.agreementSettings',
          path: '/copy-trading/agreement-settings',
        },
        {
          titleKey: 'sidebar.menu.signalSourceReview',
          path: '/copy-trading/signal-review',
        },
        {
          titleKey: 'sidebar.menu.orderManagement',
          path: '/copy-trading/order-management',
        },
        {
          titleKey: 'sidebar.menu.copyTrade',
          path: '/copy-trading/copy-trade',
          disabled: true,
        },
        {
          titleKey: 'sidebar.menu.symbolManagement',
          path: '/copy-trading/variety-management',
        },
        {
          titleKey: 'sidebar.menu.performanceFeeRecords',
          path: '/copy-trading/performance-fee-record',
        },
        {
          titleKey: 'sidebar.menu.performanceFeeRebate',
          path: '/copy-trading/performance-fee-rebate',
        },
      ],
    },
  ];

  // 顶层分组图标由菜单管理里「目录」的 icon 决定，未配置时保持默认
  const menuItems = applyGroupIcons(staticMenuItems, configuredIcons);

  return (
    <div
      className={cn(
        'text-sidebar-foreground border-sidebar-border bg-background h-full border-r transition-all duration-300',
        open ? 'w-64' : 'w-16',
        cls,
      )}
    >
      <div className="px-4 pt-6 pb-5">
        <Link to="/">
          <RrhLogo className="dark:hidden" />
          <RrhPureLogo logoColor="white" className="hidden w-23 dark:block" />
        </Link>
      </div>

      <nav className="text-sidebar-foreground px-2">
        {open ? (
          <Accordion
            type="single"
            collapsible
            className="scrollbar-none h-[calc(100vh-84px)] space-y-1 overflow-auto"
          >
            <div className="text-sidebar-foreground px-2 pb-2 text-xs">
              {t('sidebar.sections.main')}
            </div>
            {menuItems.slice(0, 4).map((item, index) => (
              <AccordionMenuItem key={index} item={item} level={0} />
            ))}
            <div className="text-sidebar-foreground px-2 pt-3 pb-2 text-xs">
              {t('sidebar.sections.marketing')}
            </div>
            {menuItems.slice(4, 8).map((item, index) => (
              <AccordionMenuItem key={index} item={item} level={0} />
            ))}
            <div className="text-sidebar-foreground px-2 pt-3 pb-2 text-xs">
              {t('sidebar.sections.others')}
            </div>
            {menuItems.slice(8).map((item, index) => (
              <AccordionMenuItem key={index} item={item} level={0} />
            ))}
          </Accordion>
        ) : (
          <div className="space-y-1">
            {menuItems.map((item, index) => (
              <CollapsedMenuItem key={index} item={item} />
            ))}
          </div>
        )}
      </nav>
    </div>
  );
}
