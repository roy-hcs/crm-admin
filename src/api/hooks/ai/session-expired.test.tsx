import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/test/msw/server';
import { AiChatSessionExpiredError, closeAiChatSession, streamAiChatMessages } from './api';

/**
 * 会话失效 404 自愈信号（code review 回归）：
 * 网关空闲回收后 sessionId 一律 404，旧 ai-chat.js 收到 404 清 sessionId 下次自动重建。
 * 接口层须抛专用错误让页面识别，而不是普通 Error（页面据此清 sessionIdRef）。
 *
 * 为何是 .tsx：api.ts 顶层引用 i18n（引用 document），node 环境导入会报错，同 client.flatten.test.tsx。
 */
describe('智能助手会话失效信号', () => {
  const SESSION_ID = '00000000-0000-4000-8000-000000000001';

  it('消息端点 404 抛 AiChatSessionExpiredError', async () => {
    server.use(
      http.post(`/api/crm/ai/sessions/${SESSION_ID}/messages`, () =>
        HttpResponse.json(
          { code: 404, msg: '对话已失效，请新建对话', data: null, success: false },
          { status: 404 },
        ),
      ),
    );

    // assert: 404 抛专用错误，页面据此清 sessionId 自动重建（旧页同口径）
    await expect(
      streamAiChatMessages({ sessionId: SESSION_ID, message: 'hi', onEvent: () => {} }),
    ).rejects.toBeInstanceOf(AiChatSessionExpiredError);
  });

  it('非 404 的 JSON 错误仍是普通 Error', async () => {
    server.use(
      http.post(`/api/crm/ai/sessions/${SESSION_ID}/messages`, () =>
        HttpResponse.json(
          { code: 502, msg: '无法连接 CRM 智能助手服务，请检查网关是否启动', success: false },
          { status: 502 },
        ),
      ),
    );

    // assert: 502 不触发会话自愈，只展示后端 msg
    const error = await streamAiChatMessages({
      sessionId: SESSION_ID,
      message: 'hi',
      onEvent: () => {},
    }).catch(e => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(AiChatSessionExpiredError);
    expect(error.message).toBe('无法连接 CRM 智能助手服务，请检查网关是否启动');
  });

  it('关闭端点 DELETE 404 抛 AiChatSessionExpiredError', async () => {
    server.use(
      http.delete(`/api/crm/ai/sessions/${SESSION_ID}`, () =>
        HttpResponse.json(
          { code: 404, msg: '对话已失效，请新建对话', data: null, success: false },
          { status: 404 },
        ),
      ),
    );

    // assert: 已回收会话的 DELETE 404 按失效信号处理，页面据此清 sessionId 防重复 DELETE
    await expect(closeAiChatSession(SESSION_ID)).rejects.toBeInstanceOf(AiChatSessionExpiredError);
  });

  it('关闭端点 HTTP 200 但 code=404 也抛 AiChatSessionExpiredError', async () => {
    server.use(
      http.delete(`/api/crm/ai/sessions/${SESSION_ID}`, () =>
        HttpResponse.json({ code: 404, msg: '会话不存在', data: null, success: false }),
      ),
    );

    // assert: 代理以 AjaxResult 转述 404 时同样触发自愈，不走普通错误分支
    await expect(closeAiChatSession(SESSION_ID)).rejects.toBeInstanceOf(AiChatSessionExpiredError);
  });

  it('关闭端点非 404 错误仍是普通 Error', async () => {
    server.use(
      http.delete(`/api/crm/ai/sessions/${SESSION_ID}`, () =>
        HttpResponse.json(
          { code: 502, msg: '无法连接 CRM 智能助手服务', success: false },
          { status: 502 },
        ),
      ),
    );

    // assert: 502 不应清空 sessionId，仍由页面保留会话供后续操作
    const error = await closeAiChatSession(SESSION_ID).catch(e => e);
    expect(error).not.toBeInstanceOf(AiChatSessionExpiredError);
  });
});
