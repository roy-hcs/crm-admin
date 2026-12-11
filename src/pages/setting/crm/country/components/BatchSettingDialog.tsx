import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { RrhDialog } from '@/components/common/RrhDialog';
import { useCountryBatchSetting } from '@/api/hooks/setting/country/api';
import type { CountryGroup, CountryItem } from '@/api/hooks/setting/country/types';
import { CountryGroupPicker } from './CountryGroupPicker';

/**
 * 批量设置弹窗（旧页 system/crmCountry/batchDialog.html）
 *
 * 旧页 batchDialog 是视图端点（后端直出 dataList），React 不迁移视图端点：
 * 改用已登记的 POST /system/country/list 拉全量国家，前端按洲分组，
 * 勾选态取 country.status，提交时传「全部勾选 id 串」给 batchSetting
 * （后端 batchUpdateStatus 全量覆盖：ids 内置 1、其余置 0）。
 */
export const BatchSettingDialog = ({
  open,
  setOpen,
  countries,
  onSuccess,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** 全量国家（由页面用一个大 pageSize 的 list 请求提供） */
  countries: CountryItem[];
  onSuccess?: () => void;
}) => {
  const { t } = useTranslation();
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const { mutateAsync: batchSetting, isPending } = useCountryBatchSetting();

  /** 按洲分组（ continentName 为洲名；空值归到「未分组」） */
  const groups = useMemo<CountryGroup[]>(() => {
    const byContinent = new Map<string, CountryItem[]>();
    countries.forEach(item => {
      const key = item.continentName || '';
      const bucket = byContinent.get(key);
      if (bucket) bucket.push(item);
      else byContinent.set(key, [item]);
    });
    return Array.from(byContinent.entries()).map(([continent, list]) => ({
      continent,
      country: list,
    }));
  }, [countries]);

  /** 打开时用当前启用状态初始化勾选（对齐旧页 th:checked="${country.status}"） */
  useEffect(() => {
    if (!open) return;
    setSelectedIds(countries.filter(item => item.status).map(item => item.id));
  }, [open, countries]);

  const handleToggle = useCallback((id: number, checked: boolean) => {
    setSelectedIds(prev =>
      checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter(value => value !== id),
    );
  }, []);

  const handleToggleContinent = useCallback(
    (continent: string, checked: boolean) => {
      const group = groups.find(item => item.continent === continent);
      const ids = (group?.country ?? []).map(item => item.id);
      setSelectedIds(prev =>
        checked
          ? Array.from(new Set([...prev, ...ids]))
          : prev.filter(value => !ids.includes(value)),
      );
    },
    [groups],
  );

  const handleSelectAll = useCallback(() => {
    setSelectedIds(countries.map(item => item.id));
  }, [countries]);

  const handleClearAll = useCallback(() => setSelectedIds([]), []);

  const handleConfirm = useCallback(async () => {
    try {
      await batchSetting(selectedIds.join(','));
      toast.success(t('common.success'));
      setOpen(false);
      onSuccess?.();
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  }, [batchSetting, selectedIds, setOpen, onSuccess, t]);

  return (
    <RrhDialog
      title={t('countryPage.batchSetting')}
      open={open}
      onOpenChange={next => !next && setOpen(false)}
      onCancel={() => setOpen(false)}
      onConfirm={() => void handleConfirm()}
      isConfirmDisabled={isPending}
      formLoading={isPending}
      variant="large"
    >
      <CountryGroupPicker
        groups={groups}
        selectedIds={selectedIds}
        onToggle={handleToggle}
        onSelectAll={handleSelectAll}
        onClearAll={handleClearAll}
        onToggleContinent={handleToggleContinent}
      />
    </RrhDialog>
  );
};
