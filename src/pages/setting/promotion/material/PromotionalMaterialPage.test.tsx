import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PromotionalMaterialPage } from './PromotionalMaterialPage';
import { server } from '@/test/msw/server';
import { useUserStore } from '@/store/userStore';

/**
 * 推广素材页（fe-a-11）组件用例。
 * oracle = MSW 捕获的 `/system/marketing/material/*` 请求体（筛选条件 / 上下架参数）
 * 与按钮渲染集（HasPerm 门控）。
 */

const listBodies: string[] = [];
const toggleBodies: string[] = [];

const ROW = {
  id: 101,
  name: '活动主视觉',
  englishName: 'campaign',
  sort: 5,
  category: 1,
  status: 1,
  downloadCount: 12,
  describe: '活动推广方图',
  tag: '活动,推广',
  tagList: ['活动', '推广'],
  imgList: ['https://cdn.example.com/a.png'],
  sizeList: ['1080x1080'],
  createTime: '2026-11-01 10:00:00',
  updateTime: '2026-11-02 10:00:00',
};

function registerHandlers() {
  server.use(
    http.post('*/api/system/marketing/material/list', async ({ request }) => {
      listBodies.push(await request.text());
      return HttpResponse.json({
        code: 0,
        msg: 'ok',
        total: '1',
        rows: [ROW],
      });
    }),
    http.post('*/api/system/marketing/material/toggleStatus', async ({ request }) => {
      toggleBodies.push(await request.text());
      return HttpResponse.json({ code: 0, msg: 'ok' });
    }),
  );
}

/* vaul/jsdom 桩（RrhDialog / RrhDeleteAlert 依赖） */
HTMLElement.prototype.setPointerCapture = () => {};
HTMLElement.prototype.releasePointerCapture = () => {};
const __origGCS = window.getComputedStyle.bind(window);
window.getComputedStyle = (el, ...args) => {
  const style = __origGCS(el, ...args);
  if (style) {
    for (const v of ['transform', 'webkitTransform', 'mozTransform'] as const) {
      const cur = (style as unknown as Record<string, unknown>)[v];
      if (typeof cur === 'undefined') {
        Object.defineProperty(style, v, { value: '', configurable: true });
      }
    }
  }
  return style;
};

beforeEach(() => {
  listBodies.length = 0;
  toggleBodies.length = 0;
  /* Radix Select 打开时对候选 option 调用 scrollIntoView，jsdom 未实现 */
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
  registerHandlers();
});

afterEach(() => {
  cleanup();
  useUserStore.setState({ permissions: null });
});

