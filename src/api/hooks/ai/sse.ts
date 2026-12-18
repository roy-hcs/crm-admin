/**
 * CRM 智能助手 · SSE 块解析（纯函数，不依赖浏览器/i18n）
 *
 * 与旧 `static/js/ai-chat.js` 的 consume 对齐：
 *   - `event:` 取首个，`data:` 多行用 \n 拼接后 JSON.parse；
 *   - `: heartbeat` 心跳注释与未知事件忽略；
 *   - 损坏块返回 null，不中断整轮流。
 */
import { AI_STREAM_EVENT, type AiChatStreamEvent } from './types';
import type {
  AiChatDoneEventData,
  AiChatErrorEventData,
  AiChatStatusEventData,
  AiChatTextEventData,
} from './types';

export function parseAiStreamBlock(block: string): AiChatStreamEvent | null {
  const lines = block.split('\n');
  if (lines.some(line => line.trimStart().startsWith(':'))) return null;
  const event = lines
    .find(line => line.startsWith('event:'))
    ?.slice(6)
    .trim();
  const raw = lines
    .filter(line => line.startsWith('data:'))
    .map(line => line.slice(5).trimStart())
    .join('\n');
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  // data 来自外挂网关（外部数据边界）：按事件校验字段类型，异常形状丢弃而不污染对话状态
  if (!isRecord(data)) return null;
  if (event === AI_STREAM_EVENT.DELTA || event === AI_STREAM_EVENT.MESSAGE) {
    if (typeof data.text !== 'string') return null;
    return {
      event,
      data: {
        ...(typeof data.itemId === 'string' ? { itemId: data.itemId } : {}),
        text: data.text,
      } satisfies AiChatTextEventData,
    };
  }
  if (event === AI_STREAM_EVENT.STATUS || event === AI_STREAM_EVENT.ERROR) {
    if (typeof data.message !== 'string') return null;
    return {
      event,
      data: { message: data.message } satisfies AiChatStatusEventData | AiChatErrorEventData,
    };
  }
  if (event === AI_STREAM_EVENT.DONE) {
    if (typeof data.status !== 'string') return null;
    return { event, data: { status: data.status } satisfies AiChatDoneEventData };
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
