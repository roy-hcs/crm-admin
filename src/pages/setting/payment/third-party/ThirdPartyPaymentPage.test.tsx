import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { server } from '@/test/msw/server';
import { useUserStore } from '@/store/userStore';
import { ThirdPartyPaymentPage } from './ThirdPartyPaymentPage';
import { QuickPayDialog } from './components/QuickPayDialog';
import type { QuickPaySettingItem } from '@/api/hooks/setting/quickPay';

/**
 * 第三方支付设置（快捷支付 tab）集成用例。
 *
 * oracle = MSW 捕获的 /system/quickPaySet/* 请求参数与弹窗内联校验文案。
 * 重点锁三点：① 页面三个 tab 与默认入金通道列表回显；
 * ② 新增提交的 form-urlencoded 字段口径（空值省略、status 1/0、手续费模式分流）；
 * ③ 单笔金额范围校验与平台名称唯一性预校验（复用 list 接口）。
 */

const mockRow: QuickPaySettingItem = {
  id: 1,
  platformName: 'QuickPay A',
  platformId: 'AbCd1234',
  platformKey: 'key-a',
  updateUrl: 'https://example.com/notify',
  sort: 10,
  status: true,
  singleMinDeposit: 10,
  singleMaxDeposit: 100,
  userDailyDepositAmount: null,
  userDailyDepositCount: null,
  platformDailyDepositAmount: null,
  platformDailyDepositCount: null,
  singleMinWithdraw: null,
  singleMaxWithdraw: null,
  userDailyWithdrawAmount: null,
  userDailyWithdrawCount: null,
  platformDailyWithdrawAmount: null,
  platformDailyWithdrawCount: null,
  commissionMod: 1,
  commissionRate: 1.5,
  minCommission: 1,
  maxCommission: 10,
  fixCommission: null,
  amountDigits: 2,
};

const captured = {
  add: [] as string[],
  edit: [] as string[],
  list: [] as string[],
  thirdPartyList: [] as string[],
};

let filteredListReturnsDuplicate = false;

function registerHandlers() {
  server.use(
    http.post('*/api/system/quickPaySet/list', async ({ request }) => {
      const body = await request.text();
      captured.list.push(body);
      const params = new URLSearchParams(body);
      const isDuplicateCheck = Boolean(params.get('platformName') || params.get('platformKey'));
      if (isDuplicateCheck) {
        const rows = filteredListReturnsDuplicate ? [mockRow] : [];
        return HttpResponse.json({ code: 0, msg: 'ok', rows, total: String(rows.length) });
      }
      return HttpResponse.json({
        code: 0,
        msg: 'ok',
        rows: [mockRow],
        total: '1',
      });
    }),
    http.post('*/api/system/quickPaySet/add', async ({ request }) => {
      captured.add.push(await request.text());
      return HttpResponse.json({ code: 0, msg: 'ok', data: null });
    }),
    http.post('*/api/system/quickPaySet/edit', async ({ request }) => {
      captured.edit.push(await request.text());
      return HttpResponse.json({ code: 0, msg: 'ok', data: null });
    }),
    http.post('*/api/system/thirdPaymentSetting/list', async ({ request }) => {
      const body = await request.text();
      captured.thirdPartyList.push(body);
      const params = new URLSearchParams(body);
      const channelType = params.get('channelType');
      const rows =
        channelType === '1'
          ? [
              {
                id: 11,
                channelName: 'Deposit Channel A',
                channelType: 1,
                payJoinType: 2,
                payWay: null,
                payType: null,
                currency: 'USD',
                status: true,
                sort: 10,
              },
            ]
          : [
              {
                id: 12,
                channelName: 'Withdraw Channel B',
                channelType: 2,
                payJoinType: 0,
                payWay: null,
                payType: null,
                currency: 'USD',
                status: true,
                sort: 5,
                payChannel: '1',
              },
            ];
      return HttpResponse.json({
        code: 0,
        msg: 'ok',
        rows,
        total: String(rows.length),
      });
    }),
  );
}