describe('PromotionalMaterialPage（fe-a-11）', () => {
  it('mount 发列表请求（分页参数），抽屉筛选后带 name/category/status/type 重查', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PromotionalMaterialPage />);

    // assert: mount 即发首屏列表请求（pageNum=1,pageSize=10）
    await waitFor(() => expect(listBodies.length).toBe(1));
    const first = new URLSearchParams(listBodies[0]);
    expect(first.get('pageNum')).toBe('1');
    expect(first.get('pageSize')).toBe('10');

    await user.click(screen.getByTestId('promotional-material-filter-button'));
    await user.type(await screen.findByTestId('promotional-material-name-input'), '海报');

    await user.click(
      within(screen.getByTestId('promotional-material-category-select')).getByRole('combobox'),
    );
    await user.click(await screen.findByRole('option', { name: '活动推广' }));

    await user.click(
      within(screen.getByTestId('promotional-material-status-select')).getByRole('combobox'),
    );
    await user.click(await screen.findByRole('option', { name: '已下架' }));

    await user.click(
      within(screen.getByTestId('promotional-material-type-select')).getByRole('combobox'),
    );
    await user.click(await screen.findByRole('option', { name: /横版横幅/ }));

    await user.click(screen.getByTestId('promotional-material-search-button'));

    // assert: 搜索把四项筛选条件按 CrmMaterialDTO 表单字段提交
    await waitFor(() => expect(listBodies.length).toBe(2));
    const second = new URLSearchParams(listBodies[1]);
    expect(second.get('name')).toBe('海报');
    expect(second.get('category')).toBe('1');
    expect(second.get('status')).toBe('2');
    expect(second.get('type')).toBe('3');
  });

  it('操作栏下拉菜单：点开下拉后选择「下架」调用 toggleStatus（status=1 → 2）', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PromotionalMaterialPage />);

    // assert: 列表首请求落地后渲染操作栏下拉触发器（多个操作收敛为下拉）
    const trigger = await screen.findByTestId('promotional-material-action-trigger');
    await waitFor(() => expect(listBodies.length).toBe(1));
    // assert: 下拉未展开时操作项不渲染在 DOM 中
    expect(screen.queryByTestId('promotional-material-toggle-button')).toBeNull();

    await user.click(trigger);
    await user.click(await screen.findByRole('menuitem', { name: '下架' }));

    // assert: toggleStatus 表单参数为 id + 目标状态 2（旧页下架口径）
    await waitFor(() => expect(toggleBodies.length).toBe(1));
    const body = new URLSearchParams(toggleBodies[0]);
    expect(body.get('id')).toBe('101');
    expect(body.get('status')).toBe('2');
  });

  it('卡片视图分页：数字页码与跳页输入按目标页重查', async () => {
    server.use(
      http.post('*/api/system/marketing/material/list', async ({ request }) => {
        listBodies.push(await request.text());
        return HttpResponse.json({ code: 0, msg: 'ok', total: '30', rows: [ROW] });
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<PromotionalMaterialPage />);

    // assert: 等首屏列表请求落地后切到卡片视图
    await waitFor(() => expect(listBodies.length).toBe(1));
    await user.click(screen.getByTestId('promotional-material-view-card'));
    // assert: 共 30 条 / 每页 10 条 → 渲染 3 个数字页码（对齐旧页卡片分页栏）
    expect(await screen.findByTestId('promotional-material-card-page-3')).toBeInTheDocument();
    expect(screen.getByTestId('promotional-material-card-page-1')).toBeInTheDocument();

    // assert: 跳页输入 3 回车后请求 pageNum=3
    await user.type(screen.getByTestId('promotional-material-card-jump-input'), '3{Enter}');
    await waitFor(() => expect(listBodies.length).toBe(2));
    expect(new URLSearchParams(listBodies[1]).get('pageNum')).toBe('3');
  });

  it('权限门控：permissions 命中才渲染对应按钮，未命中隐藏', async () => {
    useUserStore.setState({ permissions: ['system:promotionalMaterial:add'] });
    renderWithProviders(<PromotionalMaterialPage />);

    // assert: 等列表首请求落地后再判按钮渲染集
    await waitFor(() => expect(listBodies.length).toBe(1));
    // assert: 命中 add 权限 → 上传按钮渲染
    expect(screen.getByTestId('promotional-material-add-button')).toBeInTheDocument();
    // assert: 未命中 edit/remove/down → 编辑/删除/下架按钮隐藏
    expect(screen.queryByTestId('promotional-material-edit-button')).toBeNull();
    expect(screen.queryByTestId('promotional-material-delete-button')).toBeNull();
    expect(screen.queryByTestId('promotional-material-toggle-button')).toBeNull();
  });

  it('permissions 为 null 时门控放行，上传/编辑/下架/删除按钮全部可见', async () => {
    useUserStore.setState({ permissions: null });
    renderWithProviders(<PromotionalMaterialPage />);

    // assert: 等列表首请求落地后再判 null 放行
    await waitFor(() => expect(listBodies.length).toBe(1));
    // assert: REQ-4 未落地时门控关闭，工具栏按钮全部可见
    expect(screen.getByTestId('promotional-material-add-button')).toBeInTheDocument();
    expect(screen.getByTestId('promotional-material-batch-shelve-button')).toBeInTheDocument();
    expect(screen.getByTestId('promotional-material-batch-delist-button')).toBeInTheDocument();
    // assert: 行操作渲染下拉菜单，展开后含编辑/下架/删除三项
    const trigger = screen.getByTestId('promotional-material-action-trigger');
    const user = userEvent.setup();
    await user.click(trigger);
    expect(await screen.findByRole('menuitem', { name: '编辑' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: '下架' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: '删除' })).toBeInTheDocument();
  });
});
