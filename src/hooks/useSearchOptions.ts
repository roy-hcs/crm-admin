import { BaseOption } from '@/components/common/RrhMultiSelect';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type SearchFetchParams = {
  pageNum: number;
  pageSize: number;
  keyword: string;
};

export type SearchFetchItem = {
  label: string | null;
  value: string | number | null;
};

export type SearchFetchResult = {
  list: SearchFetchItem[];
  total?: number;
  hasMore?: boolean;
};

interface UseSearchOptionsParams {
  pageSize: number;
  initialOptions?: BaseOption[];
  fetchOptions: (params: SearchFetchParams) => Promise<SearchFetchResult>;
  debounceMs?: number;
}

export function useSearchOptions({
  pageSize,
  initialOptions = [],
  fetchOptions,
  debounceMs = 300,
}: UseSearchOptionsParams) {
  const [keyword, setKeyword] = useState('');
  const [options, setOptions] = useState<BaseOption[]>(initialOptions);
  const [pageNum, setPageNum] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const normalizedKeyword = useMemo(() => keyword.trim(), [keyword]);

  const mergeUniqueOptions = useCallback((base: BaseOption[], incoming: BaseOption[]) => {
    const map = new Map<string, BaseOption>();
    base.forEach(item => map.set(item.value.toString(), item));
    incoming.forEach(item => map.set(item.value.toString(), item));
    return [...map.values()];
  }, []);

  useEffect(() => {
    setOptions(prev => mergeUniqueOptions(prev, initialOptions));
  }, [initialOptions, mergeUniqueOptions]);

  /**
   * 用 ref 持有 initialOptions：`loadOptions` 要读它，但不能把它放进 deps
   * ——`loadOptions` 在防抖首屏 effect 的依赖里，一旦它的身份随 initialOptions
   * （调用方常传内联数组）变化，就会反复重排首屏请求。
   */
  const initialOptionsRef = useRef(initialOptions);
  initialOptionsRef.current = initialOptions;

  const loadOptions = useCallback(
    async (params: SearchFetchParams, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      try {
        const res = await fetchOptions(params);
        const list = (res.list || [])
          .filter(item => item.value !== null && item.label !== null)
          .map(item => ({
            value: item.value as string | number,
            label: item.label as string,
          }));

        // 非追加（首屏 / 换关键词）时必须把 initialOptions 一起带上：
        // 否则「编辑回显的 id 不在第一页结果里」时，options 被整页结果覆盖，
        // 触发器里的已选项瞬间变空（值还在 field 里，但界面显示「未选择」）。
        setOptions(prev =>
          append
            ? mergeUniqueOptions(prev, list)
            : mergeUniqueOptions(initialOptionsRef.current, list),
        );

        if (typeof res.hasMore === 'boolean') {
          setHasMore(res.hasMore);
        } else {
          setHasMore(list.length >= params.pageSize);
        }
      } catch (error) {
        console.error('useSearchOptions loadOptions error:', error);
        if (!append) {
          // 请求失败时保留 initialOptions，避免把回显值也一起清掉
          setOptions(initialOptionsRef.current);
        }
        setHasMore(false);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [fetchOptions, mergeUniqueOptions],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setPageNum(1);
      loadOptions(
        {
          pageNum: 1,
          pageSize,
          keyword: normalizedKeyword,
        },
        false,
      );
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [debounceMs, normalizedKeyword, pageSize, loadOptions]);

  const handleLoadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    const nextPage = pageNum + 1;
    setPageNum(nextPage);
    loadOptions(
      {
        pageNum: nextPage,
        pageSize,
        keyword: normalizedKeyword,
      },
      true,
    );
  }, [hasMore, loadOptions, loading, loadingMore, normalizedKeyword, pageNum, pageSize]);

  return {
    keyword,
    setKeyword,
    options,
    hasMore,
    loading,
    loadingMore,
    handleLoadMore,
  };
}
