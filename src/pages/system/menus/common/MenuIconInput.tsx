import { useMemo, useState } from 'react';
import { FieldPath, FieldValues } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Check, Shapes } from 'lucide-react';

import { useCrmFormContext } from '@/contexts/form';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RrhButton } from '@/components/common/RrhButton';
import { getMenuIconComponent, MENU_ICON_NAMES } from '@/components/icons/menuIconMap';
import { cn } from '@/lib/utils';

/** 未输入关键词时最多渲染的候选项数量，避免一次铺满 160+ 个节点 */
const VISIBLE_LIMIT = 60;

interface MenuIconInputProps<T extends FieldValues> {
  name: FieldPath<T>;
  label?: string;
  placeholder: string;
  className?: string;
}

function IconOptionItem({
  name,
  selected,
  onSelect,
}: {
  name: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const Icon = getMenuIconComponent(name);
  return (
    <button
      type="button"
      onClick={onSelect}
      title={name}
      className={cn(
        'hover:bg-accent flex w-full items-center gap-2 rounded-sm px-2 py-1 text-left text-xs',
        selected && 'bg-accent',
      )}
    >
      <span className="flex size-4 shrink-0 items-center justify-center">
        {Icon ? <Icon className="size-4" /> : null}
      </span>
      <span className="truncate font-mono">{name}</span>
      {selected && <Check className="ml-auto size-3.5 shrink-0" />}
    </button>
  );
}

/**
 * 菜单图标输入：文本框（保留自由输入，兼容库里历史取值）+ 图标清单下拉。
 *
 * 取值口径：`sys_menu.icon` 存 lucide 的 kebab 名（如 `shield`），侧边栏按
 * `@/components/icons/menuIconMap` 的字典渲染；不在字典内的历史值（旧版 Font Awesome
 * 类名、`#`）不渲染图标，侧边栏自动回退默认图标。
 */
export function MenuIconInput<T extends FieldValues>({
  name,
  label,
  placeholder,
  className,
}: MenuIconInputProps<T>) {
  const { t } = useTranslation();
  const { form } = useCrmFormContext<T>();
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState('');

  const filteredOptions = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    const matched = kw ? MENU_ICON_NAMES.filter(name => name.includes(kw)) : MENU_ICON_NAMES;
    return {
      total: matched.length,
      items: matched.slice(0, VISIBLE_LIMIT),
    };
  }, [keyword]);

  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => {
        const currentValue = String(field.value ?? '');
        const CurrentIcon = getMenuIconComponent(currentValue);
        return (
          <FormItem className={cn('text-foreground text-sm', className)}>
            {label && <FormLabel>{label}</FormLabel>}
            <FormControl>
              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  {...field}
                  value={currentValue}
                  placeholder={placeholder}
                  maxLength={64}
                  className="h-10 flex-1 border px-2"
                />
                <Popover
                  open={open}
                  onOpenChange={nextOpen => {
                    setOpen(nextOpen);
                    if (!nextOpen) setKeyword('');
                  }}
                >
                  <PopoverTrigger asChild>
                    <RrhButton
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-10 shrink-0"
                      aria-label={t('menuManagement.iconPicker.trigger')}
                    >
                      {CurrentIcon ? (
                        <CurrentIcon className="size-4" />
                      ) : (
                        <Shapes className="size-4" />
                      )}
                    </RrhButton>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-80 p-2">
                    <Input
                      value={keyword}
                      onChange={e => setKeyword(e.target.value)}
                      placeholder={t('menuManagement.iconPicker.search')}
                      className="mb-2 h-8"
                    />
                    <div className="grid max-h-60 grid-cols-2 gap-x-1 overflow-y-auto">
                      {filteredOptions.items.map(name => (
                        <IconOptionItem
                          key={name}
                          name={name}
                          selected={name === currentValue}
                          onSelect={() => {
                            field.onChange(name);
                            setOpen(false);
                            setKeyword('');
                          }}
                        />
                      ))}
                    </div>
                    {filteredOptions.items.length === 0 && (
                      <div className="text-muted-foreground py-4 text-center text-xs">
                        {t('menuManagement.iconPicker.empty')}
                      </div>
                    )}
                    <div className="text-muted-foreground mt-2 border-t pt-2 text-xs leading-4">
                      {filteredOptions.total > VISIBLE_LIMIT
                        ? t('menuManagement.iconPicker.truncated', {
                            shown: VISIBLE_LIMIT,
                            total: filteredOptions.total,
                          })
                        : t('menuManagement.iconPicker.total', {
                            total: filteredOptions.total,
                          })}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </FormControl>
            <FormMessage className="text-end" />
          </FormItem>
        );
      }}
    />
  );
}
