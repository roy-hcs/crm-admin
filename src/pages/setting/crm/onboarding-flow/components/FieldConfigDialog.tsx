import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RrhDialog } from '@/components/common/RrhDialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { useOnboardingStepColumns } from '@/api/hooks/setting/onboardingFlow/api';
import type { StepColumnSelection } from '@/api/hooks/setting/onboardingFlow/types';
import { FIELD_SOURCE_LABEL_KEYS, FIELD_TYPE_LABEL_KEYS } from '../constants';
import { getColumnOptionKey } from '../helpers';

/**
 * 字段内容配置弹窗（旧页 add/edit 的 colConfigModal）。
 * 打开时按 stepType 拉取可配字段（GET /system/onboarding/step/columns），
 * 勾选后仅回传选择结果，随主流程 save/update 一并落库。
 */
export function FieldConfigDialog({
  open,
  onOpenChange,
  stepType,
  selectedColumns,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stepType: string | null;
  selectedColumns: StepColumnSelection[];
  onApply: (columns: StepColumnSelection[]) => void;
}) {
  const { t } = useTranslation();
  const {
    data: columns = [],
    isLoading,
    isError,
  } = useOnboardingStepColumns(stepType ?? undefined, { enabled: open && !!stepType });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const initRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      initRef.current = null;
      return;
    }
    if (!stepType || isLoading) return;
    if (initRef.current === stepType) return;
    initRef.current = stepType;
    setSelected(new Set((selectedColumns ?? []).map(column => String(column.columnId))));
  }, [open, stepType, isLoading, selectedColumns]);

  const toggleColumn = (key: string, checked: boolean) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const selectAll = () => {
    setSelected(new Set(columns.map(getColumnOptionKey)));
  };

  const clearAll = () => {
    setSelected(new Set());
  };

  const handleApply = () => {
    const next: StepColumnSelection[] = [];
    columns.forEach(column => {
      const key = getColumnOptionKey(column);
      if (selected.has(key)) {
        next.push({ columnId: key, columnName: column.columnName ?? undefined });
      }
    });
    onApply(next);
  };

  return (
    <RrhDialog
      title={t('onboardingFlowPage.fieldConfigTitle')}
      open={open}
      onOpenChange={onOpenChange}
      onCancel={() => onOpenChange(false)}
      onConfirm={handleApply}
      confirmText={t('onboardingFlowPage.applyConfig')}
      cancelText={t('onboardingFlowPage.cancel')}
      variant="large"
      leftDom={
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={selectAll}>
            {t('onboardingFlowPage.selectAll')}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={clearAll}>
            {t('onboardingFlowPage.clearAll')}
          </Button>
        </div>
      }
    >
      {isLoading ? (
        <div className="text-muted-foreground py-10 text-center text-sm">
          {t('onboardingFlowPage.loading')}
        </div>
      ) : isError ? (
        <div className="text-destructive py-10 text-center text-sm">
          {t('onboardingFlowPage.loadFailed')}
        </div>
      ) : columns.length === 0 ? (
        <div className="text-muted-foreground py-10 text-center text-sm">
          {t('onboardingFlowPage.noFields')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 py-2 sm:grid-cols-2">
          {columns.map(column => {
            const key = getColumnOptionKey(column);
            const checked = selected.has(key);
            const metaParts: string[] = [];
            if (column.columnSource !== null && column.columnSource !== undefined) {
              const sourceKey = FIELD_SOURCE_LABEL_KEYS[column.columnSource];
              if (sourceKey) metaParts.push(t(sourceKey));
            }
            if (column.columnType !== null && column.columnType !== undefined) {
              const typeKey = FIELD_TYPE_LABEL_KEYS[column.columnType];
              if (typeKey) metaParts.push(t(typeKey));
            }
            return (
              <label
                key={key}
                className="hover:bg-accent flex cursor-pointer items-start gap-2 rounded-md border p-3"
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={value => toggleColumn(key, !!value)}
                  className="mt-0.5"
                />
                <div>
                  <div className="text-sm font-medium">{column.columnName || `ID:${key}`}</div>
                  {metaParts.length > 0 && (
                    <div className="text-muted-foreground mt-0.5 text-xs">
                      {metaParts.join('・')}
                    </div>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      )}
    </RrhDialog>
  );
}
