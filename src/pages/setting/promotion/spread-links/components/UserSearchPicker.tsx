import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDownIcon, Loader2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { RrhButton } from '@/components/common/RrhButton';
import { useSpreadUserSearch } from '@/api/hooks/setting/spreadLink';
import type { SpreadLinkUserOption } from '@/api/hooks/setting/spreadLink';

/**
 * 用户远程搜索选择器（P3c 批 3）——个人链接归属人 / 账号范围（客户关系链）用。
 * 语义对齐旧页 initUserSelect（POST /system/crmUser/listBase + params.fiveCons），
 * 交互用仓内 Popover + Input 原语（单选、点选后收起），不照搬 select2。
 */
export function UserSearchPicker({
  value,
  onChange,
  placeholder,
  testId,
  className,
}: {
  value: SpreadLinkUserOption | null;
  onChange: (option: SpreadLinkUserOption | null) => void;
  placeholder?: string;
  testId?: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const { data, isFetching } = useSpreadUserSearch(keyword);
  const options = data?.rows ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={className}
          data-testid={testId}
          onClick={event => event.preventDefault()}
        >
          <span className="truncate">
            {value ? `${value.name} (${value.showId})` : (placeholder ?? t('common.select'))}
          </span>
          <ChevronDownIcon className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-2" align="start">
        <Input
          autoFocus
          className="mb-2"
          placeholder={t('spreadLinkPage.personal.owner.placeholder')}
          value={keyword}
          onChange={event => setKeyword(event.target.value)}
        />
        <div className="max-h-56 overflow-y-auto">
          {isFetching && (
            <div className="text-muted-foreground flex items-center justify-center py-3">
              <Loader2 className="size-4 animate-spin" />
            </div>
          )}
          {!isFetching && options.length === 0 && keyword.trim().length > 0 && (
            <div className="text-muted-foreground py-3 text-center text-sm">
              {t('common.NoData')}
            </div>
          )}
          {options.map(option => (
            <button
              key={option.id}
              type="button"
              className="hover:bg-accent w-full rounded-sm px-2 py-1.5 text-left text-sm"
              data-testid={`${testId}-option-${option.id}`}
              onClick={() => {
                onChange(option);
                setOpen(false);
                setKeyword('');
              }}
            >
              {option.name} ({option.showId})
            </button>
          ))}
        </div>
        {value && (
          <RrhButton
            type="button"
            variant="outline"
            className="mt-2 w-full"
            onClick={() => {
              onChange(null);
              setOpen(false);
            }}
          >
            {t('common.Reset')}
          </RrhButton>
        )}
      </PopoverContent>
    </Popover>
  );
}
