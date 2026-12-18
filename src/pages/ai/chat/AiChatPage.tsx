import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bot, Plus } from 'lucide-react';
import { PageInfo } from '@/components/common/PageInfo';
import { RrhButton } from '@/components/common/RrhButton';
import {
  AI_STREAM_EVENT,
  AI_TURN_STATUS,
  AiChatSessionExpiredError,
  closeAiChatSession,
  createAiChatSession,
  stopAiChatSession,
  streamAiChatMessages,
  type AiChatMessage,
  type AiChatStreamEvent,
} from '@/api/hooks/ai';
import { ChatComposer } from './components/ChatComposer';
import { ChatMessageList } from './components/ChatMessageList';
import { ChatWelcome } from './components/ChatWelcome';

/** done.status → 状态栏文案 key（网关 status 非这两种时按查询失败处理，与旧页一致） */
const DONE_STATUS_KEY = {
  [AI_TURN_STATUS.COMPLETED]: 'aiChat.completed',
  [AI_TURN_STATUS.INTERRUPTED]: 'aiChat.interrupted',
} as const;

/**
 * CRM 智能助手对话页（fe-n-06）
 *
 * 旧版是 index 顶栏入口 + layer iframe 加载 crm/ai/chat.html；React 用独立路由 /ai/chat
 * 整体实现，交互逐项对齐 static/js/ai-chat.js：会话按需创建、SSE 逐段渲染（按 itemId 聚合）、
 * 停止/新建对话、pagehide 关闭会话，模型文本只作纯文本渲染。
 */
