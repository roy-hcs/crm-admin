import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '@/test/msw/server';
import { useUserStore } from '@/store/userStore';
import { ChannelPanel } from './components/ChannelPanel';
import { WithdrawPayChannelDialog } from './components/WithdrawPayChannelDialog';
import { DepositChannelDialog } from './components/DepositChannelDialog';
import { ChannelKeyDialog } from './components/ChannelKeyDialog';
import type { ThirdPartyPaymentListItem } from '@/api/hooks/setting/thirdPartyPayment';

/**
 * 第三方支付设置 · 入金/出金通道（ChannelPanel / 弹窗 / Key 弹窗）集成用例。
 *
 * 场景：① 入金通道新增表单提交（多语言 JSON、支付信息、状态、适用用户默认值）；
 * ② 入金单笔金额范围校验拦截提交；
 * ③ 出金通道编辑回显 + 动态通道参数 + channelConfig 提交口径；
 * ④ Key 弹窗默认打码、viewKey 显示/复制、editKey 更换 Key。
 *
 * oracle：MSW 捕获的 /system/thirdPaymentSetting/* 请求体（JSON body 与 query）与页面校验文案。
 * 证据：新增/编辑均为 POST application/json（后端 @RequestBody），列表为 form 参数。
 * 存在理由：入金/出金字段口径与旧页一致（空值省略、JSON 字符串字段、通道参数合并规则），
 * 回归时能直接定位字段级差异；Key 弹窗涉及权限与明文展示，需锁定默认打码行为。
 */

const mockDepositRow: ThirdPartyPaymentListItem = {
  id: 11,
  channelName: 'Deposit Channel A',
  channelType: 1,
  payJoinType: 2,
  payWay: null,
  payType: null,
  currency: 'USD',
  status: true,
  sort: 10,
};

const mockWithdrawRow: ThirdPartyPaymentListItem = {
  id: 2,
  channelName: '示例出金通道',
  channelType: 2,
  payJoinType: 0,
  payWay: null,
  payType: null,
  currency: 'USD,EUR',
  status: true,
  sort: -1,
  payChannel: '1',
};

const captured = {
  add: [] as Record<string, unknown>[],
  edit: [] as Record<string, unknown>[],
  list: [] as string[],
  resetKey: [] as string[],
  checkName: [] as string[],
  checkInRemark: [] as string[],
};

const mockWithdrawDetail = {
  ...mockWithdrawRow,
  remark: '',
  channelConfig: { channel: '__SAVED__', merchantNo: '__SAVED__' },
  channelCategory: '1',
  logo: '',
  restrictCurrency: 1,
  // 后端空值落库为 -1：回显需按未配置处理，不能显示 -1.00 卡住校验
  minWithdraw: -1,
  maxWithdraw: -1,
  exchangeRateFloat: 0,
  commissionMod: 1,
  commissionRate: -1,
  minCommission: -1,
  maxCommission: -1,
  fixCommission: -1,
  specificCurrencyLimits: [],
  specificCurrencyCommissions: [],
  timeEnabled: 0,
  availableTimeConfig: null,
  needVerify: 0,
  limitSingle: null,
  limitDay: null,
  limitMonth: null,
  roleIds: [],
  amountDigits: 2,
  languages: [
    { id: 1, language: 'zh-CN', languageName: '简体中文', channelName: '示例出金通道', remark: '' },
    {
      id: 2,
      language: 'en-US',
      languageName: 'English',
      channelName: 'Demo Withdraw Channel',
      remark: '',
    },
  ],
};

const mockChannels = [
  {
    channel: '1',
    channelName: 'Mock Bank Channel',
    params: [
      {
        param_name: 'channel',
        param_type: 'text',
        is_require: true,
        default_value: '1',
        decimal_count: 0,
        description: '通道',
        is_dynamic: false,
        value: null,
      },
      {
        param_name: 'merchantNo',
        param_type: 'text',
        is_require: true,
        default_value: '',
        decimal_count: 0,
        description: '商户号',
        is_dynamic: false,
        value: null,
      },
      {
        param_name: 'rate',
        param_type: 'decimal',
        is_require: false,
        default_value: '',
        decimal_count: 2,
        description: '费率',
        is_dynamic: false,
        value: null,
      },
    ],
    currency_list: [
      { currency: 'USD', currency_name: 'USD' },
      { currency: 'EUR', currency_name: 'EUR' },
    ],
  },
];

