import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleAlert } from 'lucide-react';

import { DepositDetail } from '@/api/hooks/review/types';
import { formatFeeValue, resolveFeeTriple } from '@/api/hooks/review/feeReduction';
import { InfoItem } from '@/components/common/InfoItem';
import { LabelItem } from '@/components/common/LabelItem';
import { ToolTip } from '@/components/common/ToolTip';

/**
 * 入金审核详情手续费三列（drift-03）。
 * 金额缺失时渲染 '--'，不阻断审核提交。
 */
export const FeeTripleFields: FC<{ detail: DepositDetail }> = ({ detail }) => {
  const { t } = useTranslation();
  const fee = resolveFeeTriple(detail, 'in', 'detail');

  if (!fee.visible) return null;

  return (
    <>
      <LabelItem
        label={t('feeReduction.standard')}
        ContentDom={<InfoItem info={formatFeeValue(fee.standard, fee.standardCurrency)} />}
      />
      <LabelItem
        label={t('feeReduction.reduced')}
        ContentDom={<InfoItem info={formatFeeValue(fee.reduced, fee.reducedCurrency)} />}
      />
      <LabelItem
        label={
          <span className="flex items-center gap-1">
            {t('feeReduction.actual')}
            <ToolTip content={t('feeReduction.calcTip')}>
              <CircleAlert className="text-muted-foreground size-4" />
            </ToolTip>
          </span>
        }
        ContentDom={<InfoItem info={formatFeeValue(fee.actual, fee.actualCurrency)} />}
      />
    </>
  );
};
