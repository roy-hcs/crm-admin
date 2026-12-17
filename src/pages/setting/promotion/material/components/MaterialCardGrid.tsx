import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhSelect } from '@/components/common/RrhSelect';
import { RrhTag } from '@/components/common/RrhTag';
import type { MaterialItem } from '@/api/hooks/setting/promotionalMaterial';
import { cn } from '@/lib/utils';

const PAGE_SIZE_OPTIONS = [
  { value: '10', label: '10' },
  { value: '25', label: '25' },
  { value: '50', label: '50' },
];

type PageItem = number | 'ellipsis-start' | 'ellipsis-end';

/** 生成数字页码（最多 7 个，含首尾页与省略号，对齐旧页 renderCardPagination） */
function buildPageItems(currentPage: number, totalPages: number): PageItem[] {
  const maxVisible = 7;
  if (totalPages <= maxVisible) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const half = Math.floor(maxVisible / 2);
  let startPage: number;
  let endPage: number;
  if (currentPage <= half + 1) {
    startPage = 1;
    endPage = maxVisible;
  } else if (currentPage >= totalPages - half) {
    startPage = totalPages - maxVisible + 1;
    endPage = totalPages;
  } else {
    startPage = currentPage - half;
    endPage = currentPage + half;
  }
  const items: PageItem[] = [];
  if (startPage > 1) {
    items.push(1);
    if (startPage > 2) items.push('ellipsis-start');
  }
  for (let page = startPage; page <= endPage; page += 1) {
    items.push(page);
  }
  if (endPage < totalPages) {
    if (endPage < totalPages - 1) items.push('ellipsis-end');
    items.push(totalPages);
  }
  return items;
}

/** 素材标签串 → 标签数组（兼容后端 tagList 或逗号分隔 tag） */
function splitTags(item: MaterialItem): string[] {
  if (item.tagList && item.tagList.length > 0) return item.tagList.filter(Boolean);
  if (!item.tag) return [];
  return item.tag
    .split(',')
    .map(tag => tag.trim())
    .filter(Boolean);
}

/**
 * 推广素材卡片视图（对齐旧页 `renderCardView` + 卡片分页栏）。
 * 列表/卡片切换由父页面控制，卡片视图下隐藏批量上/下架按钮。
 */