let languageDictRows = [
  { dictValue: 'zh-CN', dictLabel: '简体中文' },
  { dictValue: 'en-US', dictLabel: 'English' },
];

function registerHandlers() {
  server.use(
    http.get('*/api/system/dict/type', ({ request }) => {
      const dictType = new URL(request.url).searchParams.get('dictType');
      if (dictType === 'sys_language') {
        return HttpResponse.json(languageDictRows);
      }
      if (dictType === 'sys_currency') {
        return HttpResponse.json([
          { dictValue: 'USD', dictLabel: 'USD' },
          { dictValue: 'EUR', dictLabel: 'EUR' },
        ]);
      }
      if (dictType === 'sys_channel_category') {
        return HttpResponse.json([{ dictValue: '1', dictLabel: '银行' }]);
      }
      return HttpResponse.json([]);
    }),
    http.post('*/api/system/currency/list', () =>
      HttpResponse.json({
        code: 0,
        msg: 'ok',
        rows: [
          { id: '1', currencyAbbr: 'USD' },
          { id: '2', currencyAbbr: 'EUR' },
        ],
        total: '2',
      }),
    ),
    http.post('*/api/system/thirdPaymentSetting/list', async ({ request }) => {
      const body = await request.text();
      captured.list.push(body);
      const params = new URLSearchParams(body);
      // 唯一性预校验（复用 list）：默认返回空列表（不重复）
      if (params.has('channelName') || params.has('inRemark')) {
        return HttpResponse.json({ code: 0, msg: 'ok', rows: [], total: '0' });
      }
      const channelType = params.get('channelType');
      const rows = channelType === '1' ? [mockDepositRow] : [mockWithdrawRow];
      return HttpResponse.json({
        code: 0,
        msg: 'ok',
        rows,
        total: String(rows.length),
      });
    }),
    http.post('*/api/system/thirdPaymentSetting/add', async ({ request }) => {
      captured.add.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json({ code: 0, msg: 'ok', data: null });
    }),
    http.post('*/api/system/thirdPaymentSetting/edit', async ({ request }) => {
      captured.edit.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json({ code: 0, msg: 'ok', data: null });
    }),
    http.put('*/api/system/thirdPaymentSetting/reset-key', ({ request }) => {
      captured.resetKey.push(new URL(request.url).search);
      return HttpResponse.json({ code: 0, msg: 'ok', data: null });
    }),
    http.get('*/api/system/thirdPaymentSetting/detail/:id', () =>
      HttpResponse.json({ code: 0, msg: 'ok', data: mockWithdrawDetail }),
    ),
    http.get('*/api/system/thirdPaymentSetting/channels', () =>
      HttpResponse.json({ code: 0, msg: 'ok', data: mockChannels }),
    ),
    http.get('*/api/system/thirdPaymentSetting/check-name', ({ request }) => {
      captured.checkName.push(new URL(request.url).search);
      return HttpResponse.json({ code: 0, msg: 'ok', data: false });
    }),
    http.get('*/api/system/thirdPaymentSetting/check-in-remark', ({ request }) => {
      captured.checkInRemark.push(new URL(request.url).search);
      return HttpResponse.json({ code: 0, msg: 'ok', data: false });
    }),
    http.post('*/api/system/thirdPaymentSetting/remove', () =>
      HttpResponse.json({ code: 0, msg: 'ok', data: null }),
    ),
  );
}

beforeEach(() => {
  captured.add.length = 0;
  captured.edit.length = 0;
  captured.list.length = 0;
  captured.resetKey.length = 0;
  captured.checkName.length = 0;
  captured.checkInRemark.length = 0;
  languageDictRows = [
    { dictValue: 'zh-CN', dictLabel: '简体中文' },
    { dictValue: 'en-US', dictLabel: 'English' },
  ];
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
  registerHandlers();
});

afterEach(() => {
  cleanup();
  useUserStore.setState({ permissions: null });
  vi.restoreAllMocks();
});

async function openDepositAddDialog() {
  const user = userEvent.setup();
  renderWithProviders(<ChannelPanel channelType={1} />);
  await waitFor(() => expect(screen.getByText('Deposit Channel A')).toBeInTheDocument());
  await user.click(screen.getByRole('button', { name: '新增' }));
  const dialog = await screen.findByRole('dialog');
  return { user, dialog };
}

async function selectOption(
  user: ReturnType<typeof userEvent.setup>,
  combobox: HTMLElement,
  optionName: string,
) {
  await user.click(combobox);
  await user.click(await screen.findByRole('option', { name: optionName }));
}

