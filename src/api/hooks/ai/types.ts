/**
 * CRM 智能助手 · 类型定义
 *
 * 事实来源（后端只读源码，2026-12-18 核对）：
 *   - `xbroker-crm-service/crm-admin/.../controller/crm/AiChatController.java`（prefix `/crm/ai`，六端点）
 *   - `.../service/AiChatAccess.java`（sys_config 灰度：crm.ai.enabled / crm.ai.allowed-user-ids）
 *   - `.../service/AiChatGatewayService.java`（SSE 转发、身份头、503/502 口径）
 *   - `crm-ai-gateway-deploy/src/server.mjs`（SSE 事件名：delta/message/status/error/done + 心跳注释）
 *   - 旧模板 `templates/crm/ai/chat.html` + `static/js/ai-chat.js`（浏览器逐段渲染口径）
 */

/** 网关 SSE 事件类型；`: heartbeat` 为心跳注释，不进入事件联合 */
export const AI_STREAM_EVENT = {
  DELTA: 'delta',
  MESSAGE: 'message',
  STATUS: 'status',
  ERROR: 'error',
  DONE: 'done',
} as const;

export type AiStreamEventName = (typeof AI_STREAM_EVENT)[keyof typeof AI_STREAM_EVENT];

/** done 事件的 status 取值（网关 agent-runtime 口径） */
export const AI_TURN_STATUS = {
  COMPLETED: 'completed',
  INTERRUPTED: 'interrupted',
  FAILED: 'failed',
} as const;

/** 消息角色：user 用户 / assistant 助手 / error 错误提示 */
export type AiChatRole = 'user' | 'assistant' | 'error';

/** 单条对话消息（前端展示态） */
export interface AiChatMessage {
  id: string;
  role: AiChatRole;
  text: string;
}

/** GET /crm/ai/status 的 data */
export interface AiChatStatusData {
  /** 后端按灰度/配置算出的可用态；前端只用它决定提示，网关 token 未配置时仍为 true */
  available: boolean;
  /** 不可用原因文案（后端 i18n），available=true 时为空串 */
  reason: string;
}

/** POST /crm/ai/sessions 的 data（网关 201 + 控制器 AjaxResult 包装） */
export interface AiChatSessionData {
  sessionId: string;
}

/** delta / message 事件的 data */
export interface AiChatTextEventData {
  itemId?: string;
  text?: string;
}

/** status 事件的 data */
export interface AiChatStatusEventData {
  message: string;
}

/** error 事件的 data */
export interface AiChatErrorEventData {
  message: string;
}

/** done 事件的 data */
export interface AiChatDoneEventData {
  status: string;
}

/** 解析后的 SSE 事件（供页面逐段渲染） */
export type AiChatStreamEvent =
  | { event: typeof AI_STREAM_EVENT.DELTA; data: AiChatTextEventData }
  | { event: typeof AI_STREAM_EVENT.MESSAGE; data: AiChatTextEventData }
  | { event: typeof AI_STREAM_EVENT.STATUS; data: AiChatStatusEventData }
  | { event: typeof AI_STREAM_EVENT.ERROR; data: AiChatErrorEventData }
  | { event: typeof AI_STREAM_EVENT.DONE; data: AiChatDoneEventData };
