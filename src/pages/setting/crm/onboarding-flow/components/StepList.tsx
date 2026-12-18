import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp, GripVertical, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RrhTag } from '@/components/common/RrhTag';
import type {
  AccountConfigServer,
  StepColumnSelection,
} from '@/api/hooks/setting/onboardingFlow/types';
import { STEP_HAS_FIELDS } from '../constants';

/**
 * 客户 Onboarding 路径步骤列表（旧页 stepList）。
 * 按排列顺序展示；支持上下移动、删除步骤、配置字段（account_config 走账户配置弹窗）。
 */
export function StepList({
  steps,
  stepColumns,
  accountConfig,
  onConfigureField,
  onConfigureAccount,
  onRemove,
  onMove,
}: {
  steps: string[];
  stepColumns: Record<string, StepColumnSelection[]>;
  accountConfig: AccountConfigServer[];
  onConfigureField: (stepType: string) => void;
  onConfigureAccount: () => void;
  onRemove: (stepType: string) => void;
  onMove: (stepType: string, direction: -1 | 1) => void;
}) {
  const { t } = useTranslation();

  const accountConfigSummary = () => {
    if (accountConfig.length === 0) return t('onboardingFlowPage.clickToConfig');
    const head =
      accountConfig[0].serverName +
      (accountConfig.length > 1
        ? t('onboardingFlowPage.accountConfig.andOthers', {
            count: accountConfig.length - 1,
          })
        : '');
    return `${head} • ${t('onboardingFlowPage.accountConfig.cardsGenerated', {
      count: accountConfig.length,
    })}`;
  };

  if (steps.length === 0) {
    return (
      <div className="text-muted-foreground py-6 text-center text-sm">
        {t('onboardingFlowPage.noSteps')}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {steps.map((stepType, index) => {
        const hasFields = STEP_HAS_FIELDS[stepType] ?? false;
        const isAccountConfig = stepType === 'account_config';
        const columns = stepColumns[stepType] ?? [];
        const count = isAccountConfig ? accountConfig.length : columns.length;
        const detailText = isAccountConfig
          ? accountConfigSummary()
          : columns.length > 0
            ? t('onboardingFlowPage.configuredFields', { count: columns.length })
            : hasFields
              ? t('onboardingFlowPage.clickToConfig')
              : '';
        const isFirst = index === 0;
        const isLast = index === steps.length - 1;
        return (
          <div
            key={stepType}
            data-testid={`onboarding-step-${stepType}`}
            className="bg-background flex items-center gap-3 rounded-md border px-4 py-3"
          >
            <GripVertical className="text-muted-foreground size-4 shrink-0" />
            <div className="bg-primary text-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold">
              {String(index + 1).padStart(2, '0')}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">
                {t(`onboardingFlowPage.stepNames.${stepType}`, { defaultValue: stepType })}
              </div>
              {detailText && <div className="text-muted-foreground text-xs">{detailText}</div>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {hasFields ? (
                <>
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0"
                    data-testid={`onboarding-configure-${stepType}`}
                    onClick={() =>
                      isAccountConfig ? onConfigureAccount() : onConfigureField(stepType)
                    }
                  >
                    {t('onboardingFlowPage.configure')}
                  </Button>
                  <RrhTag type="info">{count > 0 ? count : '-'}</RrhTag>
                </>
              ) : (
                <RrhTag type="default">{t('onboardingFlowPage.noDetail')}</RrhTag>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 text-red-500 hover:text-red-600"
                aria-label={t('onboardingFlowPage.deleteStep')}
                onClick={() => onRemove(stepType)}
              >
                <Trash2 className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label={t('onboardingFlowPage.moveStepUp')}
                disabled={isFirst}
                onClick={() => onMove(stepType, -1)}
              >
                <ChevronUp className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label={t('onboardingFlowPage.moveStepDown')}
                disabled={isLast}
                onClick={() => onMove(stepType, 1)}
              >
                <ChevronDown className="size-4" />
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
