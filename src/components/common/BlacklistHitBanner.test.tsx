import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/utils/render';
import { BlacklistHitBanner } from './BlacklistHitBanner';
import { BlacklistHitItem } from '@/api/hooks/review';

/**
 * 审核详情页黑名单命中横幅（CAP-32154，drift-04 缺口② CAP-31939 口径）：
 * 打开详情即展示命中明细（类型/值/场景/来源/时间），不阻断审核；
 * 来源为黑名单列表（hitSource=1）时提供跳转入口，通用黑名单（=2）为纯文本。
 */

const hit = (overrides: Partial<BlacklistHitItem> = {}): BlacklistHitItem => ({
  btype: 7,
  btypeName: '银行卡',
  hitValue: '6222****1234',
  hitSource: 1,
  sceneCode: 'WITHDRAW',
  hitTime: '2026-12-01 10:00:00',
  ...overrides,
});

describe('BlacklistHitBanner（审核详情黑名单命中横幅）', () => {
  it('渲染标题、命中计数、类型/命中值/场景/时间', () => {
    renderWithProviders(<BlacklistHitBanner hits={[hit()]} />);

    // assert: hits=[1 条] → 标题/命中 1 项/类型/命中值/场景映射/时间 全部渲染（BlacklistHitBanner.tsx:19-21 空值早退、:27-30 标题计数、:33-68 逐行明细）
    expect(screen.getByText('黑名单命中')).toBeInTheDocument();
    expect(screen.getByText('命中 1 项')).toBeInTheDocument();
    expect(screen.getByText('银行卡')).toBeInTheDocument();
    expect(screen.getByText('6222****1234')).toBeInTheDocument();
    expect(screen.getByText('出金申请拦截')).toBeInTheDocument();
    expect(screen.getByText('2026-12-01 10:00:00')).toBeInTheDocument();
  });

  it('多条命中逐行展示且计数正确', () => {
    renderWithProviders(
      <BlacklistHitBanner
        hits={[
          hit(),
          hit({ btype: 4, btypeName: 'IP/CIDR', hitValue: '1.2.3.4', sceneCode: 'WITHDRAW' }),
        ]}
      />,
    );

    // assert: hits=[2 条] → 计数 2 且两条明细各自渲染（BlacklistHitBanner.tsx:29 count=hits.length、:33 hits.map 逐行）
    expect(screen.getByText('命中 2 项')).toBeInTheDocument();
    expect(screen.getByText('IP/CIDR')).toBeInTheDocument();
    expect(screen.getByText('1.2.3.4')).toBeInTheDocument();
  });

  it('hitSource=1 渲染可点击的黑名单列表入口并触发回调', async () => {
    const onOpenBlacklist = vi.fn();
    renderWithProviders(<BlacklistHitBanner hits={[hit()]} onOpenBlacklist={onOpenBlacklist} />);

    // assert: hitSource=1 且传 onOpenBlacklist → 渲染可点击 button 且点击回调恰好 1 次（BlacklistHitBanner.tsx:49-57 双层三元 + onClick）
    const link = screen.getByRole('button', { name: '黑名单列表' });
    await userEvent.click(link);
    expect(onOpenBlacklist).toHaveBeenCalledTimes(1);
  });

  it('hitSource=2 通用黑名单为纯文本，无跳转入口', () => {
    renderWithProviders(
      <BlacklistHitBanner hits={[hit({ hitSource: 2 })]} onOpenBlacklist={vi.fn()} />,
    );

    // assert: hitSource=2 → 走纯文本分支且无 button 入口（BlacklistHitBanner.tsx:49 条件为假 → :61-65）
    expect(screen.getByText('通用黑名单')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '黑名单列表' })).not.toBeInTheDocument();
  });

  it('无 onOpenBlacklist 时入口降级为纯文本', () => {
    renderWithProviders(<BlacklistHitBanner hits={[hit()]} />);

    // assert: hitSource=1 但未传 onOpenBlacklist → 降级为 span 纯文本、无 button（BlacklistHitBanner.tsx:50 三元为假 → :59）
    expect(screen.getByText('黑名单列表')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '黑名单列表' })).not.toBeInTheDocument();
  });

  it('未知 sceneCode 回退显示原值', () => {
    renderWithProviders(<BlacklistHitBanner hits={[hit({ sceneCode: 'NEW_SCENE' })]} />);

    // assert: 未知 sceneCode → i18n defaultValue 回退显示原值（BlacklistHitBanner.tsx:46 defaultValue: hit.sceneCode）
    expect(screen.getByText('NEW_SCENE')).toBeInTheDocument();
  });

  it('无命中（null/undefined/空数组）不渲染', () => {
    // assert: hits=null / [] → 组件返回 null、容器为空 DOM（BlacklistHitBanner.tsx:19-21 !hits?.length 早退）
    const { container, rerender } = renderWithProviders(<BlacklistHitBanner hits={null} />);
    expect(screen.queryByText('黑名单命中')).not.toBeInTheDocument();

    rerender(<BlacklistHitBanner hits={[]} />);
    expect(screen.queryByText('黑名单命中')).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });
});
