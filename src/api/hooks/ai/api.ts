/**
 * CRM 智能助手 · 接口层
 *
 * 六端点均来自后端只读源码 `AiChatController`（prefix `/crm/ai`，@RequiresAuthentication）：
 *   GET  /crm/ai/status                 灰度/配置可用性
 *   POST /crm/ai/sessions               建会话（201，返回 sessionId）
 *   POST /crm/ai/sessions/{id}/messages SSE 消息流（body `{message}`，1–8000 字）
 *   POST /crm/ai/sessions/{id}/stop     停止当前轮
 *   DELETE /crm/ai/sessions/{id}        关闭会话
 *   GET  /crm/ai                        旧 Thymeleaf 视图页，SPA 用 /ai/chat 路由替代，不调用
 *
 * 所有写端点必须带 `X-Requested-With: XMLHttpRequest`（控制器 checkRequest 防跨站表单）。
 * 消息端点返回原生 `text/event-stream`（非 AjaxResult），故走 fetchWithAuthStream 逐块解析：
 * 事件名 delta/message/status/error/done，`: heartbeat` 心跳注释忽略。
 * 消息/关闭端点遇网关 404（会话已回收）以 AiChatSessionExpiredError 透出，页面据此清 sessionId。
 */
import { useQuery } from '@tanstack/react-query';
import i18n from '@/i18n/i18n';
import {
  apiDelete,
  apiGetCustom,
  apiPost,
  ApiRequestError,
  AuthRedirectError,
  fetchWithAuthStream,
  type ApiResponse,
} from '@/api/client';
import type { AiChatSessionData, AiChatStatusData, AiChatStreamEvent } from './types';
import { parseAiStreamBlock } from './sse';

/** 控制器对写端点的防跨站表单要求：缺少该头直接 403 */
const WRITE_HEADERS = { 'X-Requested-With': 'XMLHttpRequest' } as const;

/** 查询键，供页面/顶栏共用同一份状态缓存 */
export const aiChatKeys = {
  status: ['aiChat', 'status'] as const,
};

/** GET /crm/ai/status */
export async function getAiChatStatus(): Promise<ApiResponse<AiChatStatusData>> {
  // 静默：顶栏入口自行按 reason/statusFailed 提示，避免全局 toast + 页面提示重复
  return apiGetCustom<ApiResponse<AiChatStatusData>>('/crm/ai/status', undefined, false);
}

export function useAiChatStatus(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: aiChatKeys.status,
    queryFn: getAiChatStatus,
    staleTime: 60_000,
    // 顶栏入口按需探测（与旧 index.html 点击时才请求 /status 一致），默认不在每次进系统时打
    enabled: options?.enabled ?? false,
  });
}

/** POST /crm/ai/sessions（后端 201 Created，fetchWithAuth 视 2xx 为成功） */
export async function createAiChatSession(): Promise<ApiResponse<AiChatSessionData>> {
  return apiPost<AiChatSessionData>('/crm/ai/sessions', {}, { headers: WRITE_HEADERS }, false);
}

/** POST /crm/ai/sessions/{id}/stop */
export async function stopAiChatSession(sessionId: string): Promise<ApiResponse> {
  return apiPost(`/crm/ai/sessions/${sessionId}/stop`, {}, { headers: WRITE_HEADERS }, false);
}

/**
 * 会话失效（网关 404）：网关空闲回收后旧 sessionId 一律 404，页面据此清 sessionId，
 * 下次提交自动重建会话（旧 ai-chat.js:35 同口径）。
 */
export class AiChatSessionExpiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiChatSessionExpiredError';
  }
}

/** DELETE /crm/ai/sessions/{id}；404 也已达到「会话不存在」的目的，按失效信号处理 */
export async function closeAiChatSession(
  sessionId: string,
  options?: { keepalive?: boolean },
): Promise<ApiResponse> {
  try {
    const result = await apiDelete(
      `/crm/ai/sessions/${sessionId}`,
      {
        headers: WRITE_HEADERS,
        keepalive: options?.keepalive,
      },
      false,
    );
    if (result.code === 404) throw new AiChatSessionExpiredError(result.msg);
    return result;
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) {
      throw new AiChatSessionExpiredError(error.message);
    }
    throw error;
  }
}

export interface AiChatStreamParams {
  sessionId: string;
  message: string;
  onEvent: (event: AiChatStreamEvent) => void;
  signal?: AbortSignal;
}

/**
 * POST /crm/ai/sessions/{id}/messages：读取 SSE 流并逐事件回调。
 * 非 2xx 或非 event-stream（网关未配置/灰度关闭时后端返回 AjaxResult JSON）抛错，
 * 由页面转成错误气泡；AbortError 透传，页面不重复提示。
 */
export async function streamAiChatMessages(params: AiChatStreamParams): Promise<void> {
  let response: Response;
  try {
    response = await fetchWithAuthStream(`/crm/ai/sessions/${params.sessionId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message: params.message }),
      signal: params.signal,
    });
  } catch (error) {
    if (error instanceof AuthRedirectError) {
      throw new Error(i18n.t('aiChat.loginExpired'));
    }
    throw error;
  }
  const contentType = response.headers.get('Content-Type') || '';
  // 会话过期时网关可能回 HTML 登录页（旧 ai-chat.js 同样按 text/html 判定）
  if (contentType.includes('text/html')) {
    throw new Error(i18n.t('aiChat.loginExpired'));
  }
  if (!response.ok || !contentType.includes('text/event-stream')) {
    const result = (await response.json().catch(() => ({}))) as Partial<ApiResponse>;
    const message = result.msg || i18n.t('aiChat.requestFailed', { status: response.status });
    if (response.status === 404) throw new AiChatSessionExpiredError(message);
    throw new Error(message);
  }
  if (!response.body) throw new Error(i18n.t('aiChat.streamMissing'));

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
    buffer = buffer.replace(/\r\n/g, '\n');
    let boundary: number;
    while ((boundary = buffer.indexOf('\n\n')) >= 0) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const event = parseAiStreamBlock(block);
      if (event) params.onEvent(event);
    }
    if (done) break;
  }
}
