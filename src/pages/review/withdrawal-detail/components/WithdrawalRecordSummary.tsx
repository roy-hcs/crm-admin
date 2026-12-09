import type { FC } from 'react';
import { useTranslation } from 'react-i18next';

import { useSumWithdrawAmount } from '@/api/hooks/review';
import type { withdrawalDetailItem } from '@/api/hooks/review/types';
import { resolveReceiveAccountInfo } from '@/api/hooks/review/withdrawExtra/api';
import { InfoItem } from '@/components/common/InfoItem';
import { LabelItem } from '@/components/common/LabelItem';

/**
 * 出金审核详情「出金记录 + 收款账户」区块（drift-12 / CAP-31872）。
 * 出金记录取已有的 sumWithdrawalAmount 接口（近 7 天），
 * 收款账户由 detail 字段映射；后端补独立 JSON 后只需改接口层映射。
 */
export const WithdrawalRecordSummary: FC<{ detail: withdrawalDetailItem }> = ({ detail }) => {
  const { t } = useTranslation();
  const { data: sumData } = useSumWithdrawAmount({
    userId: detail.userId,
    subTime: detail.subTime,
    days: '7',
  });
  const receiveAccount = resolveReceiveAccountInfo(detail);
  const totalCount = sumData?.[0]?.size ?? 0;
  const totalAmount = sumData?.[0]?.sum ?? 0;
  const currency = detail.targetCurrency || '-';

  return (
    <div>
      <h2 className="text-normal py-1.5 text-base font-bold md:py-3 md:text-lg">
        {t('withdrawRecordInfo.title')}
      </h2>
      <LabelItem
        label={t('withdrawRecordInfo.period')}
        ContentDom={<InfoItem info={t('withdrawRecordInfo.last7Days')} />}
      />
      <LabelItem
        label={t('withdrawRecordInfo.totalCount')}
        ContentDom={<InfoItem info={String(totalCount)} />}
      />
      <LabelItem
        label={t('withdrawRecordInfo.totalAmount')}
        ContentDom={<InfoItem info={`${totalAmount} ${currency}`.trim()} />}
      />

      {receiveAccount && (
        <>
          <h2 className="text-normal py-1.5 text-base font-bold md:py-3 md:text-lg">
            {t('withdrawRecordInfo.receiveAccount')}
          </h2>
          <LabelItem
            label={t('table.paymentCurrency')}
            ContentDom={<InfoItem info={receiveAccount.currency || '-'} />}
          />
          <LabelItem
            label={t('table.paymentAccount')}
            ContentDom={
              <InfoItem
                info={
                  `${receiveAccount.accountName || ''} ${receiveAccount.accountNo || ''}`.trim() ||
                  '-'
                }
              />
            }
          />
          <LabelItem
            label={t('table.paymentBank')}
            ContentDom={
              <InfoItem
                info={
                  `${receiveAccount.bankName || ''} ${receiveAccount.branchName || ''}`.trim() ||
                  '-'
                }
              />
            }
          />
          <LabelItem
            label={t('table.swiftCode')}
            ContentDom={<InfoItem info={receiveAccount.swiftCode || '-'} />}
          />
        </>
      )}
    </div>
  );
};
