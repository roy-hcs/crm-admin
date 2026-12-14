import { cleanup, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RebateSettingPage } from './RebateSettingPage';
import { server } from '@/test/msw/server';
import { useUserStore } from '@/store/userStore';

/**
 * CAP-32160/drift-10：账户详情返佣设置 tab。
 * 场景 A：灵活独立定佣卡片视图（paramFillType=3）——mode3 判定分支锚点（轻量）。
 * 场景 B：级差方式(paramFillType=2)行式视图的自定义参数值回显——
 *         HAR 实证（新旧版 getCustomRebate 响应一致，8 条 rebateValue 有值）后
 *         针对页面「值不显示」缺陷的回归锚点：getTraderList 回填 baseRules 与
 *         逐规则 getCustomRebate 异步回填的竞态不得吞掉已返回的值。
 * 初始数据为 JSON 组合查询（getConfig×2 + getCommissionSetting + getUserInfo，
 * 原 oneUserTemplateInfo 为视图端点返回 HTML），MSW 场景按数据源逐个 mock。
 */

// 全局偏好：自定义方案 + 级差方式（行式视图）；账号有上级、层级 lvl1
const COMMISSION_SETTING = {
  code: 0,
  data: {
    commissionType: '2',
    paramFillType: '2',
    notFillType: '2',
    agentEdit: '1',
    editLevel: '',
    viewSubordinate: '1',
    viewGenerations: '',
    allLevel: [],
  },
};

// 交易返佣规则 3 条（其中 2 条有已配置值、1 条上级未设置），手续费/入金各 1 条
const TRADER_LIST = [
  {
    ruleId: 'rule-a',
    ruleName: '交易返佣规则',
    rebateType: 1,
    settleType: 1,
    settleUnit: '1',
    settleValue: 1,
  },
  {
    ruleId: 'rule-b',
    ruleName: 'MT4-回归',
    rebateType: 1,
    settleType: 2,
    settleUnit: '0',
    settleValue: 1,
  },
  {
    ruleId: 'rule-c',
    ruleName: '上级未设置的规则',
    rebateType: 1,
    settleType: 1,
    settleUnit: '1',
    settleValue: 1,
  },
  {
    ruleId: 'rule-d',
    ruleName: '手续费规则',
    rebateType: 2,
    settleType: 1,
    settleUnit: '1',
    settleValue: 1,
  },
  {
    ruleId: 'rule-e',
    ruleName: '入金规则',
    rebateType: 3,
    settleType: 1,
    settleUnit: '1',
    settleValue: 1,
  },
];

// 逐规则自定义参数：rule-a=14/上限15、rule-b=13/上限14、rule-c 上级未设置（全空）
const CUSTOM_REBATE: Record<
  string,
  { rebateValue: number | null; maxRebate: number | null; minRebate: number }
> = {
  'rule-a': { rebateValue: 14, maxRebate: 15, minRebate: 0 },
  'rule-b': { rebateValue: 13, maxRebate: 14, minRebate: 0 },
  'rule-c': { rebateValue: null, maxRebate: null, minRebate: 0 },
  'rule-d': { rebateValue: null, maxRebate: null, minRebate: 0 },
  'rule-e': { rebateValue: null, maxRebate: null, minRebate: 0 },
};

function registerHandlers(paramFillType: string) {
  server.use(
    http.get('*/api/system/config/getConfig', ({ request }) => {
      const key = new URL(request.url).searchParams.get('key');
      if (key === 'sys.rebate.base.setting') return HttpResponse.json('2');
      if (key === 'sys.rebate.level.model2.flat.leapfrog.setting') return HttpResponse.json('2');
      return HttpResponse.text('');
    }),
    http.get('*/api/system/crmRebateCustomerCommission/getCommissionSetting', () =>
      HttpResponse.json({
        ...COMMISSION_SETTING,
        data: { ...COMMISSION_SETTING.data, paramFillType },
      }),
    ),
    http.get('*/api/system/crmUser/getUserInfo', () =>
      HttpResponse.json({
        code: 0,
        data: {
          crmUser: {
            id: 'acc-1',
            inviter: 'inviter-1',
            rebateLevelId: 'lvl1',
            accountType: 2,
            source: '',
            sourceText: '',
            registerSourceText: '',
          },
          userInviter: 'zhang YQAI (555560871)',
        },
      }),
    ),
    http.post('*/api/system/spreadLink/link', () =>
      HttpResponse.json({ code: 0, rows: [], total: 0 }),
    ),
    http.post('*/api/system/crmRebateLevel/getLevelList', () =>
      HttpResponse.json([{ id: 'lvl1', levelName: '1级代理', level: 1 }]),
    ),
    http.post('*/api/system/crmRebateTraderDeal/getTraderList', () =>
      HttpResponse.json(TRADER_LIST),
    ),
    http.post('*/api/system/crmRebateTwoCommissionGroup/getCustomRebate', async ({ request }) => {
      const p = Object.fromEntries(new URLSearchParams(await request.text()));
      const da = CUSTOM_REBATE[p.rebateTraderId] ?? {
        rebateValue: null,
        maxRebate: null,
        minRebate: 0,
      };
      return HttpResponse.json({ code: 0, data: { ...da, hasChildren: false, totalRebate: null } });
    }),
    http.post('*/api/system/crmRebateTwoCommissionGroup/getRuleGroups', () =>
      HttpResponse.json({ code: 0, data: [] }),
    ),
    http.post('*/api/system/crmUserRebateTwo/getUpperInput', () =>
      HttpResponse.json({ code: 0, data: [] }),
    ),
  );
}

