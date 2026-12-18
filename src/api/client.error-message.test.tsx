import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiPost } from '@/api/client';
import { server } from '@/test/msw/server';

/**
 * fetchWithAuth 错误文案字段（fe-n-06 网关 502 回归）：
 * 后端 RuoYi AjaxResult 把错误文案放在 `msg`，不是 `message`；旧实现只读 message，
 * 读不到就回退到 statusText（502 → "Bad Gateway"），导致智能助手网关未启动时
 * 页面显示英文 "Bad Gateway" 而不是后端的「无法连接 CRM 智能助手服务」。
 *
 * 为何是 .tsx：需 jsdom 提供 base URL 才能解析相对 /api 路径（同 client.flatten.test.tsx）。
 */
describe('fetchWithAuth 错误文案读取', () => {
  it('AjaxResult msg 优先于 statusText（502 网关不可用显示后端中文文案）', async () => {
    const backendMsg = '无法连接 CRM 智能助手服务，请检查网关是否启动';
    server.use(
      http.post('/api/p1-error-message', () =>
        HttpResponse.json(
          { code: 502, msg: backendMsg, data: null, success: false },
          { status: 502, statusText: 'Bad Gateway' },
        ),
      ),
    );

    // assert: 抛出的 Error 用后端 msg，而不是 HTTP statusText "Bad Gateway"
    await expect(apiPost('/p1-error-message', {})).rejects.toThrow(backendMsg);
  });

  it('非 AjaxResult 错误体仍读 message 字段', async () => {
    server.use(
      http.post('/api/p1-error-message-plain', () =>
        HttpResponse.json({ message: 'plain gateway error' }, { status: 400 }),
      ),
    );

    // assert: 兼容非 AjaxResult 的 { message } 错误体
    await expect(apiPost('/p1-error-message-plain', {})).rejects.toThrow('plain gateway error');
  });
});
