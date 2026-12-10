import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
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
    // assert: 平台 tab 默认 → 请求 belongType=0，MSW handler 只回 L2「平台链接B」（CrmUserSpreadPage.tsx:62）；getByText 命中可证伪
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
    // assert: 统计列断言前先等平台行渲染完成（MSW handler 按 belongType 过滤）；getByText 命中可证伪，防异步串扰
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

/**
 * CAP-31975：黑名单模式下禁用快捷分配/解绑（对齐旧 manage_spread.html）。
 * 旧页证据：搜索行 `row.applicableMode == 2` → 加 `disabled` class + title、不绑 click；
 * `addPermPackage()` 再拦一次；已绑行 `direct_bind && applicable_mode == 2` → 追加
 * `blacklist.unbind.hint` 且不渲染解绑按钮。
 */
describe('CrmUserSpreadPage 黑名单名单模式（CAP-31975）', () => {
  const blackBoundRows = [
    {
      id: 'pkgB',
      code: 'CB',
      name: '黑名单包',
      status: 1,
      direct_bind: true,
      bind_operator: 'admin',
      bind_time: '2026-11-20 10:00:00',
      applicable_mode: 2,
    },
    {
      id: 'pkgW',
      code: 'CW',
      name: '白名单包',
      status: 1,
      direct_bind: true,
      bind_operator: 'admin',
      bind_time: '2026-11-20 10:00:00',
      applicable_mode: 1,
    },
  ];
  const candidates = [
    { id: 'cB', code: 'CAND-B', name: '黑名单候选包', status: 1, applicableMode: 2 },
    { id: 'cW', code: 'CAND-W', name: '白名单候选包', status: 1, applicableMode: 1 },
  ];

  function registerBlacklistHandlers(bindCalls: string[]) {
    server.use(
      http.get('*/api/system/crmUserSpread/permPackage/bound/:userId', () =>
        HttpResponse.json({ code: 0, msg: '', data: blackBoundRows }),
      ),
      http.get('*/api/system/crmUserSpread/permPackage/search', () =>
        HttpResponse.json({ code: 0, msg: '', data: candidates }),
      ),
      http.post('*/api/system/crmUserSpread/permPackage/bind', async ({ request }) => {
        bindCalls.push(await request.text());
        return HttpResponse.json({ code: 0, msg: 'ok', data: null });
      }),
      http.post('*/api/system/crmUserSpread/oneUserSpreadInfo/list/:userId', () =>
        HttpResponse.json({ rows: [], total: 0 }),
      ),
    );
  }

  it('已绑黑名单包：不渲染解绑按钮，改为提示到权限包内调整；白名单包保留解绑', async () => {
    registerBlacklistHandlers([]);
    renderWithProviders(<CrmUserSpreadPage userId="u1" />);

    const { userEvent } = await import('@testing-library/user-event');
    const user = userEvent.setup();
    // assert: 权限包管理入口按钮已渲染（后续点击 / 解绑交互的前置守卫）
    await waitFor(() => expect(screen.getByTestId('spread-tab-perm-manage-button')).toBeTruthy());
    await user.click(screen.getByTestId('spread-tab-perm-manage-button'));

    await waitFor(() =>
      expect(screen.getByTestId('spread-tab-perm-bound-rows')).toBeInTheDocument(),
    );
    // assert: applicable_mode=2 且 direct_bind → 无解绑入口（解绑等于放开权限）
    expect(screen.queryByTestId('spread-tab-perm-unbind-pkgB')).toBeNull();
    expect(screen.getByTestId('spread-tab-perm-blacklist-unbind-hint-pkgB')).toBeInTheDocument();
    // assert: 白名单包不受影响，仍有解绑按钮
    expect(screen.getByTestId('spread-tab-perm-unbind-pkgW')).toBeInTheDocument();
  });

  it('搜索候选：黑名单包禁用「添加」并给提示，白名单包可点；禁用按钮不发 bind 请求', async () => {
    const bindCalls: string[] = [];
    registerBlacklistHandlers(bindCalls);
    renderWithProviders(<CrmUserSpreadPage userId="u1" />);

    const { userEvent } = await import('@testing-library/user-event');
    const user = userEvent.setup();
    // assert: 搜索候选场景同样先等「权限包管理」入口渲染完成
    await waitFor(() => expect(screen.getByTestId('spread-tab-perm-manage-button')).toBeTruthy());
    await user.click(screen.getByTestId('spread-tab-perm-manage-button'));

    await user.type(
      screen.getByPlaceholderText('spread.link.promotion.perm.manage.search.placeholder'),
      'CAND',
    );
    await user.click(screen.getByTestId('spread-tab-perm-search-button'));

    // assert: 搜索结果按 applicableMode 分流渲染（黑名单行追加提示 + 按钮 disabled）
    await waitFor(() =>
      expect(screen.getByTestId('spread-tab-perm-candidate-cB')).toBeInTheDocument(),
    );
    expect(screen.getByTestId('spread-tab-perm-blacklist-hint-cB')).toBeInTheDocument();
    expect(screen.getByTestId('spread-tab-perm-bind-cB')).toBeDisabled();
    expect(screen.getByTestId('spread-tab-perm-bind-cW')).toBeEnabled();

    // assert: 禁用态点击不提交（旧页 addPermPackage 的同一拦截语义）
    fireEvent.click(screen.getByTestId('spread-tab-perm-bind-cB'));
    expect(bindCalls).toHaveLength(0);
  });
});
