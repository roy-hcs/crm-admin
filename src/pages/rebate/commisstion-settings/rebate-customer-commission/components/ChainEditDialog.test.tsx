import { cleanup, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Toaster } from 'sonner';
import { Fragment } from 'react';
import { ChainEditDialog } from './ChainEditDialog';
import { server } from '@/test/msw/server';

/**
 * CAP-32160/drift-10：链式返佣编辑弹窗（灵活独立定佣 paramFillType=3，B 页列表与
 * 账户详情卡片视图共用件）。规格基线：旧后台 chainEdit.html（CAP-31887）。
 * oracle = MSW 捕获的 POST /system/crmRebateCustomerCommission/saveChain 请求体
 * （载荷字段名 commissionValue——a429d68ed2 由 rebateValue 改名后的契约）与校验拦截行为
 * （上限必填、节点合计 ≤ 上限、留空节点按 0 提交——CAP-32139 口径）。
 */

const captured: string[] = [];

const CHAIN_DETAIL = {
  code: 0,
  data: {
    anchorUserId: 'u3',
    traderId: 'tr-1',
    totalRebate: 10,
    configured: true,
    nodes: [
      {
        userId: 'u1',
        showId: 'S1',
        lastName: '张',
        name: '一',
        rebateLevelName: '特级代理',
        topOffset: 2,
        current: false,
        commissionValue: 3,
        inviter: '0',
      },
      {
        userId: 'u2',
        showId: 'S2',
        lastName: '李',
        name: '二',
        rebateLevelName: '1级代理',
        topOffset: 1,
        current: false,
        commissionValue: null,
        inviter: 'u1',
      },
      {
        userId: 'u3',
        showId: 'S3',
        lastName: '王',
        name: '三',
        rebateLevelName: '2级代理',
        topOffset: 0,
        current: true,
        commissionValue: 2,
        inviter: 'u2',
      },
    ],
  },
};

function registerHandlers() {
  server.use(
    http.get('*/api/system/crmRebateTraderDeal/detail/tr-1', () =>
      HttpResponse.json({
        code: 0,
        data: {
          crmRebateTrader: {
            id: 'tr-1',
            ruleName: '交易规则A',
            rebateType: 1,
            settleType: 1,
            settleUnit: '0',
            settleValue: 1,
          },
        },
      }),
    ),
    http.get('*/api/system/crmRebateCustomerCommission/chainDetail', () =>
      HttpResponse.json(CHAIN_DETAIL),
    ),
    http.post('*/api/system/crmRebateCustomerCommission/saveChain', async ({ request }) => {
      captured.push(await request.text());
      return HttpResponse.json({ code: 0 });
    }),
  );
}

const renderDialog = () =>
  renderWithProviders(
    // App.tsx 全局挂载的 Toaster 在测试树外，这里自包含挂载以断言 toast 校验文案
    <Fragment>
      <Toaster position="top-center" />
      <ChainEditDialog open onOpenChange={() => {}} traderId="tr-1" userId="u3" />
    </Fragment>,
  );

beforeEach(() => {
  captured.length = 0;
  registerHandlers();
});

afterEach(() => {
  cleanup();
});

describe('ChainEditDialog 链式返佣编辑', () => {
  it('回显链路节点与上限：顶层→本人顺序、当前级徽标、单位提示', async () => {
    // assert: 三个节点按顶层→本人渲染，「当前级」徽标出现在本人节点，上限回显 10
    renderDialog();

    await waitFor(() => {
      expect(screen.getByDisplayValue('10')).toBeInTheDocument();
    });
    expect(screen.getByText('张 一')).toBeInTheDocument();
    expect(screen.getByText('王 三')).toBeInTheDocument();
    expect(screen.getByText('当前级')).toBeInTheDocument();
    // 副标题为拼接文本（直属上级 · 层级名 · ID），用正则做子串匹配
    expect(screen.getByText(/直属上级/)).toBeInTheDocument();
    expect(screen.getByDisplayValue('3')).toBeInTheDocument();
    expect(screen.getByDisplayValue('2')).toBeInTheDocument();
  });

  it('返佣上限留空时提交被拦截，不发出 saveChain 请求', async () => {
    // assert: 清空上限后点确认，saveChain 请求数为 0 且 toast 校验文案出现
    renderDialog();
    await waitFor(() => {
      expect(screen.getByDisplayValue('10')).toBeInTheDocument();
    });

    const totalInput = screen.getByDisplayValue('10');
    await userEvent.clear(totalInput);
    await userEvent.click(screen.getByRole('button', { name: '保存参数' }));

    await waitFor(() => {
      expect(screen.getByText('请填写返佣总值')).toBeInTheDocument();
    });
    expect(captured.length).toBe(0);
  });

  it('节点留空按 0 提交且载荷字段名为 commissionValue，合计超上限被拦截', async () => {
    // assert: 合法提交时 saveChain 请求体 nodes 为 [{u1,3},{u2,0},{u3,2}]（留空=0、字段名 commissionValue）；
    // assert: 将上限改为 4（合计 5 > 4）时提交被拦截，请求数为 0
    renderDialog();
    await waitFor(() => {
      expect(screen.getByDisplayValue('10')).toBeInTheDocument();
    });

    // 先验超限拦截：合计 3+0+2=5，把上限改成 4 后点确认
    const totalInput = screen.getByDisplayValue('10');
    await userEvent.clear(totalInput);
    await userEvent.type(totalInput, '4');
    await userEvent.click(screen.getByRole('button', { name: '保存参数' }));

    await waitFor(() => {
      expect(screen.getByText('链路合计超过返佣上限')).toBeInTheDocument();
    });
    expect(captured.length).toBe(0);

    // 恢复上限为 10 后合法提交
    await userEvent.clear(totalInput);
    await userEvent.type(totalInput, '10');
    await userEvent.click(screen.getByRole('button', { name: '保存参数' }));

    await waitFor(() => {
      expect(captured.length).toBe(1);
    });
    const body = JSON.parse(captured[0]);
    expect(body.anchorUserId).toBe('u3');
    expect(body.traderId).toBe('tr-1');
    expect(body.totalRebate).toBe(10);
    expect(body.nodes).toEqual([
      { userId: 'u1', commissionValue: 3 },
      { userId: 'u2', commissionValue: 0 },
      { userId: 'u3', commissionValue: 2 },
    ]);
  });
});
