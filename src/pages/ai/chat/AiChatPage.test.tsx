import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { server } from '@/test/msw/server';
import { renderWithProviders } from '@/test/utils/render';
import { AiChatPage } from './AiChatPage';

/**
 * 新建对话遇已回收会话（code review 回归）：
 * 网关 DELETE 未知会话返回 404。oracle = 旧 ai-chat.js request() 对任意 404 先清 sessionId
 * 再抛错：本次提示一次并保留消息，下次点击跳过 DELETE 正常新建，不卡在重复失败里。
 */
describe('CRM 智能助手 · 新建对话', () => {
  const SESSION_ID = '00000000-0000-4000-8000-000000000002';

  it('DELETE 404 后清会话但不卡死，第二次点击跳过 DELETE', async () => {
    let deleteCount = 0;
    server.use(
      http.post('/api/crm/ai/sessions', () =>
        HttpResponse.json(
          { code: 0, msg: 'ok', data: { sessionId: SESSION_ID }, success: true },
          { status: 201 },
        ),
      ),
      http.post(
        `/api/crm/ai/sessions/${SESSION_ID}/messages`,
        () =>
          new HttpResponse(
            'event: delta\ndata: {"itemId":"answer","text":"你好"}\n\n' +
              'event: done\ndata: {"status":"completed"}\n\n',
            { headers: { 'Content-Type': 'text/event-stream' } },
          ),
      ),
      http.delete(`/api/crm/ai/sessions/${SESSION_ID}`, () => {
        deleteCount += 1;
        return HttpResponse.json(
          { code: 404, msg: '对话已失效，请新建对话', data: null, success: false },
          { status: 404 },
        );
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<AiChatPage />);

    await user.click(screen.getByTestId('ai-chat-example'));
    await waitFor(() => {
      // assert: 示例问题先走真实会话创建与 SSE 流，拿到可用于 DELETE 的 sessionId
      expect(screen.getByText('你好')).toBeTruthy();
    });

    await user.click(screen.getByTestId('ai-chat-new'));
    await waitFor(() => {
      // assert: 404 文案只提示一次，与旧页「先清 ref 再抛错」的行为一致
      expect(screen.getByText('对话已失效，请新建对话')).toBeTruthy();
    });
    // assert: 404 已清 sessionId，同一会话不会重复收到 DELETE
    expect(deleteCount).toBe(1);
    // assert: 首个 404 保留消息，用户仍能看到刚才的对话
    expect(screen.queryByTestId('ai-chat-example')).toBeNull();

    await user.click(screen.getByTestId('ai-chat-new'));
    await waitFor(() => {
      // assert: 第二次点击跳过 DELETE，本地消息被清空并回到欢迎态
      expect(screen.getByText('新对话已就绪')).toBeTruthy();
    });
    // assert: 只有第一次点击发了 DELETE，第二次已按新对话处理
    expect(deleteCount).toBe(1);
    // assert: 消息清空后欢迎区重新出现
    expect(screen.getByTestId('ai-chat-example')).toBeTruthy();
  });
});
