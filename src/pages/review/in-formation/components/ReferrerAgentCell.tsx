import { CrmInfoVerifyItem } from '@/api/hooks/review';

type ReferrerAgentCellProps = {
  /** 后端 list 返回的单行审核记录（CAP-31580：推荐人姓名 + 推荐人账户ID） */
  row: CrmInfoVerifyItem;
};

/**
 * 信息审核列表「推荐人/代理」列单元格。
 * 与老页面 crmInfoVerify.html 对齐：姓名一行、账户ID一行，两者都没有时显示 '-'。
 */
export function ReferrerAgentCell({ row }: ReferrerAgentCellProps) {
  const { inviterName, inviterShowId } = row;
  if (!inviterName && !inviterShowId) {
    return <div className="text-center">-</div>;
  }

  return (
    <div className="text-center">
      <div>{inviterName || ''}</div>
      <div>{inviterShowId || ''}</div>
    </div>
  );
}