describe('第三方支付设置 · 入金/出金通道', () => {
  it('入金新增：填写必填项后按 JSON body 提交，含多语言与默认字段', async () => {
    const { user, dialog } = await openDepositAddDialog();

    expect(within(dialog).getByRole('heading', { name: '新增入金通道' })).toBeInTheDocument();
    // assert: 字典返回后默认选中第一个语言（后端已把系统默认语言排在第一），内容区可见
    expect(within(dialog).getByRole('tab', { name: '简体中文' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.type(
      within(dialog).getByPlaceholderText('请输入通道名称，32个字符以内'),
      'New Deposit',
    );
    // 收款货币为必填下拉（第一个 combobox）
    await selectOption(user, within(dialog).getAllByRole('combobox')[0], 'USD');
    await user.type(
      within(dialog).getByPlaceholderText('请输入API接口，128个字符以内'),
      'https://example.com/api',
    );

    await user.click(within(dialog).getByRole('button', { name: '确认' }));

    // assert: add 以 JSON body 提交，channelType=1、默认 payJoinType=2、状态 1、时间关闭
    await waitFor(() => expect(captured.add.length).toBe(1));
    const body = captured.add[0];
    expect(body.channelType).toBe(1);
    expect(body.channelName).toBe('New Deposit');
    expect(body.payJoinType).toBe(2);
    expect(body.apiUrl).toBe('https://example.com/api');
    expect(body.currency).toBe('USD');
    expect(body.status).toBe(1);
    expect(body.commissionMod).toBe(1);
    expect(body.timeEnabled).toBe(0);
    expect(body.needVerify).toBe(0);
    expect(body.digitsCompensate).toBe(0);
    // assert: 强制KYC 默认关闭提交 0
    expect(body.forceKyc).toBe(0);
    expect(body.cashierOpenScheme).toBe(1);
    expect(body.restrictCurrency).toBe('1');
    expect(body.availableTimeConfig).toBe('');
    expect(body.specificCurrencyLimits).toBe('');
    expect(body.specificCurrencyCommissions).toBe('');
    // assert: languages 为 JSON 字符串，首语言名称同步主表 channelName
    const languages = JSON.parse(String(body.languages)) as Array<Record<string, unknown>>;
    expect(languages).toHaveLength(2);
    expect(languages[0]).toMatchObject({ language: 'zh-CN', channelName: 'New Deposit' });
    // assert: 适用用户默认勾选「全部」，以 JSON 字符串提交
    expect(JSON.parse(String(body.applicableUserSettings))).toMatchObject({
      applicableMode: 1,
      applicableTypes: ['1'],
    });
    // assert: 比例模式不提交固定手续费字段，内部对接专属字段不提交
    expect('fixCommission' in body).toBe(false);
    expect('mchId' in body).toBe(false);
    // assert: 名称查重走真实 check-name 接口（携带 channelType 与 channelName）
    expect(captured.checkName[0]).toContain('channelType=1');
    expect(captured.checkName[0]).toContain('channelName=New+Deposit');
  });

  it('默认语言取 sys_language 字典第一位（后端将默认语言排首位）', async () => {
    languageDictRows = [
      { dictValue: 'en-US', dictLabel: 'English' },
      { dictValue: 'zh-CN', dictLabel: '简体中文' },
    ];
    const { dialog } = await openDepositAddDialog();

    // assert: 默认激活字典第一项（后端已把系统默认语言排第一），而非硬编码兜底语言
    await waitFor(() =>
      expect(within(dialog).getByRole('tab', { name: 'English' })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    );
    expect(within(dialog).getByRole('tab', { name: '简体中文' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    expect(within(dialog).getByPlaceholderText('请输入通道名称，32个字符以内')).toBeInTheDocument();
  });

  it('入金新增：开启强制KYC并选择黑名单模式后随表单提交', async () => {
    const { user, dialog } = await openDepositAddDialog();

    await user.type(
      within(dialog).getByPlaceholderText('请输入通道名称，32个字符以内'),
      'Kyc Blacklist',
    );
    await selectOption(user, within(dialog).getAllByRole('combobox')[0], 'USD');
    await user.type(
      within(dialog).getByPlaceholderText('请输入API接口，128个字符以内'),
      'https://example.com/api',
    );
    await user.click(within(dialog).getByRole('switch', { name: '强制KYC' }));
    await user.click(within(dialog).getByRole('radio', { name: '黑名单' }));

    await user.click(within(dialog).getByRole('button', { name: '确认' }));

    // assert: 强制KYC 开关开启提交 1
    await waitFor(() => expect(captured.add.length).toBe(1));
    const body = captured.add[0];
    expect(body.forceKyc).toBe(1);
    // assert: 适用用户名单模式选择黑名单后提交 applicableMode=2
    expect(JSON.parse(String(body.applicableUserSettings))).toMatchObject({
      applicableMode: 2,
      applicableTypes: ['1'],
    });
  });

  it('入金新增：单笔最低入金大于最高入金被校验拦截，不发起 add', async () => {
    const { user, dialog } = await openDepositAddDialog();

    await user.type(
      within(dialog).getByPlaceholderText('请输入通道名称，32个字符以内'),
      'Range Check',
    );
    await selectOption(user, within(dialog).getAllByRole('combobox')[0], 'USD');
    await user.type(
      within(dialog).getByPlaceholderText('请输入API接口，128个字符以内'),
      'https://example.com/api',
    );
    const zeroOrNullInputs = within(dialog).getAllByPlaceholderText('输入0或为空表示没有限制');
    await user.type(zeroOrNullInputs[0], '100');
    await user.type(zeroOrNullInputs[1], '50');

    await user.click(within(dialog).getByRole('button', { name: '确认' }));

    // assert: superRefine 拦截并展示单笔入金范围错误，不发起 add 请求
    expect(
      await within(dialog).findByText('单笔最高入金金额请大于单笔最低入金金额'),
    ).toBeInTheDocument();
    expect(captured.add.length).toBe(0);
  });

  it('出金编辑：回显详情并提交动态通道参数 channelConfig 与逗号货币串', async () => {
    const user = userEvent.setup();
    renderWithProviders(<WithdrawPayChannelDialog open mode="edit" item={mockWithdrawRow} />);
    const dialog = await screen.findByRole('dialog');

    // assert: 编辑回显通道名称（多语言首 tab）与已选通道的只读 channel 参数
    await waitFor(() =>
      expect(within(dialog).getAllByDisplayValue('示例出金通道').length).toBeGreaterThan(0),
    );
    // assert: 旧 editWithdraw 启用用户角色，编辑态展示角色选择
    expect(within(dialog).getByText('用户角色')).toBeInTheDocument();
    const channelParamInput = within(dialog)
      .getAllByDisplayValue('1')
      .find(el => (el as HTMLInputElement).disabled);
    expect(channelParamInput).toBeDefined();

    await user.click(within(dialog).getByRole('button', { name: '确认' }));

    // assert: edit 以 JSON body 提交，channelType=2、payChannel/channelConfig/currency 口径正确
    await waitFor(() => expect(captured.edit.length).toBe(1));
    const body = captured.edit[0];
    expect(body.id).toBe(2);
    expect(body.channelType).toBe(2);
    expect(body.channelName).toBe('示例出金通道');
    expect(body.payJoinType).toBe(0);
    expect(body.payChannel).toBe('1');
    expect(body.currency).toBe('USD,EUR');
    // assert: -1 占位值不提交（空值省略），不会被校验拦截
    expect('minWithdraw' in body).toBe(false);
    expect('maxWithdraw' in body).toBe(false);
    expect('commissionRate' in body).toBe(false);
    expect('sort' in body).toBe(false);
    expect(body.needVerify).toBe(0);
    expect(body.timeEnabled).toBe(0);
    expect(body.availableTimeConfig).toBe('');
    // assert: 编辑态未改动的通道参数不提交空值（留空沿用后端已保存值）
    const channelConfig = JSON.parse(String(body.channelConfig)) as Record<string, string>;
    expect(channelConfig).toEqual({ channel: '1' });
    // assert: 未开启免审时不提交限额字段
    expect('limitSingle' in body).toBe(false);
    expect('limitDay' in body).toBe(false);
    expect('limitMonth' in body).toBe(false);
  });

  it('入金编辑：存量富文本提示按 HTML 渲染，不展示原始标签', async () => {
    const richRemark = '<p><b>Rich Tip</b></p>';
    server.use(
      http.get('*/api/system/thirdPaymentSetting/detail/:id', () =>
        HttpResponse.json({
          code: 0,
          msg: 'ok',
          data: {
            ...mockWithdrawDetail,
            id: 11,
            channelType: 1,
            channelName: 'Deposit Channel A',
            payJoinType: 2,
            apiUrl: 'https://example.com/api',
            currency: 'USD',
            remark: richRemark,
            languages: [
              {
                id: 1,
                language: 'zh-CN',
                languageName: '简体中文',
                channelName: 'Deposit Channel A',
                remark: richRemark,
              },
              {
                id: 2,
                language: 'en-US',
                languageName: 'English',
                channelName: 'Deposit Channel A EN',
                remark: richRemark,
              },
            ],
          },
        }),
      ),
    );
    renderWithProviders(<DepositChannelDialog open mode="edit" item={mockDepositRow} />);
    const dialog = await screen.findByRole('dialog');

    // assert: 存量 HTML 提示经富文本编辑器渲染为文本内容，而不是显示原始标签
    await waitFor(() => expect(within(dialog).getByText('Rich Tip')).toBeInTheDocument());
    expect(within(dialog).queryByText(richRemark)).not.toBeInTheDocument();
  });

  it('出金列表不展示支付通道列，新增弹窗不展示用户角色（对齐旧页）', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ChannelPanel channelType={2} />);
    await waitFor(() => expect(screen.getByText('示例出金通道')).toBeInTheDocument());

    // assert: 旧列表页 payChannel 列已注释弃用，不渲染支付通道列
    expect(screen.queryByText('支付通道')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '新增' }));
    const dialog = await screen.findByRole('dialog');
    // assert: 旧 addWithdraw 角色块整段注释，新增态不展示用户角色
    expect(within(dialog).queryByText('用户角色')).not.toBeInTheDocument();
  });

  it('Key 弹窗：权限点使用 system:thirdPartyPaymentSetting:viewKey/editKey 前缀', async () => {
    useUserStore.setState({ permissions: ['system:thirdPartyPaymentSetting:viewKey'] });
    const keyItem: ThirdPartyPaymentListItem = { ...mockDepositRow, payKey: 'ABC123' };

    const { unmount } = renderWithProviders(
      <ChannelKeyDialog open setOpen={() => {}} item={keyItem} onResetSuccess={() => {}} />,
    );
    const dialog = await screen.findByRole('dialog');

    // assert: 仅 viewKey 权限时显示「显示Key」，不显示「更换Key」
    expect(within(dialog).getByRole('button', { name: '显示Key' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: '更换Key' })).not.toBeInTheDocument();
    unmount();

    useUserStore.setState({ permissions: ['system:thirdPartyPaymentSetting:editKey'] });
    renderWithProviders(
      <ChannelKeyDialog open setOpen={() => {}} item={keyItem} onResetSuccess={() => {}} />,
    );
    const dialog2 = await screen.findByRole('dialog');
    // assert: 仅 editKey 权限时显示「更换Key」，不显示「显示Key」
    expect(within(dialog2).getByRole('button', { name: '更换Key' })).toBeInTheDocument();
    expect(within(dialog2).queryByRole('button', { name: '显示Key' })).not.toBeInTheDocument();
  });

  it('Key 弹窗：默认打码，viewKey 显示并复制，editKey 确认后重置 Key', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const onResetSuccess = vi.fn();
    const keyItem: ThirdPartyPaymentListItem = {
      ...mockDepositRow,
      payKey: 'ABC123',
    };

    renderWithProviders(
      <ChannelKeyDialog open setOpen={() => {}} item={keyItem} onResetSuccess={onResetSuccess} />,
    );
    const dialog = await screen.findByRole('dialog');

    // assert: 默认打码显示，不暴露明文
    expect(within(dialog).getByTestId('channel-key-value')).toHaveTextContent('******');

    await user.click(within(dialog).getByRole('button', { name: '显示Key' }));

    // assert: 点击眼睛后展示明文并可复制
    expect(within(dialog).getByTestId('channel-key-value')).toHaveTextContent('ABC123');
    await user.click(within(dialog).getByRole('button', { name: '复制Key' }));
    expect(writeText).toHaveBeenCalledWith('ABC123');

    await user.click(within(dialog).getByRole('button', { name: '更换Key' }));
    const alert = await screen.findByRole('alertdialog');
    expect(within(alert).getByText('确定更换Key？')).toBeInTheDocument();
    await user.click(within(alert).getByRole('button', { name: '确认' }));

    // assert: 重置 Key 走 PUT /reset-key?id=，成功后回调刷新列表
    await waitFor(() => expect(captured.resetKey.length).toBe(1));
    expect(captured.resetKey[0]).toBe('?id=11');
    await waitFor(() => expect(onResetSuccess).toHaveBeenCalled());
  });
});
