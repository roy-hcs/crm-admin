import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FundFlowPage } from './FundFlowPage';
import { server } from '@/test/msw/server';

/**
 * CAP-32158 组件用例：账户详情资金流水（旧版 account_flow.html，CAP-31663 已发布）操作类型列。
 * oracle = 表格操作类型列的可观测文案（zh locale）：
 * type 19/20 先取字典标签，其余走原后台 oprType 分类、无匹配显示 '-'。
 * 无正式卡 → 路径 B（docs/ADDING-TEST-CASES.md §1）；kb_ref / caseId 非阻断项，不自行编 ID。
 */

const capturedFundFlowRequests: string[] = [];

/* CrmDealAccountFundFlowItem 其余字段本用例不消费，统一 null 兜底 */
const baseRow = {
  serverId: null,
  server: null,
  serverType: null,
  time: null,
  currency: 'USD',
  digits: 2,
  accountGroupList: null,
  serverGroupList: null,
  opeTypeList: null,
  accounts: null,
  orderNum: null,
  balance: null,
  crmShowId: null,
  name: null,
  crmUserName: null,
  typeName: null,
};

function registerFundFlowHandlers() {
  server.use(
    http.get('*/api/system/dict/type', () => HttpResponse.json([])),
    http.post('*/api/system/crmDealAccount/fundFlow/detail-1', async ({ request }) => {
      capturedFundFlowRequests.push(await request.text());
      return HttpResponse.json({
        code: 200,
        msg: '',
        total: '3',
        priceSum: -45,
        rows: [
          {
            ...baseRow,
            login: '100001',
            ticket: 30001,
            timeStr: '2026-12-10 10:00:00',
            comment: 'SO compensation',
            type: 19,
            flowType: 1,
            profit: -100,
          },
          {
            ...baseRow,
            login: '100002',
            ticket: 30002,
            timeStr: '2026-12-10 10:01:00',
            comment: 'SO Credit Compensation',
            type: 20,
            flowType: 1,
            profit: 50,
          },
          {
            ...baseRow,
            login: '100003',
            name: 'C3',
            ticket: 30003,
            timeStr: '2026-12-10 10:02:00',
            comment: 'normal-adjust',
            type: 1,
            flowType: null,
            profit: 5,
          },
        ],
      });
    }),
  );
}

beforeEach(() => {
  capturedFundFlowRequests.length = 0;
  registerFundFlowHandlers();
});

afterEach(() => {
  cleanup();
});

describe('FundFlowPage 操作类型列（CAP-32158 / account_flow 基线）', () => {
  it('type=19 行显示「强平补偿」；type=20 行显示「信用额强平补偿」', async () => {
    renderWithProviders(<FundFlowPage id="detail-1" />);

    // assert: fundFlow 列表请求落地后再判列文案（useCrmDealAccountFundFlow mount 即查）
    await waitFor(() => expect(capturedFundFlowRequests.length).toBe(1));
    // assert: type=19 → zh 标签 强平补偿（cell 拦截分支 type === 19）
    expect(await screen.findByText('强平补偿')).toBeInTheDocument();
    // assert: type=20 → zh 标签 信用额强平补偿（cell 拦截分支 type === 20）
    expect(screen.getByText('信用额强平补偿')).toBeInTheDocument();
  });

  it('非 19/20 行走 oprType 分类；分类无匹配显示「-」（行内其余列已给值，唯一 - 即操作类型列）', async () => {
    renderWithProviders(<FundFlowPage id="detail-1" />);

    // assert: fundFlow 列表请求落地后再判回退分支（同一 handler、计数复置防串扰）
    await waitFor(() => expect(capturedFundFlowRequests.length).toBe(1));
    // assert: flowType=null 不落入任何 oprType 分支 → 操作类型列显示 '-'（100003 行内唯一）
    const unmatchedRow = within(screen.getByText('100003').closest('tr') as HTMLElement);
    expect(unmatchedRow.getByText('-')).toBeInTheDocument();
  });
});
