import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { StatementDraft } from '@/api/hooks/setting/onboardingFlow/types';
import { STATEMENT_LANGUAGES } from '../constants';
import { createStatementDraft } from '../helpers';

function StatementItem({
  index,
  statement,
  onUpdate,
  onRemove,
}: {
  index: number;
  statement: StatementDraft;
  onUpdate: (index: number, lang: string, value: string) => void;
  onRemove: (index: number) => void;
}) {
  const { t } = useTranslation();
  const [activeLang, setActiveLang] = useState<string>(STATEMENT_LANGUAGES[0].code);

  return (
    <div className="rounded-md border">
      <div className="flex items-center justify-between border-b px-4 py-2.5">
        <span className="text-sm font-semibold">
          {t('onboardingFlowPage.statementTitle', { index: index + 1 })}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 text-red-500 hover:text-red-600"
          aria-label={t('onboardingFlowPage.deleteStatement')}
          onClick={() => onRemove(index)}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
      <div className="px-4 py-3">
        <div className="mb-2 flex flex-wrap gap-1 border-b pb-2">
          {STATEMENT_LANGUAGES.map(language => (
            <button
              key={language.code}
              type="button"
              className={cn(
                'cursor-pointer rounded border px-2 py-0.5 text-xs',
                activeLang === language.code
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'hover:bg-accent border-transparent',
              )}
              onClick={() => setActiveLang(language.code)}
            >
              {t(language.labelKey)}
            </button>
          ))}
        </div>
        <Textarea
          rows={3}
          value={statement.contentJson[activeLang] ?? ''}
          placeholder={t('onboardingFlowPage.inputStatement')}
          onChange={event => onUpdate(index, activeLang, event.target.value)}
        />
      </div>
    </div>
  );
}

/**
 * 声明配置编辑区（旧页 statementsContainer + addStatementBtn）。
 * 每条声明维护 8 种语言文案；提交时序列化为 contentJson 字符串。
 */
export function StatementsEditor({
  statements,
  onChange,
}: {
  statements: StatementDraft[];
  onChange: (next: StatementDraft[]) => void;
}) {
  const { t } = useTranslation();

  const handleUpdate = (index: number, lang: string, value: string) => {
    onChange(
      statements.map((statement, i) =>
        i === index
          ? { ...statement, contentJson: { ...statement.contentJson, [lang]: value } }
          : statement,
      ),
    );
  };

  const handleRemove = (index: number) => {
    onChange(statements.filter((_, i) => i !== index));
  };

  const handleAdd = () => {
    onChange([...statements, createStatementDraft()]);
  };

  return (
    <div className="space-y-3">
      {statements.map((statement, index) => (
        <StatementItem
          key={statement.id}
          index={index}
          statement={statement}
          onUpdate={handleUpdate}
          onRemove={handleRemove}
        />
      ))}
      <Button type="button" variant="outline" size="sm" onClick={handleAdd}>
        <Plus className="mr-1 size-4" />
        {t('onboardingFlowPage.addStatement')}
      </Button>
    </div>
  );
}