export const MaterialCardGrid = ({
  items,
  loading,
  pageNum,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  onCardClick,
  renderActions,
}: {
  items: MaterialItem[];
  loading: boolean;
  /** 0-based 页码 */
  pageNum: number;
  pageSize: number;
  total: number;
  onPageChange: (pageIndex: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onCardClick?: (item: MaterialItem) => void;
  renderActions: (item: MaterialItem) => ReactNode;
}) => {
  const { t } = useTranslation();
  const [jumpValue, setJumpValue] = useState('');
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : pageNum * pageSize + 1;
  const to = Math.min((pageNum + 1) * pageSize, total);
  const pageItems = buildPageItems(pageNum + 1, totalPages);

  useEffect(() => {
    setJumpValue('');
  }, [pageNum, pageSize]);

  const handleJump = () => {
    const parsed = parseInt(jumpValue, 10);
    if (Number.isNaN(parsed)) return;
    const target = Math.min(Math.max(parsed, 1), totalPages);
    onPageChange(target - 1);
    setJumpValue('');
  };

  const statusTagType = (status?: number | null) => {
    if (status === 1) return 'success' as const;
    if (status === 2) return 'error' as const;
    return 'default' as const;
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 p-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: pageSize }).map((_, index) => (
          <div key={index} className="bg-muted h-80 animate-pulse rounded-md" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="text-muted-foreground py-12 text-center text-sm">{t('common.NoData')}</div>
    );
  }

  return (
    <div data-testid="promotional-material-card-view">
      <div className="grid grid-cols-1 gap-4 p-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {items.map(item => {
          const preview = item.imgList?.[0] ?? '';
          const tags = splitTags(item);
          const categoryText =
            item.category == null ? '-' : t(`promotionalMaterialPage.category${item.category}`);
          const statusText =
            item.status == null ? '-' : t(`promotionalMaterialPage.status${item.status}`);
          return (
            <div
              key={item.id}
              data-testid="promotional-material-card"
              className="bg-background flex cursor-pointer flex-col overflow-hidden rounded-lg border transition-shadow hover:shadow-md"
              onClick={() => onCardClick?.(item)}
            >
              <div className="bg-muted flex h-[200px] shrink-0 items-center justify-center border-b">
                {preview ? (
                  <img src={preview} alt={item.name} className="h-full w-full object-cover" />
                ) : (
                  <ImageIcon className="text-muted-foreground size-9" />
                )}
              </div>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="truncate text-sm font-medium" title={item.name}>
                  {item.name || '-'}
                </div>
                {item.describe && (
                  <div className="text-muted-foreground truncate text-xs" title={item.describe}>
                    {item.describe}
                  </div>
                )}
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {tags.map(tag => (
                      <span
                        key={tag}
                        className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {(item.sizeList?.length ?? 0) > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {item.sizeList?.map((size, index) => (
                      <span
                        key={`${size}-${index}`}
                        className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-xs text-sky-600"
                      >
                        {size}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-between text-xs">
                  <span>{categoryText}</span>
                  <RrhTag type={statusTagType(item.status)}>{statusText}</RrhTag>
                </div>
                <div className="text-muted-foreground flex items-center justify-between text-xs">
                  <span>{item.createTime || '-'}</span>
                  <span>{item.downloadCount ?? 0}</span>
                </div>
                <div
                  className="mt-auto flex gap-2 border-t pt-2"
                  onClick={event => event.stopPropagation()}
                >
                  {renderActions(item)}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-2">
        <div className="text-muted-foreground text-sm">
          {t('promotionalMaterialPage.cardPageInfo', { from, to, total })}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <RrhSelect
            options={PAGE_SIZE_OPTIONS.map(option => ({
              value: option.value,
              label: t('promotionalMaterialPage.cardPageSizeOption', { size: option.label }),
            }))}
            value={String(pageSize)}
            onValueChange={value => {
              onPageSizeChange(Number(value));
              onPageChange(0);
            }}
            showRowValue={false}
            className="mr-2 w-36"
            aria-label={t('common.RowsPerPage')}
          />
          <RrhButton
            type="button"
            variant="ghost"
            size="sm"
            className="size-8 px-0"
            disabled={pageNum <= 0}
            aria-label={t('common.Previous')}
            onClick={() => onPageChange(pageNum - 1)}
          >
            <ChevronLeft className="size-4" />
          </RrhButton>
          {pageItems.map(item =>
            typeof item === 'number' ? (
              <button
                key={`page-${item}`}
                type="button"
                data-testid={`promotional-material-card-page-${item}`}
                className={cn(
                  'h-8 min-w-8 cursor-pointer rounded-md px-2 text-sm',
                  item === pageNum + 1 ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
                )}
                onClick={() => {
                  if (item !== pageNum + 1) onPageChange(item - 1);
                }}
              >
                {item}
              </button>
            ) : (
              <span key={item} className="text-muted-foreground px-1 text-sm">
                &hellip;
              </span>
            ),
          )}
          <RrhButton
            type="button"
            variant="ghost"
            size="sm"
            className="size-8 px-0"
            disabled={pageNum + 1 >= totalPages}
            aria-label={t('common.Next')}
            onClick={() => onPageChange(pageNum + 1)}
          >
            <ChevronRight className="size-4" />
          </RrhButton>
          <span className="text-muted-foreground ml-2 flex items-center gap-1 text-sm whitespace-nowrap">
            <span>{t('promotionalMaterialPage.cardJumpBefore')}</span>
            <Input
              className="h-8 w-12 px-1 text-center"
              value={jumpValue}
              inputMode="numeric"
              aria-label={t('promotionalMaterialPage.cardJumpBefore')}
              data-testid="promotional-material-card-jump-input"
              onChange={event => setJumpValue(event.target.value.replace(/\D/g, ''))}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  handleJump();
                }
              }}
            />
            <span>{t('promotionalMaterialPage.cardJumpAfter')}</span>
          </span>
        </div>
      </div>
    </div>
  );
};
