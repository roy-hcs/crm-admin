import { useTranslation } from 'react-i18next';
import { RrhButton } from '@/components/common/RrhButton';

/** 欢迎区：无消息时展示，示例按钮直接填入示例问题并提交（与旧页 example 一致） */
export function ChatWelcome({ onExample }: { onExample: () => void }) {
  const { t } = useTranslation();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-3 py-14 text-center">
      <h2 className="text-xl font-semibold">{t('aiChat.welcome')}</h2>
      <p className="text-muted-foreground text-sm leading-relaxed">{t('aiChat.introduction')}</p>
      <RrhButton variant="outline" size="sm" onClick={onExample} data-testid="ai-chat-example">
        {t('aiChat.example')}
      </RrhButton>
    </div>
  );
}
