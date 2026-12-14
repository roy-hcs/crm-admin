import { RrhCard } from '@/components/common/RrhCard';
import { cn } from '@/lib/utils';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

// 与 CustomerCommissionFaq 的 QuestionItem 同构（灵活独立定佣 FAQ 折叠项）
function QuestionItem({ question, answer }: { question: string; answer: string }) {
  const [folded, setFolded] = useState(true);
  return (
    <div
      className={cn(
        folded ? 'max-h-4' : 'max-h-screen',
        'grid grid-cols-1 gap-6 overflow-hidden transition-all duration-200',
      )}
    >
      <div onClick={() => setFolded(!folded)}>
        <div className="flex items-center gap-12">
          <div
            className={cn(
              'text-foreground flex-1 text-base leading-4 font-semibold',
              folded ? 'truncate' : '',
            )}
          >
            {question}
          </div>
          <div className="size-4">
            <ChevronDown className={cn('size-4 duration-200', folded ? '' : 'rotate-180')} />
          </div>
        </div>
      </div>
      <div className="text-muted-foreground text-xs whitespace-pre-line">{answer}</div>
    </div>
  );
}

/**
 * 灵活独立定佣 FAQ（paramFillType=3）。
 * 文案基线：旧后台 chainCommission.html 右栏（CAP-31887）：intro + 5 组问答折叠。
 */
export function ChainCommissionFaq() {
  const { t } = useTranslation();

  const faqList = [
    {
      question: t('commissionRebateSettings.chain.faqQ1'),
      answer: t('commissionRebateSettings.chain.faqA1'),
    },
    {
      question: t('commissionRebateSettings.chain.faqQ2'),
      answer: t('commissionRebateSettings.chain.faqA2'),
    },
    {
      question: t('commissionRebateSettings.chain.faqQ3'),
      answer: t('commissionRebateSettings.chain.faqA3'),
    },
    {
      question: t('commissionRebateSettings.chain.faqQ4'),
      answer: t('commissionRebateSettings.chain.faqA4'),
    },
    {
      question: t('commissionRebateSettings.chain.faqQ5'),
      answer: t('commissionRebateSettings.chain.faqA5'),
    },
  ];

  return (
    <RrhCard>
      <div className="grid gap-3 md:gap-6">
        <div className="font-medium">{t('commissionRebateSettings.chain.faqTitle')}</div>
        <div className="text-muted-foreground text-xs">
          {t('commissionRebateSettings.chain.faqIntro')}
        </div>
        <div className="grid gap-2 md:gap-4">
          {faqList.map((i, index) => (
            <QuestionItem key={i.question + index} question={i.question} answer={i.answer} />
          ))}
        </div>
      </div>
    </RrhCard>
  );
}
