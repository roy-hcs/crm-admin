import { cleanup, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SpreadLinksPage } from './SpreadLinksPage';
import { server } from '@/test/msw/server';
import { useUserStore } from '@/store/userStore';

/**
 * P3c 批 3 组件用例：SpreadLinksPage 双 tab 请求口径 + 工具栏权限门控。
 * oracle = MSW 捕获的 /system/spreadLink/list 请求 body（belongType 随 tab 切换）
 * 与按钮渲染集（HasPerm 门控：permissions 集合内显示、集合外隐藏）。
 *
 * GOLDEN-REF（2026-12-09 / 整理 #4）：本文件是 AGENTS.md §6 的 few-shot 标准件（dom / integration 标杆）。
 * 纪律全文见 AGENTS.md §6 与 docs/REACT-TEST-INFRA-CHECKLIST.md，引用不复制。
 * 对账判据：scripts/verify-golden.json（V10 追溯 / MUT-G2 变异）。
 * kb_ref / caseId 尚未回填（C1=A 已定通道；正式补引用须按 AGENTS.md §7 走 dry-run + 正式编号），不得自行编 ID 或补引用。
 */

const captured: string[] = [];

function registerListHandler() {
  server.use(
    http.post('*/api/system/spreadLink/list', async ({ request }) => {
      captured.push(await request.text());
      return HttpResponse.json({ rows: [], total: 0 });
    }),
    http.get('*/api/system/config/getConfig', () => HttpResponse.text('1')),
    http.post('*/api/system/crmUser/listBase', () => HttpResponse.json({ rows: [], total: 0 })),
  );
}

/* vaul/jsdom 桩（RrhDialog 在 DeleteConfirm 弹窗内；Tab 按钮不触发 vaul，桩保平安） */
HTMLElement.prototype.setPointerCapture = () => {};
HTMLElement.prototype.releasePointerCapture = () => {};
const __origGCS = window.getComputedStyle.bind(window);
window.getComputedStyle = (el, ...args) => {
  const style = __origGCS(el, ...args);
  if (style) {
    for (const v of ['transform', 'webkitTransform', 'mozTransform'] as const) {
      const cur = (style as unknown as Record<string, unknown>)[v];
      if (typeof cur === 'undefined') {
        Object.defineProperty(style, v, { value: '', configurable: true });
      }
    }
  }
  return style;
};

beforeEach(() => {
  captured.length = 0;
  registerListHandler();
});

afterEach(() => {
  cleanup();
  useUserStore.setState({ permissions: null });
});

describe('SpreadLinksPage（P3c 批 3）', () => {
  it('平台 tab 列表请求 belongType=0；切个人 tab 后 belongType=1（对齐旧页双 tab 口径）', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SpreadLinksPage />);

    // assert: mount 即发平台 tab 请求（useState 初始 tab=platform → belongType=0）
    await waitFor(() => expect(captured.length).toBe(1));
    expect(new URLSearchParams(captured[0]).get('belongType')).toBe('0');

    await user.click(screen.getByTestId('spread-link-tab-personal'));

    // assert: 切 tab 重置条件并按 belongType=1 重查（SpreadLinksPage tab onClick setTab）
    await waitFor(() => expect(captured.length).toBe(2));
    expect(new URLSearchParams(captured[1]).get('belongType')).toBe('1');
  });

  it('个人 tab 显示归属人/账号范围搜索字段，平台 tab 不显示（对齐旧页 userIdDiv/accountsDiv 显隐）', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SpreadLinksPage />);

    // assert: 先等到 mount 首请求落地（SpreadLinksPage.tsx:83-97 useSpreadLinkList enabled:true），
    // 再判条件渲染；captured.length===1 可证伪，避免把挂载请求误算成切 tab 请求
    await waitFor(() => expect(captured.length).toBe(1));
    // assert: 平台 tab 无归属人选择器（tab === 'personal' 条件渲染分支）
    expect(screen.queryByTestId('spread-link-owner-picker')).toBeNull();

    await user.click(screen.getByTestId('spread-link-tab-personal'));
    // assert: 个人 tab 渲染归属人与账号范围选择器
    await waitFor(() => {
      expect(screen.getByTestId('spread-link-owner-picker')).toBeInTheDocument();
      expect(screen.getByTestId('spread-link-account-scope-picker')).toBeInTheDocument();
    });
  });

  it('权限门控：permissions 命中才渲染工具栏按钮（REQ-4 落地后生效；null 全放行）', async () => {
    useUserStore.setState({
      permissions: ['system:spreadLink:add', 'system:spreadLink:accountLimit'],
    });
    renderWithProviders(<SpreadLinksPage />);

    // assert: mount 首请求落地后再判门控渲染（SpreadLinksPage.tsx:83-97 enabled:true；
    // HasPerm 按 permissions 集合过滤工具栏按钮）；captured.length===1 可证伪
    await waitFor(() => expect(captured.length).toBe(1));
    // assert: 集合内权限按钮渲染（add/accountLimit 命中）
    expect(screen.getByTestId('spread-link-add-platform-button')).toBeInTheDocument();
    expect(screen.getByTestId('spread-link-open-account-button')).toBeInTheDocument();
    // assert: 集合外权限按钮隐藏（preference/permPackage 不在 permissions）
    expect(screen.queryByTestId('spread-link-preference-button')).toBeNull();
    expect(screen.queryByTestId('spread-link-perm-package-button')).toBeNull();
  });

  it('permissions 为 null（REQ-4 未落地）时工具栏按钮全部可见（门控关闭不回归现有行为）', async () => {
    useUserStore.setState({ permissions: null });
    renderWithProviders(<SpreadLinksPage />);

    // assert: mount 首请求落地后再判 null 放行（useHasPerm null → true，工具栏按钮全渲染）；
    // captured.length===1 可证伪，防异步串扰把上一例请求算进本例
    await waitFor(() => expect(captured.length).toBe(1));
    // assert: 门控关闭态全放行（useHasPerm null → true）
    expect(screen.getByTestId('spread-link-add-platform-button')).toBeInTheDocument();
    expect(screen.getByTestId('spread-link-preference-button')).toBeInTheDocument();
    expect(screen.getByTestId('spread-link-perm-package-button')).toBeInTheDocument();
  });
});
