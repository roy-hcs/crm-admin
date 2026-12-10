import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TradingAccountTransactionsPage } from './TradingAccountTransactionsPage';
import { TradingAccountTransactionsForm } from './TradingAccountTransactionsForm';
import { server } from '@/test/msw/server';

/**
 * CAP-32158 组件用例：交易账户资金流水操作类型列映射 + 搜索表单字典来源。
 * oracle = 表格操作类型列的可观测文案（zh locale）与 MSW 捕获的 /system/dict/type 请求 dictType。
 * 旧版基线（crmUserDeal.html，CAP-31663 已发布）：type 19/20 先取字典标签、其余走原后台
 * oprType 分类；搜索下拉用 sys_finance_type 字典。
 * 无正式卡 → 路径 B（docs/ADDING-TEST-CASES.md §1）；kb_ref / caseId 非阻断项，不自行编 ID。
 */

const capturedListBodies: string[] = [];
const capturedDictTypes: string[] = [];

/* CrmUserDealItem 其余字段本用例不消费，统一 null 兜底 */
const baseRow = {
  server: null,
  symbol: null,
  open_time: null,
  swaps: null,
  uuid: null,
  close_price: null,
  balance: null,
  sl: null,
  commission: null,
  lot_size: null,
  currency: null,
  open_price: null,
  crmLastName: null,
  crmShowId: null,
  ticket: null,
  time_stamp: null,
  close_time: null,
  server_id: null,
  volume: null,
  digits: null,
  time: null,
  order_num: null,
  tp: null,
  server_type: null,
  crmName: null,
  name: null,
};

function registerPageHandlers() {
  server.use(
    http.post('*/api/system/mtService/list', () =>
      HttpResponse.json({
        code: 200,
        msg: '',
        total: '1',
        rows: [{ id: 'srv-1', aliasName: 'S1' }],
      }),
    ),
    // AccountScope 工具栏挂载即拉代理下拉（空集合即可，本用例不消费）
    http.post('*/api/system/crmUser/listBase', () => HttpResponse.json({ rows: [], total: 0 })),
    http.post('*/api/system/crmUserDeal/list', async ({ request }) => {
      capturedListBodies.push(await request.text());
      return HttpResponse.json({
        code: 200,
        msg: '',
        total: '4',
        rows: [
          {
            ...baseRow,
            id: '1',
            login: '100001',
            type: 19,
            flowType: 1,
            comment: null,
            profit: -100,
          },
          {
            ...baseRow,
            id: '2',
            login: '100002',
            type: 20,
            flowType: 1,
            comment: null,
            profit: 50,
          },
          { ...baseRow, id: '3', login: '100003', type: 1, flowType: 3, comment: null, profit: 5 },
          {
            ...baseRow,
            id: '4',
            login: '100004',
            type: 1,
            flowType: null,
            comment: null,
            profit: 10,
            crmLastName: 'C4',
            crmShowId: 'S4',
          },
        ],
      });
    }),
  );
}

beforeEach(() => {
  capturedListBodies.length = 0;
  capturedDictTypes.length = 0;
  registerPageHandlers();
});

afterEach(() => {
  cleanup();
});

describe('TradingAccountTransactionsPage 操作类型列（CAP-32158）', () => {
  it('type=19 行显示「强平补偿」；type=20 行显示「信用额强平补偿」（SO 补偿两枚举先于通用分类）', async () => {
    renderWithProviders(<TradingAccountTransactionsPage />);

    // assert: 主列表请求落地后再判列文案（enabled: !!serverId，serverId 由 mtService/list 首行填充）；
    // captured.length===1 可证伪，防 loading 态或上一用例数据串扰
    await waitFor(() => expect(capturedListBodies.length).toBe(1));
    // assert: type=19 → zh 标签 强平补偿（cell 拦截分支 type === 19）
    expect(await screen.findByText('强平补偿')).toBeInTheDocument();
    // assert: type=20 → zh 标签 信用额强平补偿（cell 拦截分支 type === 20）
    expect(screen.getByText('信用额强平补偿')).toBeInTheDocument();
  });

  it('非 19/20 行走原后台 oprType 分类：flowType=3 显示「费用」；分类无匹配显示「--」', async () => {
    renderWithProviders(<TradingAccountTransactionsPage />);

    // assert: 主列表请求落地后再判回退分支（同一 handler、计数复置防串扰）
    await waitFor(() => expect(capturedListBodies.length).toBe(1));
    // assert: flowType=3 → oprType 命中费用分支（type.12）→ zh 费用（回退分支 1 条）
    expect(await screen.findByText('费用')).toBeInTheDocument();
    // assert: flowType=null 不落入任何 oprType 分支 → 行内显示 '--'
    // （该行 crmLastName/crmShowId 已给值，行内唯一 '--' 即操作类型列）
    const unmatchedRow = within(screen.getByText('100004').closest('tr') as HTMLElement);
    expect(unmatchedRow.getByText('--')).toBeInTheDocument();
  });
});

describe('TradingAccountTransactionsForm 操作类型字典来源（CAP-32158）', () => {
  it('操作类型下拉按 sys_finance_type 拉字典（含 19/20 两枚举），不再请求钱包字典 crm_wallet_opr_type', async () => {
    server.use(
      http.get('*/api/system/dict/type', ({ request }) => {
        capturedDictTypes.push(new URL(request.url).searchParams.get('dictType') || '');
        return HttpResponse.json([
          {
            dictCode: '19',
            dictSort: '19',
            dictLabel: '强平补偿',
            dictValue: '19',
            dictType: 'sys_finance_type',
            cssClass: null,
            listClass: null,
            isDefault: 'N',
            status: '0',
          },
          {
            dictCode: '20',
            dictSort: '20',
            dictLabel: '信用额强平补偿',
            dictValue: '20',
            dictType: 'sys_finance_type',
            cssClass: null,
            listClass: null,
            isDefault: 'N',
            status: '0',
          },
        ]);
      }),
      http.get('*/api/system/crmDealAccount/getDealAccountGroupList', () => HttpResponse.json([])),
    );

    renderWithProviders(
      <TradingAccountTransactionsForm
        setParams={() => {}}
        setCommonParams={() => {}}
        setServerId={() => {}}
        serverOptions={[]}
        initialServerId=""
        reset={() => {}}
        params={{}}
        commonParams={{}}
      />,
    );

    // assert: 表单挂载即请求 sys_finance_type 字典（TradingAccountTransactionsForm useDictType 改 key）
    await waitFor(() => expect(capturedDictTypes).toContain('sys_finance_type'));
    // assert: 钱包操作字典 crm_wallet_opr_type 不再被请求（错字典下拉永远缺 SO 补偿两枚举）
    expect(capturedDictTypes).not.toContain('crm_wallet_opr_type');
  });
});
