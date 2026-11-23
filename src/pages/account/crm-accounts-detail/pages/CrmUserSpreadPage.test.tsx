import { cleanup, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CrmUserSpreadPage } from './CrmUserSpreadPage';
import { server } from '@/test/msw/server';
import { useUserStore } from '@/store/userStore';

/**
 * P3c 批 5 组件用例：CrmUserSpreadPage 权限包卡片与链接行操作面。
 * oracle = MSW mock 的 bound/list 响应渲染结果：
 * - bound 行：生效/失效徽标（status == 1）；
 * - 链接行操作：编辑/删除仅 belongType=1 渲染，复制链接所有行渲染（旧页 manage_spread
 *   operate formatter 分流语义）。
 */

const boundRows = [
  {
    id: 'pkg1',
    code: 'C1',
    name: '入门包',
    status: 1,
    direct_bind: true,
    bind_operator: 'admin',
    bind_time: '2026-11-18 10:00:00',
  },
  {
    id: 'pkg2',
    code: 'C2',
    name: '失效包',
    status: 0,
    direct_bind: false,
    bind_operator: null,
    bind_time: null,
  },
];

const linkRows = [
  {
    id: 'L1',
    linkName: '个人链接A',
    spreadCode: 'CODE00001',
    linkType: 1,
    belongType: '1',
    linkAddr: 'https://a',
    url: 'https://a',
    channel: '',
    userCount: 3,
    accountCount: 2,
    depositCount: 1,
  },
  {
    id: 'L2',
    linkName: '平台链接B',
    spreadCode: 'CODE00002',
    linkType: 1,
    belongType: '0',
    linkAddr: 'https://b',
    url: 'https://b',
    channel: '',
    userCount: 0,
    accountCount: 0,
    depositCount: 0,
  },
];

/* vaul/jsdom 桩（弹窗内含 RrhDialog） */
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
  server.use(
    // bound/search 后端是 @GetMapping（CrmUserSpreadController.java:138/148），
    // hooks 用 apiGet——mock 必须匹配 GET，POST handler 拦不到会让 bound 列表空渲染
    http.get('*/api/system/crmUserSpread/permPackage/bound/:userId', () =>
      HttpResponse.json({ code: 0, msg: '', data: boundRows }),
    ),
    http.post('*/api/system/crmUserSpread/oneUserSpreadInfo/list/:userId', async ({ request }) => {
      const body = new URLSearchParams(await request.text());
      const belongType = body.get('belongType');
      const rows = linkRows.filter(row => row.belongType === belongType);
      return HttpResponse.json({ rows, total: rows.length });
    }),
    http.get('*/api/system/crmUserSpread/permPackage/search', () =>
      HttpResponse.json({ code: 0, msg: '', data: [] }),
    ),
  );
});

afterEach(() => {
  cleanup();
  useUserStore.setState({ permissions: null });
});

describe('CrmUserSpreadPage（P3c 批 5）', () => {
  it('权限包卡片按 status 渲染生效/失效徽标（对齐旧页 pkg-status-badge 口径）', async () => {
    renderWithProviders(<CrmUserSpreadPage userId="u1" />);

    // assert: bound 列表渲染两张卡（status 1/0 → 生效/失效文案）
    await waitFor(() => {
      expect(screen.getByTestId('spread-tab-bound-pkg1')).toBeInTheDocument();
      expect(screen.getByTestId('spread-tab-bound-pkg2')).toBeInTheDocument();
    });
    // assert: 生效/失效文案各出现一次（bound 段内）
    expect(screen.getAllByText('已生效').length).toBeGreaterThan(0);
    expect(screen.getAllByText('已禁用').length).toBeGreaterThan(0);
  });

  it('链接行操作分流：个人行有编辑+删除，平台行只有复制链接（旧页 belongType 分流）', async () => {
    renderWithProviders(<CrmUserSpreadPage userId="u1" />);

    // 平台 tab 默认：只有平台链接行
    await waitFor(() => {
      expect(screen.getByText('平台链接B')).toBeInTheDocument();
    });
    // assert: 平台行无编辑/删除按钮（belongType=0 条件渲染分支）
    expect(screen.queryByTestId('spread-tab-edit-button')).toBeNull();
    expect(screen.queryByTestId('spread-tab-delete-button')).toBeNull();
    // assert: 复制链接所有行渲染
    expect(screen.getByTestId('spread-tab-copy-L2')).toBeInTheDocument();

    // 切个人 tab
    const { userEvent } = await import('@testing-library/user-event');
    const user = userEvent.setup();
    await user.click(screen.getByTestId('spread-tab-link-tab-personal'));
    await waitFor(() => {
      expect(screen.getByText('个人链接A')).toBeInTheDocument();
    });
    // assert: 个人行渲染编辑/删除（belongType=1 分支）
    expect(screen.getByTestId('spread-tab-edit-button')).toBeInTheDocument();
    expect(screen.getByTestId('spread-tab-delete-button')).toBeInTheDocument();
  });

  it('合并统计列展示 注册/开户/入金 三计数（旧页 formatter userCount/accountCount/depositCount）', async () => {
    renderWithProviders(<CrmUserSpreadPage userId="u1" />);
    await waitFor(() => {
      expect(screen.getByText('平台链接B')).toBeInTheDocument();
    });
    // assert: 统计列 "userCount / accountCount / depositCount" 拼接形态（平台 tab 仅 L2）
    expect(screen.getByText('0 / 0 / 0')).toBeInTheDocument();

    const { userEvent: ue } = await import('@testing-library/user-event');
    const user2 = ue.setup();
    await user2.click(screen.getByTestId('spread-tab-link-tab-personal'));
    await waitFor(() => {
      expect(screen.getByText('个人链接A')).toBeInTheDocument();
    });
    // assert: 个人 tab 切换后统计口径不变（L1 行 3/2/1）
    expect(screen.getByText('3 / 2 / 1')).toBeInTheDocument();
  });
});