beforeEach(() => {
  registerHandlers('2');
});

afterEach(() => {
  cleanup();
  useUserStore.setState({ permissions: null });
});

describe('RebateSettingPage 灵活独立定佣卡片视图(paramFillType=3)', () => {
  it('mode3 下交易返佣区块渲染卡片视图（配置计数 + 设置入口），不渲染行式数值输入', async () => {
    // assert: 交易返佣区出现「已配置(2)」计数与「设置」入口及规则名；行式输入框（回显 14）不存在
    registerHandlers('3');
    renderWithProviders(<RebateSettingPage userId="acc-1" />);

    // 多级异步数据链（getConfig→偏好→getUserInfo→getTraderList→逐规则 getCustomRebate）
    await waitFor(
      () => {
        expect(screen.getByText('已配置(2)')).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
    expect(screen.getByText('交易返佣规则')).toBeInTheDocument();
    // 每张已配置卡片各有一个「设置」入口
    expect(screen.getAllByText('设置').length).toBeGreaterThan(0);
    // 行式视图特征（customValue 输入框回显 14）在卡片模式下不渲染
    expect(screen.queryByDisplayValue('14')).not.toBeInTheDocument();
  });
});

describe('RebateSettingPage 级差方式行式视图回显(paramFillType=2)', () => {
  it('交易返佣自定义参数回显 getCustomRebate 已配置值（14/13），未配置规则显示上级未设置并禁用', async () => {
    // assert: rule-a/rule-b 的输入框回显 14/13 且上限文案 15/14；rule-c 显示「上级未设置」placeholder 且禁用
    renderWithProviders(<RebateSettingPage userId="acc-1" />);

    await waitFor(
      () => {
        expect(screen.getByDisplayValue('14')).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
    expect(screen.getByDisplayValue('13')).toBeInTheDocument();
    expect(screen.getByText('上限：15')).toBeInTheDocument();
    expect(screen.getByText('上限：14')).toBeInTheDocument();
    // 上级未设置的规则（交易 rule-c 及无值的手续费/入金规则）：禁用 + placeholder 提示
    const notSetList = screen.getAllByPlaceholderText('上级未设置，请先设置上级参数');
    expect(notSetList.length).toBeGreaterThan(0);
    notSetList.forEach(el => expect(el).toBeDisabled());
  });

  it(
    '无 commissionChain.edit 权限时卡片「设置」入口不渲染（CAP-32315 键值）',
    { timeout: 20000 },
    async () => {
      // assert: permissions 含旧键 commission1.edit（不含新键）时，已配置卡片无「设置」入口（CAP-32315 换键后旧键不再放行）；
      // assert: permissions 含 commissionChain.edit 时「设置」入口渲染
      registerHandlers('3');
      useUserStore.setState({ permissions: ['system:customer:commission1.edit'] });
      renderWithProviders(<RebateSettingPage userId="acc-1" />);
      await waitFor(
        () => {
          expect(screen.getByText('交易返佣规则')).toBeInTheDocument();
        },
        { timeout: 5000 },
      );
      expect(screen.queryByText('设置')).not.toBeInTheDocument();
      cleanup();

      useUserStore.setState({ permissions: ['system:customer:commissionChain.edit'] });
      renderWithProviders(<RebateSettingPage userId="acc-1" />);
      await waitFor(
        () => {
          expect(screen.getAllByText('设置').length).toBeGreaterThan(0);
        },
        { timeout: 5000 },
      );
    },
  );
});
