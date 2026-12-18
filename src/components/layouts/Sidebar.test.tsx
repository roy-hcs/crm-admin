import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/utils/render';
import { server } from '@/test/msw/server';
import { useUserStore } from '@/store/userStore';
import { Sidebar } from './Sidebar';

/**
 * Sidebar 订阅管理菜单权限门控用例。
 * oracle = 展开「设置」分组后「订阅管理」菜单项是否渲染：
 * 旧 RuoYi 菜单挂 system:subscription:view，permissions 未加载（null）时放行。
 */

beforeEach(() => {
  server.use(http.get('*/api/system/menu/list', () => HttpResponse.json([])));
});

afterEach(() => {
  useUserStore.setState({ permissions: null });
});

async function openSettingsGroup() {
  const user = userEvent.setup();
  renderWithProviders(<Sidebar />);
  await user.click(screen.getByRole('button', { name: '设置' }));
}

describe('Sidebar 订阅管理菜单权限门控', () => {
  it('permissions 未加载（null）时放行：展开「设置」可见订阅管理', async () => {
    useUserStore.setState({ permissions: null });
    await openSettingsGroup();

    // assert: useHasPerm 在 permissions=null 时放行，菜单项正常渲染
    expect(await screen.findByText('订阅管理')).toBeInTheDocument();
  });

  it('命中 system:subscription:view 权限时可见订阅管理', async () => {
    useUserStore.setState({ permissions: ['system:subscription:view'] });
    await openSettingsGroup();

    // assert: 权限命中 → 渲染订阅管理菜单项
    expect(await screen.findByText('订阅管理')).toBeInTheDocument();
  });

  it('无 system:subscription:view 权限时不渲染订阅管理', async () => {
    useUserStore.setState({ permissions: ['system:country:edit'] });
    await openSettingsGroup();

    // assert: 权限未命中 → 菜单项从列表移除（「设置」下其他子菜单仍渲染）
    expect(await screen.findByText('交易平台设置')).toBeInTheDocument();
    expect(screen.queryByText('订阅管理')).toBeNull();
  });
});
