import { Fragment } from 'react';
import { http, HttpResponse } from 'msw';
import { Toaster } from 'sonner';
import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll } from 'vitest';
import { Header } from './Header';
import { renderWithProviders } from '@/test/utils/render';
import { server } from '@/test/msw/server';

/**
 * 顶栏 AI 入口 status 探测语义（code review 回归）：
 * React Query v5 refetch() 失败是 resolve（带 isError）不 reject，catch 里的 statusFailed 不可达；
 * 失败必须提示 statusFailed，灰度关闭才提示后端 reason（旧「不可使用」会误导为无权限）。
 */
describe('Header 顶栏 AI 入口', () => {
  beforeAll(() => {
    // TabNavigation 的 useEffect 用 scrollIntoView，jsdom 未实现；本用例只关心顶栏入口
    if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
  });

  it('status 探测失败提示 statusFailed，不误报灰度不可用', async () => {
    server.use(
      http.get('/api/crm/ai/status', () =>
        HttpResponse.json({ code: 500, msg: 'boom' }, { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(
      // App.tsx 的 Toaster 在测试树外，自包含挂载以断言 toast 文案
      <Fragment>
        <Toaster position="top-center" />
        <Header />
      </Fragment>,
    );

    // assert: 点击顶栏 AI 入口后弹出探测失败文案，而不是「当前用户不可使用」
    await user.click(screen.getByTestId('header-ai-chat-entry'));
    await waitFor(() => {
      expect(screen.getByText('无法检查智能助手状态，请重新登录或检查 CRM 服务')).toBeTruthy();
    });
    expect(screen.queryByText('当前用户不可使用智能助手，请检查配置或重新登录')).toBeNull();
  });

  it('灰度关闭时提示后端 reason', async () => {
    server.use(
      http.get('/api/crm/ai/status', () =>
        HttpResponse.json({
          code: 0,
          msg: '操作成功',
          data: { available: false, reason: '当前 CRM 未开启智能助手' },
          success: true,
        }),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(
      // App.tsx 的 Toaster 在测试树外，自包含挂载以断言 toast 文案
      <Fragment>
        <Toaster position="top-center" />
        <Header />
      </Fragment>,
    );

    // assert: 可用但灰度关闭时展示后端 reason，不误报探测失败
    await user.click(screen.getByTestId('header-ai-chat-entry'));
    await waitFor(() => {
      expect(screen.getByText('当前 CRM 未开启智能助手')).toBeTruthy();
    });
  });
});
