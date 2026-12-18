import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { AiChatMessage } from '@/api/hooks/ai';

interface ChatMessageListProps {
  messages: AiChatMessage[];
}

const ROLE_LABEL_KEY = {
  user: 'aiChat.roleUser',
  assistant: 'aiChat.roleAssistant',
  error: 'aiChat.roleError',
} as const;

/**
 * 对话记录区：模型文本按纯文本渲染（旧 ai-chat.js 用 textContent，绝不按 HTML 解析）。
 * 新消息或内容增长时滚到底部；assistant 空内容（流式首帧前）不渲染气泡。
 */
export function ChatMessageList({ messages }: ChatMessageListProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 只滚消息容器自身；scrollIntoView 会连带滚动 MainLayout 的 <main>（外层 overflow-auto）
    const el = containerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  return (
    <div ref={containerRef} className="flex-1 overflow-y-auto" aria-label={t('aiChat.history')}>
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-1 py-4">
        {messages.map(message => (
          <article key={message.id} className="flex flex-col gap-1">
            <div
              className={cn(
                'text-muted-foreground text-xs font-medium',
                message.role === 'user' && 'text-right',
              )}
            >
              {t(ROLE_LABEL_KEY[message.role])}
            </div>
            <div
              className={cn(
                'border-border w-fit max-w-full rounded-lg border px-3 py-2 text-sm break-words whitespace-pre-wrap',
                message.role === 'user' && 'bg-primary ml-auto text-white',
                message.role === 'assistant' && 'bg-muted',
                message.role === 'error' &&
                  'bg-destructive/10 text-destructive border-destructive/30',
              )}
              data-testid={`ai-chat-message-${message.role}`}
            >
              {message.text}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
