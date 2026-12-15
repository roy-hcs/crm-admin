import { cleanup, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WalletSettingPage } from './WalletSettingPage';
import { server } from '@/test/msw/server';
import { useUserStore } from '@/store/userStore';

/**
 * 钱包设置（fe-a-05）组件用例：
 * oracle = getConfig 两条配置的回显态 + platFormSetting/edit 捕获的 JSON body。
 * 重点锁两点：① 保存只提交本页两个字段（部分提交不覆盖其他配置）；
 * ② 页面权限 system:walletSetting:view 门控（无权限时开关禁用、保存隐藏）。
 */

let saveBody: string | null = null;

function registerHandlers() {
  server.use(
    http.get('*/api/system/config/getConfig', ({ request }) => {
      const key = new URL(request.url).searchParams.get('key');
      if (key === 'sys.crmConfig.walletSetting.account') return HttpResponse.text('1');
      if (key === 'sys.crmConfig.walletSetting.allow.create') return HttpResponse.text('0');
      return HttpResponse.text('0');
    }),
    http.post('*/api/system/platFormSetting/edit', async ({ request }) => {
      saveBody = await request.text();
      return HttpResponse.json({ code: 0, msg: 'ok' });
    }),
  );
}

beforeEach(() => {
  saveBody = null;
  registerHandlers();
});

afterEach(() => {
  cleanup();
  useUserStore.setState({ permissions: null });
});

describe('WalletSettingPage（fe-a-05）', () => {
  it('回显两条 getConfig 配置；保存只提交本页两个字段', async () => {
    const user = userEvent.setup();
    renderWithProviders(<WalletSettingPage />);

    // assert: 钱包账户配置 '1' 回显为开启（useWalletAccountSetting → form.reset）
    await waitFor(() => expect(screen.getByRole('switch')).toBeChecked());
    // assert: 允许创建钱包默认 '0'（否）且保存按钮在未改动时禁用（formState.isDirty）
    expect(screen.getByRole('radio', { name: '否' })).toBeChecked();
    expect(screen.getByTestId('wallet-setting-submit')).toBeDisabled();

    await user.click(screen.getByRole('switch'));
    await user.click(screen.getByRole('radio', { name: '是' }));
    await user.click(screen.getByTestId('wallet-setting-submit'));

    // assert: POST body 仅含本页两字段，且值来自表单（account 关、allowCreate 开）
    await waitFor(() => expect(saveBody).not.toBeNull());
    expect(JSON.parse(saveBody as string)).toEqual({
      walletAccountSetting: '0',
      allowCreateWallet: '1',
    });
  });

  it('权限门控：无 system:walletSetting:view 时开关禁用且不渲染保存按钮', async () => {
    useUserStore.setState({ permissions: ['system:country:edit'] });
    renderWithProviders(<WalletSettingPage />);

    // assert: 配置加载完成后开关仍为禁用（canEdit = useHasPerm('system:walletSetting:view') 未命中）
    await waitFor(() => expect(screen.getByRole('switch')).toBeDisabled());
    // assert: 无权限不渲染保存按钮（WalletSettingPage canEdit 条件渲染）
    expect(screen.queryByTestId('wallet-setting-submit')).toBeNull();
  });
});
