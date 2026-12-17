import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCrmFormContext } from '@/contexts/form';
import { FormInput } from '@/components/form/FormInput';
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
import { RrhEditor } from '@/components/editor/RrhEditor';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import type { ChannelFormBase } from '@/api/hooks/setting/thirdPartyPayment';
import type { FieldPath } from 'react-hook-form';
import { getRichTextPlainTextLength, normalizeRichTextHtml } from '../utils';

/**
 * 通道名称多语言区块（旧页 `#form-setting-lang{n}` 的 tab 结构）。
 *
 * 每个语言一个 tab，含通道名称（必填、≤32）与提示文案（旧页 summernote 富文本，
 * 按纯文本计字数：入金 ≤2000、出金 ≤500）。
 * 后端 `sys_language` 字典已把系统默认语言（配置 `sys.platform.default.language`）排在第一位，
 * 未手动切换时始终选中第一项，字典异步返回后也能自动落到默认语言，不会停留在无效值。
 * 第一个语言 tab 的 channelName / remark 同步作为主表字段提交（见弹窗提交逻辑）。
 */
export function ChannelLanguageSection({ remarkMaxLength }: { remarkMaxLength: number }) {
  const { t } = useTranslation();
  const { form } = useCrmFormContext<ChannelFormBase>();
  const languages = form.watch('languages') ?? [];
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null);

  if (languages.length === 0) return null;

  const currentLanguage =
    selectedLanguage && languages.some(item => item.language === selectedLanguage)
      ? selectedLanguage
      : languages[0].language;

  const remarkPlaceholder =
    remarkMaxLength > 500
      ? t('thirdPartyPaymentPage.remarkPlaceholder2000')
      : t('thirdPartyPaymentPage.remarkPlaceholder500');

  return (
    <Tabs value={currentLanguage} onValueChange={setSelectedLanguage} className="min-w-0 gap-3">
      {/* 语言较多时换行展示，避免 TabsList 撑宽弹窗内容区出现横向滚动条 */}
      <TabsList className="h-auto w-full flex-wrap justify-start">
        {languages.map((item, index) => (
          <TabsTrigger key={item.language || index} value={item.language}>
            {item.languageName || item.language}
          </TabsTrigger>
        ))}
      </TabsList>
      {languages.map((item, index) => (
        <TabsContent
          key={item.language || index}
          value={item.language}
          className="min-w-0 space-y-4"
        >
          <FormInput
            name={`languages.${index}.channelName` as FieldPath<ChannelFormBase>}
            label={t('thirdPartyPaymentPage.channelName')}
            placeholder={t('thirdPartyPaymentPage.channelNamePlaceholder')}
            maxLength={32}
          />
          <FormField
            control={form.control}
            name={`languages.${index}.remark` as FieldPath<ChannelFormBase>}
            render={({ field }) => {
              const html = typeof field.value === 'string' ? field.value : '';
              const textLength = getRichTextPlainTextLength(html);
              return (
                <FormItem>
                  <FormLabel>{t('thirdPartyPaymentPage.remark')}</FormLabel>
                  <FormControl>
                    <div>
                      <RrhEditor
                        value={html}
                        placeholder={remarkPlaceholder}
                        onChange={value => field.onChange(normalizeRichTextHtml(value))}
                      />
                      <div
                        className={cn(
                          'mt-1 text-right text-xs',
                          textLength > remarkMaxLength
                            ? 'text-destructive'
                            : 'text-muted-foreground',
                        )}
                      >
                        {textLength}/{remarkMaxLength}
                      </div>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              );
            }}
          />
        </TabsContent>
      ))}
    </Tabs>
  );
}
