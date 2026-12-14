import { useCallback, useMemo } from 'react';
import { FieldPath, FieldValues } from 'react-hook-form';
import { useCrmFormContext } from '@/contexts/form';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { RrhSearchSelect } from '@/components/common/RrhSearchSelect';
import { fetchCurrencyPairRows } from '@/api/hooks/setting/personalizedRate';
import { pickCurrencyPair, type CurrencyPairItem } from '@/api/hooks/setting/personalizedRate';
import { cn } from '@/lib/utils';

/** 货币对下拉的查询参数（`/system/exchangeRate/list` 的 sCurrency / tCurrency 双向模糊） */
export interface CurrencyPairQuery {
  pageNum: number;
  pageSize: number;
  sCurrency: string;
  tCurrency: string;
}

/**
 * 货币对搜索下拉（旧页 `#currencyPairSelect` / `#exchangeRateId` 的 select2 远程搜索）。
 *
 * 为什么不用 `FormSearchSelect`：它只把 option 的 value 写回表单，拿不到 option 的 label；
 * 而个性化汇率提交需要同时带 `exchangeRateId` + `sCurrency` + `tCurrency` 三个字段
 * （旧 add.html 的 change 回调从选中项文本 `USD/EUR` 拆出两个币种）。这里用
 * `RrhSearchSelect` 的 `onSelect` 回调把币种一并回传，避免为拿币种再打一次详情接口。
 */
export function CurrencyPairSelect<T extends FieldValues>({
  name,
  label,
  placeholder,
  className,
  disabled = false,
  verticalLabel = true,
  displayLabel,
  onPairChange,
}: {
  name: FieldPath<T>;
  label: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  /** 标签在上（抽屉/弹窗表单）还是标签在左（行内），与仓内 FormSelect 默认一致 */
  verticalLabel?: boolean;
  /** 编辑回显用：列表行里的 `sCurrency/tCurrency` 拼出来的文本 */
  displayLabel?: string;
  onPairChange?: (pair: { exchangeRateId: string; sCurrency: string; tCurrency: string }) => void;
}) {
  const { form } = useCrmFormContext<T>();

  const params = useMemo<CurrencyPairQuery>(
    () => ({ pageNum: 1, pageSize: 20, sCurrency: '', tCurrency: '' }),
    [],
  );

  const fetchFunction = useCallback((query: CurrencyPairQuery) => fetchCurrencyPairRows(query), []);

  const mapOption = useCallback((item: CurrencyPairItem) => {
    const pair = pickCurrencyPair(item);
    return { value: String(item.id), label: `${pair.sCurrency}/${pair.tCurrency}` };
  }, []);

  /** 关键词含 `/` 时按货币对拆开分别模糊匹配（与旧页 select2 的 term 处理一致） */
  const buildSearchParams = useCallback((base: CurrencyPairQuery, keyword: string) => {
    const term = keyword.trim();
    const slashIndex = term.indexOf('/');
    return {
      ...base,
      pageNum: 1,
      sCurrency: slashIndex > -1 ? term.slice(0, slashIndex).trim() : term,
      tCurrency: slashIndex > -1 ? term.slice(slashIndex + 1).trim() : term,
    };
  }, []);

  const getNextParams = useCallback(
    (current: CurrencyPairQuery) => ({ ...current, pageNum: Number(current.pageNum ?? 1) + 1 }),
    [],
  );

  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem
          className={cn(
            'text-foreground text-sm',
            verticalLabel ? '' : 'flex items-center',
            className,
          )}
        >
          <FormLabel className={cn(verticalLabel ? '' : 'basis-3/12', 'leading-5')}>
            {label}
          </FormLabel>
          <FormControl className={cn('grow-0', verticalLabel ? 'basis-full' : 'basis-9/12')}>
            <div className="w-full">
              <RrhSearchSelect<CurrencyPairQuery, CurrencyPairItem>
                fetchFunction={fetchFunction}
                params={params}
                mapOption={mapOption}
                buildSearchParams={buildSearchParams}
                getNextParams={getNextParams}
                value={field.value ? String(field.value) : ''}
                displayLabel={displayLabel}
                disabled={disabled}
                placeholder={placeholder}
                onSelect={option => {
                  field.onChange(option.value);
                  const [sCurrency, tCurrency] = option.label.split('/');
                  onPairChange?.({
                    exchangeRateId: option.value,
                    sCurrency: (sCurrency ?? '').trim(),
                    tCurrency: (tCurrency ?? '').trim(),
                  });
                }}
              />
            </div>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