beforeEach(() => {
  captured.add.length = 0;
  captured.edit.length = 0;
  captured.list.length = 0;
  captured.thirdPartyList.length = 0;
  filteredListReturnsDuplicate = false;
  registerHandlers();
});

afterEach(() => {
  cleanup();
  useUserStore.setState({ permissions: null });
});

async function openAddDialog() {
  const user = userEvent.setup();
  renderWithProviders(<ThirdPartyPaymentPage />);
  await user.click(screen.getByRole('tab', { name: '快捷支付' }));
  await waitFor(() => expect(screen.getByText('QuickPay A')).toBeInTheDocument());
  await user.click(screen.getByRole('button', { name: '新增' }));
  const dialog = await screen.findByRole('dialog');
  return { user, dialog };
}

describe('ThirdPartyPaymentPage 快捷支付', () => {
  it('默认展示入金通道列表，切到出金/快捷支付分别拉取对应列表', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ThirdPartyPaymentPage />);

    // assert: 默认落在第一个 tab（入金通道），列表请求 channelType=1
    expect(await screen.findByText('Deposit Channel A')).toBeInTheDocument();
    expect(screen.getByText('OpenAPI')).toBeInTheDocument();
    const depositParams = new URLSearchParams(captured.thirdPartyList[0]);
    expect(depositParams.get('channelType')).toBe('1');
    expect(depositParams.get('pageNum')).toBe('1');

    await user.click(screen.getByRole('tab', { name: '出金通道' }));

    // assert: 出金通道列表请求 channelType=2，并渲染出金通道名称
    expect(await screen.findByText('Withdraw Channel B')).toBeInTheDocument();
    const withdrawParams = new URLSearchParams(captured.thirdPartyList[1]);
    expect(withdrawParams.get('channelType')).toBe('2');

    await user.click(screen.getByRole('tab', { name: '快捷支付' }));

    // assert: 快捷支付列表带 pageNum=1/pageSize=10 并渲染平台名称与平台ID
    await waitFor(() => expect(screen.getByText('QuickPay A')).toBeInTheDocument());
    expect(screen.getByText('AbCd1234')).toBeInTheDocument();
    const listParams = new URLSearchParams(captured.list[0]);
    expect(listParams.get('pageNum')).toBe('1');
    expect(listParams.get('pageSize')).toBe('10');
  });

  it('新增快捷支付：单笔金额范围校验拦截，修正后按表单参数提交', async () => {
    const { user, dialog } = await openAddDialog();

    await user.type(
      within(dialog).getByPlaceholderText('请输入平台名称，20个字符以内'),
      'QuickPay A',
    );
    await user.type(within(dialog).getByPlaceholderText('请输入平台方key值'), 'key-a');
    await user.type(
      within(dialog).getByPlaceholderText('请输入接口地址'),
      'https://example.com/notify',
    );
    await user.type(within(dialog).getAllByPlaceholderText('最小金额')[0], '100');
    await user.type(within(dialog).getAllByPlaceholderText('最大金额')[0], '50');

    await user.click(within(dialog).getByRole('button', { name: '确认' }));

    // assert: 单笔入金最小值 100 > 最大值 50 被 superRefine 拦截，不发起 add 请求
    expect(
      await within(dialog).findByText('单笔入金最大金额不能小于单笔入金最小金额'),
    ).toBeInTheDocument();
    expect(captured.add.length).toBe(0);

    const maxInput = within(dialog).getAllByPlaceholderText('最大金额')[0];
    await user.clear(maxInput);
    await user.type(maxInput, '200');
    const commissionRateInput =
      within(dialog).getByPlaceholderText('请输入手续费比例，2位小数以内');
    await user.type(commissionRateInput, '1.234');
    // assert: 手续费输入侧按旧系统 check2DecimalPlaces 限 2 位小数
    expect(commissionRateInput).toHaveValue('1.23');
    await user.type(
      within(dialog).getByPlaceholderText('请输入支付金额小数位精度，限0-8的正数'),
      '2',
    );

    await user.click(within(dialog).getByRole('button', { name: '确认' }));

    // assert: add 以 form-urlencoded 提交，空值省略，status=1、commissionMod=1 且只带比例模式字段
    await waitFor(() => expect(captured.add.length).toBe(1));
    const body = new URLSearchParams(captured.add[0]);
    expect(body.get('platformName')).toBe('QuickPay A');
    expect(body.get('platformKey')).toBe('key-a');
    expect(body.get('updateUrl')).toBe('https://example.com/notify');
    expect(body.get('status')).toBe('1');
    expect(body.get('commissionMod')).toBe('1');
    expect(body.get('singleMinDeposit')).toBe('100');
    expect(body.get('singleMaxDeposit')).toBe('200');
    expect(body.get('commissionRate')).toBe('1.23');
    expect(body.get('amountDigits')).toBe('2');
    expect(body.has('fixCommission')).toBe(false);
    expect(body.has('singleMinWithdraw')).toBe(false);
  });

  it('平台名称重复时提示并阻止提交', async () => {
    filteredListReturnsDuplicate = true;
    const { user, dialog } = await openAddDialog();

    await user.type(
      within(dialog).getByPlaceholderText('请输入平台名称，20个字符以内'),
      'QuickPay A',
    );
    await user.type(within(dialog).getByPlaceholderText('请输入平台方key值'), 'new-key');
    await user.type(
      within(dialog).getByPlaceholderText('请输入接口地址'),
      'https://example.com/notify',
    );
    await user.click(within(dialog).getByRole('button', { name: '确认' }));

    // assert: 复用 list 过滤查询命中同名记录后回填字段错误，不发起 add 请求
    expect(await within(dialog).findByText('平台名称已存在')).toBeInTheDocument();
    expect(captured.add.length).toBe(0);
    const checkBodies = captured.list.filter(body => body.includes('platformName='));
    expect(checkBodies.length).toBeGreaterThan(0);
  });

  it('编辑回显：金额保留 2 位小数、手续费保留 4 位小数，且不改动可直接提交', async () => {
    const user = userEvent.setup();
    renderWithProviders(<QuickPayDialog open mode="edit" item={mockRow} />);
    const dialog = await screen.findByRole('dialog');

    // assert: 库表 decimal(16,2) 金额字段回显 2 位小数，decimal(16,4) 手续费字段回显 4 位小数
    expect(within(dialog).getAllByPlaceholderText('最小金额')[0]).toHaveValue('10.00');
    expect(within(dialog).getAllByPlaceholderText('最大金额')[0]).toHaveValue('100.00');
    expect(within(dialog).getByPlaceholderText('请输入手续费比例，2位小数以内')).toHaveValue(
      '1.5000',
    );
    expect(within(dialog).getByPlaceholderText('最低手续费，2位小数以内')).toHaveValue('1.0000');
    expect(within(dialog).getByPlaceholderText('最高手续费，2位小数以内')).toHaveValue('10.0000');

    await user.click(within(dialog).getByRole('button', { name: '确认' }));

    // assert: 4 位小数回显值能通过校验，edit 提交仍按数字口径传参
    await waitFor(() => expect(captured.edit.length).toBe(1));
    const body = new URLSearchParams(captured.edit[0]);
    expect(body.get('id')).toBe('1');
    expect(body.get('singleMinDeposit')).toBe('10');
    expect(body.get('singleMaxDeposit')).toBe('100');
    expect(body.get('commissionRate')).toBe('1.5');
    expect(body.get('minCommission')).toBe('1');
    expect(body.get('maxCommission')).toBe('10');
  });
});
