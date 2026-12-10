import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/utils/render';
import { BlacklistWarnConfirmDialog } from './BlacklistWarnConfirmDialog';

/**
 * 审核提交命中黑名单（code=301 WARN）确认框（CAP-32154，CAP-17682 口径）：
 * 展示服务端命中明细文案，确认继续审核（调用方重试），取消则不提交。
 */
describe('BlacklistWarnConfirmDialog（黑名单命中确认框）', () => {
  const message = '检测到以下黑名单命中项：银行卡: 6222****1234。点击确认继续，取消则不提交审核。';

  it('渲染标题与服务端命中明细文案', () => {
    renderWithProviders(
      <BlacklistWarnConfirmDialog
        open
        onOpenChange={() => {}}
        message={message}
        onConfirm={vi.fn()}
      />,
    );

    // RrhDialog 的 sr-only DialogDescription 会复制标题文本，用 heading 角色锁定可见标题
    // assert: open=true + message → 可见标题/服务端明细/确认/取消 全部渲染（BlacklistWarnConfirmDialog.tsx:24-37 RrhDialog、:35 message）
    expect(screen.getByRole('heading', { name: '黑名单命中提醒' })).toBeInTheDocument();
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByText('确认')).toBeInTheDocument();
    expect(screen.getByText('取消')).toBeInTheDocument();
  });

  it('open=false 不渲染', () => {
    renderWithProviders(
      <BlacklistWarnConfirmDialog
        open={false}
        onOpenChange={() => {}}
        message={message}
        onConfirm={vi.fn()}
      />,
    );

    // assert: open=false → RrhDialog 不挂载内容、标题不可见（BlacklistWarnConfirmDialog.tsx:26 open 透传）
    expect(screen.queryByText('黑名单命中提醒')).not.toBeInTheDocument();
  });

  it('点击确认触发 onConfirm（重试由调用方携带 ignoreBlacklistCheck）', async () => {
    const onConfirm = vi.fn();
    renderWithProviders(
      <BlacklistWarnConfirmDialog
        open
        onOpenChange={() => {}}
        message={message}
        onConfirm={onConfirm}
      />,
    );

    // jsdom 的 matchMedia 桩命中 RrhDialog Drawer 分支：Radix Close 包住内层 div，
    // 点击按钮元素不冒泡进内层 onClick——点文本节点对 Dialog/Drawer 两分支都成立
    // assert: 点击「确认」→ onConfirm 调用 1 次（BlacklistWarnConfirmDialog.tsx:32 onConfirm 透传 RrhDialog）
    await userEvent.click(screen.getByText('确认'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('点击取消回调 onOpenChange(false)', async () => {
    const onOpenChange = vi.fn();
    renderWithProviders(
      <BlacklistWarnConfirmDialog
        open
        onOpenChange={onOpenChange}
        message={message}
        onConfirm={vi.fn()}
      />,
    );

    // assert: 点击「取消」→ onOpenChange(false)，不提交审核（BlacklistWarnConfirmDialog.tsx:31 onCancel）
    await userEvent.click(screen.getByText('取消'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
