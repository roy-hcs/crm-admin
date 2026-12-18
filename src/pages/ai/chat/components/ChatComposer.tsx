import { RefObject, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Send, Square } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { RrhButton } from '@/components/common/RrhButton';
import { MAX_AI_MESSAGE_LENGTH } from '../constants';

interface ChatComposerProps {
  value: string;
  busy: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  inputRef?: RefObject<HTMLTextAreaElement | null>;
}

/** 输入区：Enter 发送（输入法组合态不拦截）、Shift+Enter 换行，与旧页一致 */
export function ChatComposer({
  value,
  busy,
  onChange,
  onSubmit,
  onStop,
  inputRef,
}: ChatComposerProps) {
  const { t } = useTranslation();
  const composingRef = useRef(false);

  return (
    <form
      className="border-border flex flex-col gap-2 border-t pt-3"
      onSubmit={event => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <label className="sr-only" htmlFor="ai-chat-question">
        {t('aiChat.question')}
      </label>
      <Textarea
        id="ai-chat-question"
        ref={inputRef}
        rows={3}
        maxLength={MAX_AI_MESSAGE_LENGTH}
        value={value}
        placeholder={t('aiChat.placeholder')}
        onChange={event => onChange(event.target.value)}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
        }}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !composingRef.current) {
            event.preventDefault();
            onSubmit();
          }
        }}
        disabled={busy}
        data-testid="ai-chat-question"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-xs">{t('aiChat.keyboardHint')}</span>
        <div className="flex items-center gap-2">
          {busy && (
            <RrhButton
              type="button"
              variant="outline"
              size="sm"
              onClick={onStop}
              Icon={<Square className="size-3.5" />}
              data-testid="ai-chat-stop"
            >
              {t('aiChat.stop')}
            </RrhButton>
          )}
          <RrhButton
            type="submit"
            size="sm"
            disabled={busy || !value.trim()}
            Icon={<Send className="size-3.5" />}
            data-testid="ai-chat-send"
          >
            {t('aiChat.send')}
          </RrhButton>
        </div>
      </div>
    </form>
  );
}
