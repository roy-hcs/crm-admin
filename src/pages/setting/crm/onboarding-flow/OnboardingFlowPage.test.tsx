import { cleanup, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OnboardingFlowPage } from './OnboardingFlowPage';
import { server } from '@/test/msw/server';
import { useUserStore } from '@/store/userStore';

/**
 * Onboarding 流程配置列表（fe-n-02）组件用例：
 * oracle = MSW 捕获的 list / changeStatus / remove 请求 body 与行内操作渲染集。
 * 重点锁：① 默认方案（isDefault=1）开关禁用且不展示编辑/删除；
 * ② 启停走 form 参数 id/status，删除走 form 参数 ids。
 */

const listBodies: string[] = [];
const changeStatusBodies: string[] = [];
const removeBodies: string[] = [];

const rows = [
  {
    id: 1,
    flowName: '默认方案',
    flowCode: 'DEFAULT',
    country: '1',
    countryName: '默认',
    customerType: '["individual"]',
    productType: 'Forex',
    priority: 50,
    isDefault: 1,
    admissionPath: 'direct',
    status: 1,
  },
  {
    id: 2,
    flowName: '澳洲流程',
    flowCode: 'AU',
    country: '2',
    countryName: '澳大利亚',
    customerType: '["retail"]',
    productType: 'Forex,CFD',
    priority: 80,
    isDefault: 0,
    admissionPath: 'basic_register',
    status: 1,
  },
];

function registerHandlers() {
  server.use(
    http.post('*/api/system/onboarding/list', async ({ request }) => {
      listBodies.push(await request.text());
      return HttpResponse.json({ rows, total: rows.length });
    }),
    http.post('*/api/system/onboarding/changeStatus', async ({ request }) => {
      changeStatusBodies.push(await request.text());
      return HttpResponse.json({ code: 0, msg: 'ok' });
    }),
    http.post('*/api/system/onboarding/remove', async ({ request }) => {
      removeBodies.push(await request.text());
      return HttpResponse.json({ code: 0, msg: 'ok' });
    }),
  );
}

HTMLElement.prototype.setPointerCapture = () => {};
HTMLElement.prototype.releasePointerCapture = () => {};

beforeEach(() => {
  listBodies.length = 0;
  changeStatusBodies.length = 0;
  removeBodies.length = 0;
  registerHandlers();
});

afterEach(() => {
  cleanup();
  useUserStore.setState({ permissions: null });
});

describe('OnboardingFlowPage（fe-n-02）', () => {
  it('首屏按分页请求列表；无搜索/重置入口；默认方案开关禁用且无操作，地区方案操作收敛为下拉', async () => {
    renderWithProviders(<OnboardingFlowPage />);

    // assert: mount 即按 pageNum=1/pageSize=10/空 flowName 请求列表
    await waitFor(() => expect(listBodies.length).toBe(1));
    const params = new URLSearchParams(listBodies[0]);
    expect(params.get('pageNum')).toBe('1');
    expect(params.get('pageSize')).toBe('10');
    expect(params.get('flowName')).toBe('');
    // assert: 旧页 showSearch=false，列表页不渲染搜索输入框与搜索/重置按钮
    expect(screen.queryByTestId('onboarding-flow-search-button')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();

    // assert: 默认方案行不渲染操作入口（isDefault=1 直接 return null）
    await waitFor(() => expect(screen.getByText('澳洲流程')).toBeInTheDocument());
    expect(screen.queryByTestId('onboarding-flow-operate-1')).toBeNull();
    // assert: 地区方案行渲染操作下拉触发器（编辑+删除两个操作收敛为下拉菜单）
    expect(screen.getByTestId('onboarding-flow-operate-2')).toBeInTheDocument();

    // assert: 默认方案开关禁用，地区方案开关可用（isDefault=1 时 disabled）
    const switches = screen.getAllByRole('switch');
    expect(switches).toHaveLength(2);
    expect(switches[0]).toBeDisabled();
    expect(switches[1]).not.toBeDisabled();
  });

  it('切换地区方案状态提交 form 参数 id/status', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OnboardingFlowPage />);

    await waitFor(() => expect(screen.getByText('澳洲流程')).toBeInTheDocument());
    const switches = screen.getAllByRole('switch');
    await user.click(switches[1]);

    // assert: changeStatus 收到 form 参数 id=2&status=0（当前为启用 1，切到禁用 0）
    await waitFor(() => expect(changeStatusBodies.length).toBe(1));
    const params = new URLSearchParams(changeStatusBodies[0]);
    expect(params.get('id')).toBe('2');
    expect(params.get('status')).toBe('0');
  });

  it('删除地区方案需确认，确认后提交 ids', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OnboardingFlowPage />);

    await waitFor(() =>
      expect(screen.getByTestId('onboarding-flow-operate-2')).toBeInTheDocument(),
    );
    await user.click(screen.getByTestId('onboarding-flow-operate-2'));
    // assert: 下拉菜单展开后展示编辑/删除两项
    expect(await screen.findByRole('menuitem', { name: '编辑' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: '删除' })).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: '删除' }));
    // assert: 弹出确认框并展示删除提示文案
    await waitFor(() =>
      expect(
        screen.getByText('确认删除该Onboarding流程吗？删除后相关步骤和声明配置将一并清除。'),
      ).toBeInTheDocument(),
    );
    await user.click(screen.getByRole('button', { name: '确认' }));

    // assert: remove 收到 form 参数 ids=2
    await waitFor(() => expect(removeBodies.length).toBe(1));
    expect(new URLSearchParams(removeBodies[0]).get('ids')).toBe('2');
  });

  it('权限门控：无 add 隐藏新增；仅有 edit 时操作列退化为单个编辑按钮', async () => {
    useUserStore.setState({ permissions: ['system:onboarding:edit'] });
    renderWithProviders(<OnboardingFlowPage />);

    // assert: 无 system:onboarding:add 权限时新增按钮不渲染（HasPerm 门控）
    await waitFor(() => expect(screen.getByText('澳洲流程')).toBeInTheDocument());
    expect(screen.queryByTestId('onboarding-flow-add-button')).toBeNull();
    // assert: 仅命中 edit 权限时只渲染编辑按钮，不渲染删除按钮/下拉触发器
    expect(screen.getByTestId('onboarding-flow-edit-2')).toBeInTheDocument();
    expect(screen.queryByTestId('onboarding-flow-delete-2')).toBeNull();
    expect(screen.queryByTestId('onboarding-flow-operate-2')).toBeNull();
  });
});
