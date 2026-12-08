import { RebateBasicSettingsPage } from '@/pages/rebate/basic-settings/RebateBasicSettingsPage';
import { CommissionSettingsPage } from '@/pages/rebate/commisstion-settings/CommissionSettingsPage';
import { DepositRebateSettingsHistoryPage } from '@/pages/rebate/deposit-settings-history/DepositRebateSettingsHistoryPage';
import { DepositRebateSettingsTemplate } from '@/pages/rebate/deposit-settings-template/DepositRebateSettingsTemplate';
import { DepositRebateSettingsPage } from '@/pages/rebate/deposit-settings/DepositRebateSettingsPage';
import { FeeRebateSettingsHistoryPage } from '@/pages/rebate/fee-settings-history/FeeRebateSettingsHistoryPage';
import { FeeRebateSettingsTemplate } from '@/pages/rebate/fee-settings-template/FeeRebateSettingsTemplate';
import { FeeRebateSettingsPage } from '@/pages/rebate/fee-settings/FeeRebateSettingsPage';
import { RebateLevelSettingsPage } from '@/pages/rebate/level-settings/RebateLevelSettingsPage';
import { PipValuePage } from '@/pages/rebate/pip-value/PipValuePage';
import { ProductGroupPage } from '@/pages/rebate/product-group/ProductGroupPage';
import { TradingRebateSettingsHistoryPage } from '@/pages/rebate/trading-settings-history/TradingRebateSettingsHistoryPage';
import { TradingRebateSettingsTemplate } from '@/pages/rebate/trading-settings-template/TradingRebateSettingsTemplate';
import { TradingRebateSettingsPage } from '@/pages/rebate/trading-settings/TradingRebateSettingsPage';
import { RouteObject, useSearchParams } from 'react-router-dom';

const CommissionSettingsPageWrapper = () => {
  const [searchParams] = useSearchParams();
  return <CommissionSettingsPage key={searchParams.get('id')} />;
};

/**
 * Rebate Management routes - corresponds to "返佣管理" menu item
 *
 * Routes:
 * - /rebate/basic-settings              - 基础设置 (Basic Settings)
 * - /rebate/product-groups              - 品种组设置 (Product Group Settings)
 * - /rebate/pip-value                   - 点值设置 (Pip Value Settings)
 * - /rebate/level-settings              - 返佣层级设置 (Rebate Level Settings)
 * - /rebate/trading-settings            - 交易返佣设置 (Trading Rebate Settings)
 * - /rebate/trading-settings-history    - 交易返佣设置历史 (Trading Rebate Settings History)
 * - /rebate/trading-settings-template   - 交易返佣设置模板 (Trading Rebate Settings Template)
 * - /rebate/fee-settings                - 手续费返佣设置 (Fee Rebate Settings)
 * - /rebate/fee-settings-history        - 手续费返佣设置历史 (Fee Rebate Settings History)
 * - /rebate/fee-settings-template       - 手续费返佣设置模板 (Fee Rebate Settings Template)
 * - /rebate/deposit-settings            - 入金返佣设置 (Deposit Rebate Settings)
 * - /rebate/deposit-settings-history    - 入金返佣设置历史 (Deposit Rebate Settings History)
 * - /rebate/deposit-settings-template   - 入金返佣设置模板 (Deposit Rebate Settings Template)
 * - /rebate/commission-settings         - 提成设置 (Commission Settings)
 */
export const rebateRoutes: RouteObject[] = [
  {
    path: '/rebate/pip-value',
    element: <PipValuePage />,
  },
  {
    path: '/rebate/product-groups',
    element: <ProductGroupPage />,
  },
  {
    path: '/rebate/level-settings',
    element: <RebateLevelSettingsPage />,
  },
  {
    path: '/rebate/trading-settings',
    element: <TradingRebateSettingsPage />,
  },
  {
    path: '/rebate/fee-settings',
    element: <FeeRebateSettingsPage />,
  },
  {
    path: '/rebate/fee-settings-history',
    element: <FeeRebateSettingsHistoryPage />,
  },
  {
    path: '/rebate/trading-settings-history',
    element: <TradingRebateSettingsHistoryPage />,
  },
  {
    path: '/rebate/deposit-settings-history',
    element: <DepositRebateSettingsHistoryPage />,
  },
  {
    path: '/rebate/deposit-settings',
    element: <DepositRebateSettingsPage />,
  },
  {
    path: '/rebate/basic-settings',
    element: <RebateBasicSettingsPage />,
  },
  {
    path: '/rebate/trading-settings-template',
    element: <TradingRebateSettingsTemplate />,
  },
  {
    path: '/rebate/fee-settings-template',
    element: <FeeRebateSettingsTemplate />,
  },
  {
    path: '/rebate/deposit-settings-template',
    element: <DepositRebateSettingsTemplate />,
  },
  {
    path: '/rebate/commission-settings',
    element: <CommissionSettingsPageWrapper />,
  },
];
