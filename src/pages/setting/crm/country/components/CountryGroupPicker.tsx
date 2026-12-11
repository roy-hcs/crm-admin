import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';
import type { CountryGroup } from '@/api/hooks/setting/country/types';

/**
 * 按洲分组的国家勾选列表
 * 对齐旧页 batchDialog.html 的交互：
 * - 按洲分组，洲名纯文本展示（旧版无洲级 checkbox）
 * - 顶部：全选 / 重置（全部国家）
 * - 每个洲：全选 / 重置——「全选」只勾该洲**可见项**（旧版 :visible），
 *   「重置」清空该洲**全部项**（旧版 clearPart 作用于整组含隐藏项）
 * - 模糊搜索框：按国家名过滤，自动隐藏无匹配国家的洲
 * - 勾选态由外部 selectedIds 控制（受控组件）
 */
export const CountryGroupPicker = ({
  groups,
  selectedIds,
  onToggle,
  onSelectAll,
  onClearAll,
  onToggleContinent,
}: {
  groups: CountryGroup[];
  selectedIds: number[];
  onToggle: (id: number, checked: boolean) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
  /** ids=要操作的国家 id 集合（全选传该洲可见项，重置传整洲） */
  onToggleContinent: (ids: number[], checked: boolean) => void;
}) => {
  const { t } = useTranslation();
  const [keyword, setKeyword] = useState('');

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const normalizedKeyword = keyword.trim().toLowerCase();

  /** 过滤后的分组：每个洲只保留匹配国家，洲内无匹配则整组隐藏 */
  const visibleGroups = useMemo(() => {
    if (!normalizedKeyword) return groups;
    return groups
      .map(group => ({
        ...group,
        country: group.country.filter(item =>
          (item.countryName ?? '').toLowerCase().includes(normalizedKeyword),
        ),
      }))
      .filter(group => group.country.length > 0);
  }, [groups, normalizedKeyword]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-base font-semibold">{t('countryPage.batchSettingTitle')}</span>
        <div className="flex items-center gap-2 text-sm">
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={onSelectAll}
          >
            {t('common.selectAll')}
          </Button>
          <span className="text-muted-foreground">|</span>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={onClearAll}
          >
            {t('common.Reset')}
          </Button>
        </div>
      </div>

      <div className="text-muted-foreground text-xs">{t('countryPage.batchSettingTip')}</div>

      <div className="relative">
        <Input
          className="pr-9"
          value={keyword}
          placeholder={t('countryPage.fuzzyPlaceholder')}
          onChange={event => setKeyword(event.target.value)}
        />
        {keyword.length > 0 && (
          <button
            type="button"
            aria-label={t('common.Reset')}
            className="text-muted-foreground absolute top-1/2 right-3 -translate-y-1/2"
            onClick={() => setKeyword('')}
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {/* 滚动交给 RrhDialog 内容区统一处理，避免嵌套双滚动条 */}
      <div className="pr-1">
        {visibleGroups.length === 0 ? (
          <div className="text-muted-foreground py-6 text-center text-sm">{t('common.NoData')}</div>
        ) : (
          visibleGroups.map(group => {
            // 该洲在原始分组里的全部项（用于「重置」清空整洲，含被过滤隐藏的项）
            const allIds = (groups.find(g => g.continent === group.continent)?.country ?? []).map(
              item => item.id,
            );
            // 该洲当前可见项（用于「全选」只勾可见，对齐旧版 :visible）
            const visibleIds = group.country.map(item => item.id);
            return (
              <div key={group.continent} className="mb-5">
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-sm font-bold">{group.continent}</span>
                  <div className="ml-auto flex items-center gap-2 text-xs">
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="h-auto p-0"
                      onClick={() => onToggleContinent(visibleIds, true)}
                    >
                      {t('common.selectAll')}
                    </Button>
                    <span className="text-muted-foreground">|</span>
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="h-auto p-0"
                      onClick={() => onToggleContinent(allIds, false)}
                    >
                      {t('common.Reset')}
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pl-1">
                  {group.country.map(item => (
                    <label
                      key={item.id}
                      htmlFor={`country-${item.id}`}
                      className="flex cursor-pointer items-center gap-1.5 text-sm"
                    >
                      <Checkbox
                        id={`country-${item.id}`}
                        checked={selectedSet.has(item.id)}
                        onCheckedChange={checked => onToggle(item.id, checked === true)}
                      />
                      <span>{item.countryName}</span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
