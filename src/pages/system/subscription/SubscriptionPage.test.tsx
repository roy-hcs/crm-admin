import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/utils/render';
import { server } from '@/test/msw/server';
import { useUserStore } from '@/store/userStore';
import type { SubscriptionInfo } from '@/api/hooks/system/subscription';
import { SubscriptionPage } from './SubscriptionPage';

/**
 * 订阅管理页面集成用例。
 * oracle = 当前实现的可观测输出：MSW 捕获的 `/system/subscription/info` 请求、
 * DOM 回显（套餐/配额/功能树/活跃统计）与交互（树收起、直方图悬停提示）。
 */

const capturedUrls: string[] = [];

function registerInfoHandler(payload: {
  code?: number;
  msg?: string;
  data: SubscriptionInfo | null;
}) {
  server.use(
    http.get('*/api/system/subscription/info', ({ request }) => {
      capturedUrls.push(request.url);
      return HttpResponse.json({
        code: payload.code ?? 0,
        msg: payload.msg ?? 'ok',
        data: payload.data,
      });
    }),
  );
}

const baseInfo: SubscriptionInfo = {
  planDisplayName: '旗舰版套餐',
  subStatus: 'active',
  planExpiresAt: '2027-01-01',
  daysRemaining: 30,
  quotas: [
    { displayName: 'CRM 账户', used: 12, total: 100, unit: '个' },
    { displayName: '存储空间', used: 2.5, total: null, unit: 'GB' },
  ],
  capabilities: [
    {
      displayName: '基础功能',
      source: 'plan',
      children: [
        { displayName: '客户管理', source: 'plan' },
        { displayName: '高级报表', source: 'capability', expiry: '2027-03-01', daysLeft: 60 },
      ],
    },
  ],
  userActivityEnabled: false,
  userActivityStats: null,
};

beforeEach(() => {
  capturedUrls.length = 0;
});

afterEach(() => {
  useUserStore.setState({ permissions: null });
});

describe('SubscriptionPage 基础渲染', () => {
  it('请求 /system/subscription/info 并渲染套餐、配额、功能树；开关关闭时不渲染活跃统计', async () => {
    registerInfoHandler({ data: baseInfo });
    renderWithProviders(<SubscriptionPage />);

    // assert: 首屏请求真实端点（useSubscriptionInfo → apiGet '/system/subscription/info'）
    await waitFor(() => expect(capturedUrls.length).toBe(1));
    expect(capturedUrls[0]).toContain('/api/system/subscription/info');

    // assert: 套餐及状态回显（PlanStatusCard：名称 / 到期日 / 剩余天数）
    expect(await screen.findByText('旗舰版套餐')).toBeInTheDocument();
    expect(screen.getByText('2027-01-01')).toBeInTheDocument();
    expect(screen.getByText('30 天')).toBeInTheDocument();
    // assert: 状态标签按 subStatus=active 映射为「使用中」
    expect(screen.getByTestId('subscription-status-tag')).toHaveTextContent('使用中');

    // assert: 配额有上限显示 used / total unit，按需型仅显示已用量（QuotaCard）
    const quotaItems = screen.getAllByTestId('subscription-quota-item');
    expect(quotaItems).toHaveLength(2);
    expect(quotaItems[0].textContent).toContain('12 / 100 个');
    expect(quotaItems[1].textContent).toContain('2.5 GB');

    // assert: 功能树展示套餐内含 / 加购标签与到期日（CapabilityCard）
    expect(screen.getByText('基础功能')).toBeInTheDocument();
    expect(screen.getByText('客户管理')).toBeInTheDocument();
    expect(screen.getByText('高级报表')).toBeInTheDocument();
    expect(screen.getByText('2027-03-01')).toBeInTheDocument();
    expect(screen.getAllByText('套餐内含')).toHaveLength(2);
    expect(screen.getByText('加购')).toBeInTheDocument();

    // assert: userActivityEnabled=false → 不渲染用户活跃统计卡片
    expect(screen.queryByTestId('subscription-activity-card')).toBeNull();
  });

  it('功能树节点可收起 / 展开', async () => {
    registerInfoHandler({ data: baseInfo });
    const user = userEvent.setup();
    renderWithProviders(<SubscriptionPage />);

    // assert: 等待数据渲染后再操作树节点
    expect(await screen.findByText('基础功能')).toBeInTheDocument();
    expect(screen.getByText('客户管理')).toBeInTheDocument();

    await user.click(screen.getByTestId('subscription-capability-toggle'));
    // assert: 收起后子节点隐藏（collapsed 分支不渲染 children）
    expect(screen.queryByText('客户管理')).toBeNull();

    await user.click(screen.getByTestId('subscription-capability-toggle'));
    // assert: 再次点击恢复展开
    expect(screen.getByText('客户管理')).toBeInTheDocument();
  });

  it('data 为 null 时展示「订阅信息暂不可用」占位', async () => {
    registerInfoHandler({ data: null });
    renderWithProviders(<SubscriptionPage />);

    // assert: code=0 且 data=null → subEmpty 分支展示不可用提示
    expect(await screen.findByText('订阅信息暂不可用')).toBeInTheDocument();
    // assert: 不渲染套餐/配额/功能卡片
    expect(screen.queryByTestId('subscription-plan-card')).toBeNull();
    expect(screen.queryByTestId('subscription-quota-card')).toBeNull();
    expect(screen.queryByTestId('subscription-capability-card')).toBeNull();
  });

  it('接口 code 非 0 时展示后端错误文案', async () => {
    registerInfoHandler({ code: 500, msg: '订阅数据同步失败', data: null });
    renderWithProviders(<SubscriptionPage />);

    // assert: data.code !== 0 → 错误分支优先展示 msg（SubscriptionPage loadFailed）
    expect(await screen.findByText('订阅数据同步失败')).toBeInTheDocument();
    expect(screen.getByTestId('subscription-error')).toBeInTheDocument();
    expect(screen.queryByTestId('subscription-empty')).toBeNull();
  });
});