export function AiChatPage() {
  const { t } = useTranslation();
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(() => t('aiChat.initialStatus'));

  const sessionIdRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const messageSeqRef = useRef(0);

  /** 追加消息；返回该条 id 供流式更新 */
  const appendMessage = useCallback((role: AiChatMessage['role'], text: string) => {
    const id = `ai-chat-${Date.now()}-${messageSeqRef.current++}`;
    setMessages(prev => [...prev, { id, role, text }]);
    return id;
  }, []);

  const updateMessage = useCallback((id: string, text: string) => {
    setMessages(prev => prev.map(item => (item.id === id ? { ...item, text } : item)));
  }, []);

  const submit = useCallback(
    async (overrideText?: string) => {
      const text = (overrideText ?? input).trim();
      if (!text || busy) return;

      setBusy(true);
      setInput('');
      appendMessage('user', text);
      const answerId = appendMessage('assistant', '');

      const controller = new AbortController();
      abortRef.current = controller;
      setStatus(t('aiChat.connecting'));

      const items = new Map<string, string>();
      let completed = false;

      const handleEvent = (event: AiChatStreamEvent) => {
        if (event.event === AI_STREAM_EVENT.DELTA || event.event === AI_STREAM_EVENT.MESSAGE) {
          const key = event.data.itemId || 'answer';
          const prev = items.get(key) || '';
          items.set(
            key,
            event.event === AI_STREAM_EVENT.DELTA
              ? prev + (event.data.text || '')
              : event.data.text || prev,
          );
          updateMessage(answerId, [...items.values()].join('\n\n'));
        } else if (event.event === AI_STREAM_EVENT.STATUS) {
          setStatus(event.data.message);
        } else if (event.event === AI_STREAM_EVENT.ERROR) {
          appendMessage('error', event.data.message);
          setStatus(t('aiChat.turnFailed'));
        } else if (event.event === AI_STREAM_EVENT.DONE) {
          completed = true;
          setStatus(
            t(
              DONE_STATUS_KEY[event.data.status as keyof typeof DONE_STATUS_KEY] ??
                'aiChat.queryFailed',
            ),
          );
        }
      };

      try {
        if (!sessionIdRef.current) {
          const session = await createAiChatSession();
          if (session.code !== 0 || !session.data?.sessionId) {
            throw new Error(session.msg || t('aiChat.requestFailed', { status: session.code }));
          }
          sessionIdRef.current = session.data.sessionId;
        }
        await streamAiChatMessages({
          sessionId: sessionIdRef.current,
          message: text,
          signal: controller.signal,
          onEvent: handleEvent,
        });
        if (!completed && !controller.signal.aborted) {
          throw new Error(t('aiChat.streamDisconnected'));
        }
      } catch (error) {
        // 网关 404 = 会话已被空闲回收：清本地 sessionId，下次提交自动重建（旧页同口径）
        if (error instanceof AiChatSessionExpiredError) sessionIdRef.current = null;
        if ((error as Error).name !== 'AbortError') {
          appendMessage('error', (error as Error).message || t('aiChat.turnIncomplete'));
        }
        setStatus(t('aiChat.turnIncomplete'));
      } finally {
        abortRef.current = null;
        setBusy(false);
        // 未产出任何内容（如建会话失败）时移除空气泡，与旧页一致
        setMessages(prev => {
          const target = prev.find(item => item.id === answerId);
          return target?.text ? prev : prev.filter(item => item.id !== answerId);
        });
        inputRef.current?.focus();
      }
    },
    [input, busy, t, appendMessage, updateMessage],
  );

  const stop = useCallback(async () => {
    if (!sessionIdRef.current) {
      abortRef.current?.abort();
      return;
    }
    setStatus(t('aiChat.stopping'));
    try {
      const result = await stopAiChatSession(sessionIdRef.current);
      if (result.code !== 0) throw new Error(result.msg || t('aiChat.turnFailed'));
    } catch (error) {
      appendMessage('error', (error as Error).message || t('aiChat.turnFailed'));
    }
  }, [t, appendMessage]);

  const newChat = useCallback(async () => {
    if (busy) return;
    const id = sessionIdRef.current;
    if (id) {
      try {
        const result = await closeAiChatSession(id);
        if (result.code !== 0) throw new Error(result.msg || t('aiChat.turnFailed'));
      } catch (error) {
        // DELETE 404 = 会话已被网关回收：旧 ai-chat.js 同样先清 sessionId 再抛错。
        // 本次提示一次并保留消息，下次点击跳过 DELETE 即可新建，避免反复失败同一会话。
        if (error instanceof AiChatSessionExpiredError) sessionIdRef.current = null;
        appendMessage('error', (error as Error).message || t('aiChat.turnFailed'));
        return;
      }
    }
    sessionIdRef.current = null;
    setMessages([]);
    setStatus(t('aiChat.newChatReady'));
    inputRef.current?.focus();
  }, [busy, t, appendMessage]);

  /**
   * 离开页面/关闭页签时 abort 流并尽力关闭会话（后端会话有空闲回收，失败不影响用户）。
   * CachedRoute 切页签只是 display:none、不卸载，所以卸载即真正离开，可安全关闭。
   * sessionIdRef 立即置空，避免 pagehide 与卸载 cleanup 对同一会话重复 DELETE。
   */
  useEffect(() => {
    const cleanup = () => {
      abortRef.current?.abort();
      const id = sessionIdRef.current;
      sessionIdRef.current = null;
      // 尽力而为：卸载期 401/断网失败不应产生未处理 rejection（旧 ai-chat.js:129 同口径）
      if (id) void closeAiChatSession(id, { keepalive: true }).catch(() => {});
    };
    window.addEventListener('pagehide', cleanup);
    return () => {
      window.removeEventListener('pagehide', cleanup);
      cleanup();
    };
  }, []);

  return (
    <div className="flex h-full min-h-80 flex-col gap-3">
      <PageInfo wrapperCls="py-0" title={t('aiChat.title')} />
      <div className="border-border flex min-h-0 flex-1 flex-col rounded-lg border">
        <header className="border-border flex items-center justify-between gap-2 border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <Bot className="text-primary size-5" />
            <div className="flex flex-col">
              <strong className="text-sm">{t('aiChat.title')}</strong>
              <span className="text-muted-foreground text-xs">{t('aiChat.subtitle')}</span>
            </div>
          </div>
          <RrhButton
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => void newChat()}
            Icon={<Plus className="size-3.5" />}
            data-testid="ai-chat-new"
          >
            {t('aiChat.newChat')}
          </RrhButton>
        </header>

        {messages.length === 0 ? (
          <ChatWelcome
            onExample={() => {
              const question = t('aiChat.exampleQuestion');
              setInput(question);
              void submit(question);
            }}
          />
        ) : (
          <ChatMessageList messages={messages} />
        )}

        <div className="text-muted-foreground px-4 text-center text-xs" role="status">
          {status}
        </div>
        <div className="px-4 pb-4">
          <ChatComposer
            value={input}
            busy={busy}
            onChange={setInput}
            onSubmit={() => void submit()}
            onStop={() => void stop()}
            inputRef={inputRef}
          />
        </div>
      </div>
    </div>
  );
}
