import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PersonalLinkForm } from './PersonalLinkForm';
import { server } from '@/test/msw/server';
import { useUserStore } from '@/store/userStore';

/**
 * P3c 批 4a 组件用例：PersonalLinkForm 校验面与编辑锁定面。
 *
 * ⚠️ 新增 happy-path（提交载荷 JSON 捕获）在 REQ-1 域名端点落地前不可达——
 * 域名候选为空 → platformWeb 校验必拦 → add 请求不会发出。本文件如实只测可达面：
 * ① 空表单提交被拦（必填/编码格式）；
 * ② 编码不合法（纯数字）按旧页 isSpreadCode 正则拦截；
 * ③ 编辑态锁定面（归属人/编码 disabled，随机按钮不渲染）。
 * REQ-1 落地后补 happy-path（载荤断言 belongType=1/visibleRange=3/sort=1/leverListStr）。
 */

/* vaul/jsdom 环境缺口桩（同 P3b harness，RrhDialog 底层是 vaul drawer） */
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

const capturedAdds: string[] = [];

beforeEach(() => {
  capturedAdds.length = 0;
  server.use(
    http.post('*/api/system/spreadLink/add', async ({ request }) => {
      capturedAdds.push(await request.text());
      return HttpResponse.json({ code: 0, msg: 'ok', data: null });
    }),
    http.post('*/api/system/spreadLink/checkCodeUnique', async () => {
      // remote 约定："0" = 唯一
      return HttpResponse.text('0');
    }),
    // 表单候选数据源（REQ-1 域名未落地 → 空；其余给最小 mock）
    http.post('*/api/system/mtService/servers', () =>
      HttpResponse.json([{ id: 'srv1', aliasName: 'Veltrix-Live', serviceType: 1 }]),
    ),
    http.get('*/api/system/spreadLink/getServerAccountTypes', () =>
      HttpResponse.json({
        code: 0,
        msg: 'ok',
        data: {
          srv1: {
            serverId: 'srv1',
            serverName: 'Veltrix-Live',
            serviceType: 1,
            typeList: [{ associationId: 'a1', typeId: 'T1', typeName: 'Cent', lever: ['100'] }],
          },
        },
      }),
    ),
    http.get('*/api/system/spreadLink/getOwnerAuthorizedResources', () =>
      HttpResponse.json({
        code: 0,
        msg: 'ok',
        data: {
          serverIds: ['srv1'],
          accountTypeKeys: ['srv1:T1'],
          lever: ['100'],
          accountGroupIds: [],
          roleIds: [],
          walletCurrencies: [],
        },
      }),
    ),
    http.get('*/api/system/config/*', () => HttpResponse.text('1')),
    http.get('*/api/system/spreadLink/configWebsites*', () => HttpResponse.json([])),
    http.post('*/api/system/crmUser/listBase', () =>
      HttpResponse.json({
        rows: [{ id: 'u1', name: '张三', showId: '555555001' }],
        total: 1,
      }),
    ),
    http.post('*/api/system/role/list', () =>
      HttpResponse.json({ code: 0, msg: '', total: 0, rows: [] }),
    ),
    http.post('*/api/system/crmDealAccountGroup/list', () =>
      HttpResponse.json({ code: 0, msg: '', total: 0, rows: [] }),
    ),
    http.post('*/api/system/currency/list', () =>
      HttpResponse.json({ code: 0, msg: '', total: 0, rows: [] }),
    ),
  );
});

afterEach(() => {
  cleanup();
  useUserStore.setState({ permissions: null });
});

describe('PersonalLinkForm（P3c 批 4a）', () => {
  it('空表单提交被拦：域名/归属人/编码必填提示可见，add 请求不发出', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <PersonalLinkForm open setOpen={() => {}} mode="add" onSuccess={() => {}} />,
    );

    fireEvent.click(screen.getByText('确认'));
    await waitFor(() => {
      // assert: 域名候选为空（REQ-1 未落地）→ platformWeb 必填错误可见
      expect(screen.getAllByText(/不能为空/).length).toBeGreaterThanOrEqual(3);
    });
    // assert: 校验拦截后 add 端点零请求（PersonalLinkForm validateForm 失败即 return）
    expect(capturedAdds).toHaveLength(0);
    void user;
  });

  it('编码为纯数字时按 isSpreadCode 正则拦截（旧页 :394 需字母数字组合）', async () => {
    renderWithProviders(
      <PersonalLinkForm open setOpen={() => {}} mode="add" onSuccess={() => {}} />,
    );

    const codeInput = screen.getByTestId('spread-link-personal-code') as HTMLInputElement;
    fireEvent.change(codeInput, { target: { value: '1234567890' } });
    fireEvent.click(screen.getByText('确认'));

    // assert: SPREAD_CODE_PATTERN 否定前瞻（(?![0-9]+$)）拦纯数字，提示可见
    await waitFor(() => {
      expect(screen.getByText('格式错误，仅限32个字符以内英文和数字组合')).toBeInTheDocument();
    });
    // assert: 校验拦截 → add 零请求
    expect(capturedAdds).toHaveLength(0);
  });

  it('编辑态锁定面：归属人与编码 disabled、随机按钮不渲染（旧页 editPersonalLink :221/:237/:240）', () => {
    renderWithProviders(
      <PersonalLinkForm
        open
        setOpen={() => {}}
        mode="edit"
        item={{
          id: 'L1',
          linkName: '老链接',
          spreadCode: 'ABCDE12345',
          linkType: 1,
          belongType: '1',
          linkAddr: '',
          channel: '',
          sort: 1,
          userId: 'u1',
          userName: '张三',
          showId: '555555001',
          visibleRange: 3,
          useableRange: 1,
          accounts: null,
          accountGroup: 'g1',
          defaultRole: 1,
          serverId: null,
          lever: null,
          platformWeb: 'w1',
          userIds: 'u1',
          roles: null,
          rebateLevel: null,
          nameLanguageListStr: null,
          currencyListStr: '["USD"]',
          createByName: null,
          createTime: null,
          modifyTime: null,
        }}
        onSuccess={() => {}}
      />,
    );

    // assert: 归属人锁定输入框（isEdit 分支渲染 owner-locked 且 disabled）
    const ownerLocked = screen.getByTestId('spread-link-personal-owner-locked') as HTMLInputElement;
    expect(ownerLocked.disabled).toBe(true);
    expect(ownerLocked.value).toBe('张三 (555555001)');
    // assert: 编码锁定（isEdit disabled）且值回显
    const codeInput = screen.getByTestId('spread-link-personal-code') as HTMLInputElement;
    expect(codeInput.disabled).toBe(true);
    expect(codeInput.value).toBe('ABCDE12345');
    // assert: 随机生成按钮不渲染（旧页 btnRandomCode disabled，React 侧直接不渲染）
    expect(screen.queryByTestId('spread-link-personal-code-random')).toBeNull();
    // assert: 链接类型固定直客（RadioGroup value=1 且 disabled）
    const directRadio = screen.getByTestId('spread-link-personal-type-direct') as HTMLInputElement;
    expect(directRadio.disabled).toBe(true);
  });
});