describe('SubscriptionPage 权限门控', () => {
  it('无 system:subscription:view 权限时展示无权限占位且不请求接口', async () => {
    useUserStore.setState({ permissions: ['system:country:edit'] });
    registerInfoHandler({ data: baseInfo });
    renderWithProviders(<SubscriptionPage />);

    // assert: canView=false → 渲染无权限占位（subscriptionPage.noPermission）
    expect(await screen.findByTestId('subscription-no-permission')).toHaveTextContent(
      '暂无查看订阅信息的权限',
    );
    // assert: 查询被 enabled:false 禁用，不发 /system/subscription/info 请求（避免 403 toast）
    expect(capturedUrls).toHaveLength(0);
    // assert: 不渲染套餐/配额/功能卡片
    expect(screen.queryByTestId('subscription-plan-card')).toBeNull();
    expect(screen.queryByTestId('subscription-quota-card')).toBeNull();
    expect(screen.queryByTestId('subscription-capability-card')).toBeNull();
  });

  it('命中 system:subscription:view 权限时正常请求并渲染页面', async () => {
    useUserStore.setState({ permissions: ['system:subscription:view'] });
    registerInfoHandler({ data: baseInfo });
    renderWithProviders(<SubscriptionPage />);

    // assert: 权限命中 → 正常请求并展示套餐名称
    expect(await screen.findByText('旗舰版套餐')).toBeInTheDocument();
    expect(capturedUrls).toHaveLength(1);
    // assert: 不渲染无权限占位
    expect(screen.queryByTestId('subscription-no-permission')).toBeNull();
  });
});

describe('SubscriptionPage 用户活跃统计', () => {
  it('开关开启但无统计数据时展示「暂无统计数据」', async () => {
    registerInfoHandler({
      data: { ...baseInfo, userActivityEnabled: true, userActivityStats: null },
    });
    renderWithProviders(<SubscriptionPage />);

    // assert: userActivityEnabled=true 渲染卡片，stats=null 展示 nodata 占位
    expect(await screen.findByTestId('subscription-activity-card')).toBeInTheDocument();
    expect(screen.getByText('暂无统计数据')).toBeInTheDocument();
    // assert: 无 stats 时不渲染环形图与直方图
    expect(screen.queryByTestId('subscription-activity-donut')).toBeNull();
    expect(screen.queryByTestId('subscription-activity-histogram')).toBeNull();
  });

  it('渲染指标、环形图与 365 根柱状图，悬停显示日期/天数/人数/状态', async () => {
    registerInfoHandler({
      data: {
        ...baseInfo,
        userActivityEnabled: true,
        userActivityStats: {
          statDate: '2026-11-22',
          activeWindowDays: 60,
          totalUsers: 1234,
          activeUsers: 1000,
          inactiveUsers: 234,
          activeRate: '81.04',
          bucketCounts: { '50': 5, '100': 2 },
        },
      },
    });
    renderWithProviders(<SubscriptionPage />);

    // assert: 三项指标与日期回显（windowDays=60 → 近 60 天；千分位格式化）
    expect(await screen.findByText('近 60 天')).toBeInTheDocument();
    expect(screen.getByTestId('subscription-activity-card').textContent).toContain(
      '昨日 · 2026-11-22',
    );
    expect(screen.getByText('1,000')).toBeInTheDocument();
    expect(screen.getByText('234')).toBeInTheDocument();

    // assert: 环形图总人数 1,234、活跃占比 81.04%
    expect(screen.getByTestId('subscription-activity-donut')).toHaveTextContent('1,234');
    expect(screen.getByText('81.04%')).toBeInTheDocument();

    // assert: 直方图固定 365 根柱（0~364 天），窗口期 60 在 (0,365) 内绘制 1 条分界虚线
    const svg = screen.getByTestId('subscription-activity-histogram');
    expect(svg.querySelectorAll('rect')).toHaveLength(365);
    expect(svg.querySelectorAll('line')).toHaveLength(1);

    // 模拟 svg 尺寸后触发悬停：clientX=50 → dayIndex=50（< 60 活跃），桶 50 人数 5
    const rect = {
      x: 0,
      y: 0,
      width: 365,
      height: 160,
      top: 0,
      left: 0,
      right: 365,
      bottom: 160,
      toJSON: () => ({}),
    } as DOMRect;
    svg.getBoundingClientRect = () => rect;
    if (svg.parentElement) {
      svg.parentElement.getBoundingClientRect = () => rect;
    }
    fireEvent.mouseMove(svg, { clientX: 50, clientY: 40 });

    // assert: 2026-11-22 前 50 天 = 10月3日，活跃状态，人数 5（ActivityHistogram tip）
    expect(await screen.findByTestId('subscription-activity-tip')).toHaveTextContent(
      '10月3日（50天前）：5 人 · 活跃',
    );

    fireEvent.mouseLeave(svg);
    // assert: 移出后 tooltip 消失
    expect(screen.queryByTestId('subscription-activity-tip')).toBeNull();
  });
});
