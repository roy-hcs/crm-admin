import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PermPackageDialog } from './components/PermPackageDialog';
import { server } from '@/test/msw/server';

/**
 * P3b 组件集成用例（B1–B4，docs/P3b-TASK-CARD.md §1 覆盖表）。
 *
 * 被测：PermPackageDialog.tsx（mode="add"，B1–B4 边界均为新增弹窗路径）。
 * oracle = 当前实现的可观测输出（清单 §3 拍板 B）：DOM 提示文案、input 截断值、
 * MSW 捕获的请求计数与参数——期望值逐条从实现行号推导，见各 // assert: 注释。
 *
 * MSW：handler 用 server.use 就地注册（任务卡 §0，不新增第三个文件）；
 * onUnhandledRequest:'error' 无条件启用（setup.ts:73）——add/edit/checkNameUnique/
 * checkCodeUnique/getServerAccountTypes 全部显式声明，意外请求即用例失败（R-5）。
 * 「不发出 add/edit 请求」以捕获计数断言，而不是靠未声明请求炸出来（负向行为也要可观测）。
 *
 * 渲染期间 Dialog 无自动请求：useServerAccountTypes 初始 enabled=false 且
 * serverIds 为空（spreadPermPackage.ts:182 enabled && serverIds.length>0），
 * 其余均为手动 mutation / blur 触发——首个断言可安全落在 render 之后。
 *
 * GOLDEN-REF（2026-12-09 / 整理 #4）：本文件是 AGENTS.md §6 的 few-shot 标准件（复杂 dom / integration 标杆）。
 * 纪律全文见 AGENTS.md §6 与 docs/REACT-TEST-INFRA-CHECKLIST.md，引用不复制。
 * 对账判据：scripts/verify-golden.json（V10 追溯 / MUT-G3 变异）。
 * kb_ref / caseId 尚未回填（C1=A 已定通道；正式补引用须按 AGENTS.md §7 走 dry-run + 正式编号），不得自行编 ID 或补引用。
 */

/* ── 捕获点：每条用例 beforeEach 清零 ── */
const captured = {
  add: [] as string[],
  edit: [] as string[],
  checkName: [] as string[],
  checkCode: [] as string[],
  serverTypes: [] as URL[],
  count: [] as string[],
};

function registerHandlers() {
  server.use(
    http.post('*/api/system/spreadPermPackage/add', async ({ request }) => {
      captured.add.push(await request.text());
      return HttpResponse.json({ code: 0, msg: 'ok', data: null });
    }),
    http.post('*/api/system/spreadPermPackage/edit', async ({ request }) => {
      captured.edit.push(await request.text());
      return HttpResponse.json({ code: 0, msg: 'ok', data: null });
    }),
    http.post('*/api/system/spreadPermPackage/checkNameUnique', async ({ request }) => {
      captured.checkName.push(await request.text());
      // 旧页 remote 约定：返回纯文本 "0"=唯一（spreadPermPackage.ts:133-142）
      return HttpResponse.json({ code: 0, msg: 'ok', data: '0' });
    }),
    http.post('*/api/system/spreadPermPackage/checkCodeUnique', async ({ request }) => {
      captured.checkCode.push(await request.text());
      return HttpResponse.json({ code: 0, msg: 'ok', data: '0' });
    }),
    http.get('*/api/system/spreadPermPackage/getServerAccountTypes', async ({ request }) => {
      captured.serverTypes.push(new URL(request.url));
      // AjaxResult 包装：组件读 accountTypesRes?.data（PermPackageDialog.tsx:132）
      return HttpResponse.json({ code: 0, msg: 'ok', data: { '7': ['MT5', 'MT4'] } });
    }),
    http.post('*/api/system/spreadPermPackage/countApplicableUsers', async ({ request }) => {
      captured.count.push(await request.text());
      // 后端按名单模式换算（白名单=命中数 / 黑名单=总数-命中数），这里只回一个可辨识的数字
      return HttpResponse.json({ code: 0, msg: 'ok', data: 42 });
    }),
  );
}

/** mode="add" 渲染弹窗；返回 setOpen 桩（本批断言不依赖它，仅供渲染挂载） */
function renderAddDialog() {
  // 防御性清理：前序用例被超时强杀时 afterEach 可能不完整，残留 Dialog 会串扰
  cleanup();
  const setOpen = vi.fn();
  renderWithProviders(<PermPackageDialog open setOpen={setOpen} mode="add" />);
  return setOpen;
}

/* RTL 16 在 vitest 非 globals 环境不自动 cleanup：卸载残留 Dialog，防 testid 重复命中 */
afterEach(cleanup);

/* ── jsdom 环境缺口桩（仅本文件作用域，不动 setup.ts）────────────────────────
 * RrhDialog 底层是 vaul drawer（可拖拽 bottom-sheet）：任何 pointerdown（含
 * userEvent.type 聚焦时的隐式点击）都会进 vaul 事件链，而 jsdom
 * ① 缺 Pointer Capture API（vaul onPointerDown 必调 setPointerCapture）；
 * ② getComputedStyle().transform 为 undefined（vaul getTranslate 对其 .match）。
 * 两者均为环境缺口、与被测行为无关——桩为 no-op/空串，让事件链走完，
 * 避免用 unhandled error 掩盖真实断言结果。 */
HTMLElement.prototype.setPointerCapture = () => {};
HTMLElement.prototype.releasePointerCapture = () => {};
const __origGetComputedStyle = window.getComputedStyle.bind(window);
window.getComputedStyle = (el, ...args) => {
  const style = __origGetComputedStyle(el, ...args);
  if (style) {
    // vaul:402 三个兜底属性都补空串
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
  captured.add.length = 0;
  captured.edit.length = 0;
  captured.checkName.length = 0;
  captured.checkCode.length = 0;
  captured.serverTypes.length = 0;
  captured.count.length = 0;
  registerHandlers();
});

describe('PermPackageDialog B1：name 空 → 提交被拦（dom project）', () => {
  it('name 留空点提交：必填提示可见、不发出 add/edit 请求', async () => {
    renderAddDialog();

    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 守护 name 必填校验与提示渲染（PermPackageDialog.tsx:172 validate
    // `!form.name.trim()` → nameRequired；:276 errors.name 渲染）——zh 文案见 src/locales/zh.json
    expect(screen.getByText('请输入权限包名称')).toBeInTheDocument();

    // assert: 守护校验不通过拦截提交（PermPackageDialog.tsx:190
    // `Object.keys(nextErrors).length > 0` → return；:192-193 才会调 add/edit）
    expect(captured.add).toHaveLength(0);
    expect(captured.edit).toHaveLength(0);
  });
});

describe('PermPackageDialog B2：name maxLength=32 截断（dom project）', () => {
  it('输入 33 个字符：输入框保留前 32 个', async () => {
    renderAddDialog();

    const user = userEvent.setup();
    const field = screen.getByTestId('spread-perm-name-field');
    await user.type(field, 'a'.repeat(33));

    // assert: 守护 name 输入上限 32（PermPackageDialog.tsx:270 maxLength={32}，
    // 浏览器级截断 user 输入；>32 的第二道防线 = validate :173，B3 组同法守护）
    expect((field as HTMLInputElement).value).toBe('a'.repeat(32));
    expect((field as HTMLInputElement).value.length).toBe(32);
  });

  // 第二道防线：UI maxLength 只拦键盘输入，程序化设值（非键盘路径）必须由 validate 兜住。
  // fireEvent.change 不遵循 maxLength（直接设值），正好构造 >32 的 form.name。
  it('程序化设值 33 字符后提交：nameMax 提示可见（validate 第二道防线）', async () => {
    renderAddDialog();

    const field = screen.getByTestId('spread-perm-name-field');
    fireEvent.change(field, { target: { value: 'b'.repeat(33) } });

    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 守护 name >32 校验（PermPackageDialog.tsx:173 form.name.length > 32
    // → permPackagePage.nameMax；:276 errors.name 渲染）——zh.json:3386
    expect(screen.getByText('权限包名称最多 32 个字符')).toBeInTheDocument();

    // assert: 同一拦截路径守护「不发 add」（同 B1 的 :190/:192 链路，防变异后误提交）
    expect(captured.add).toHaveLength(0);
  });
});

describe('PermPackageDialog B3：remark maxLength=200 + 计数回显 + validate 上限（dom project）', () => {
  // coverage（v8 插桩）下 201 键 userEvent 输入显著变慢，默认 5s 不够 → 20s
  it('输入 201 个字符：截断为 200，计数回显 200/200', async () => {
    renderAddDialog();

    const user = userEvent.setup();
    const field = screen.getByTestId('spread-perm-remark-field');
    await user.type(field, 'x'.repeat(201));

    // assert: 守护 remark 输入上限 200（PermPackageDialog.tsx:294 maxLength={200}）
    expect((field as HTMLTextAreaElement).value.length).toBe(200);

    // assert: 守护字符计数回显（PermPackageDialog.tsx:299 `{form.remark.length}/200`）
    expect(screen.getByText('200/200')).toBeInTheDocument();
  }, 20000);

  it('程序化设值 201 字符后提交：remarkMax 提示可见（validate 第二道防线）', async () => {
    renderAddDialog();

    const field = screen.getByTestId('spread-perm-remark-field');
    // 绕过 UI maxLength 的程序化设值（模拟非键盘路径），validate 必须兜住
    fireEvent.change(field, { target: { value: 'y'.repeat(201) } });

    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 守护 remark >200 校验（PermPackageDialog.tsx:177
    // `form.remark.length > 200` → remarkMax；:300 errors.remark 渲染）
    expect(screen.getByText('描述最多 200 个字符')).toBeInTheDocument();

    // assert: 同一拦截路径守护「不发 add」（同 B1 的 :190/:192 链路，防变异后误提交）
    expect(captured.add).toHaveLength(0);
  });
});

describe('PermPackageDialog B4：serverIds → 查询账号类型联动（dom project）', () => {
  it('未点「查询账号类型」不发请求；点击后捕获 getServerAccountTypes 且按返回渲染', async () => {
    renderAddDialog();

    // assert: 守护联动查询默认不请求（PermPackageDialog.tsx:100-101
    // useServerAccountTypes { enabled: showAccountTypes }，初始 false；spreadPermPackage.ts:182）
    expect(captured.serverTypes).toHaveLength(0);

    const user = userEvent.setup();
    await user.type(screen.getByTestId('spread-perm-server-trigger'), '7');

    // assert: 输入 serverIds 本身仍不触发请求（enabled 仍 false，:101）
    expect(captured.serverTypes).toHaveLength(0);

    fireEvent.click(screen.getByTestId('spread-perm-account-type-option'));

    // assert: 守护点击触发查询（PermPackageDialog.tsx:332 setShowAccountTypes(true)）+
    // queryFn 请求参数（spreadPermPackage.ts:180 `?serverIds=${encodeURIComponent(serverIds)}`）
    await waitFor(() => expect(captured.serverTypes).toHaveLength(1));
    expect(captured.serverTypes[0].searchParams.get('serverIds')).toBe('7');

    // assert: 守护按返回渲染账号类型项（PermPackageDialog.tsx:131-138 Object.entries
    // → labels；:342-351 flatMap 渲染 `${entry.serverId}: ${label}`，testid :346）
    const items = await screen.findAllByTestId('spread-perm-account-type-item');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('7: MT5');
    expect(items[1]).toHaveTextContent('7: MT4');
  });
});

/**
 * C1–C3：CAP-31975 适用用户白/黑名单（名单模式）在弹窗侧的落点。
 * 旧页证据：`spreadPermPackage/{add,edit}.html` 的 `applicableUserSettings.applicableMode`
 * 单选（1-白/2-黑）+ `switchApplicableMode()` 切换提示 + `refreshApplicableUserCount()`
 * 在未勾选任何类型时直接显示 0 且不发请求。
 */
describe('PermPackageDialog C1：名单模式单选与提示（dom project）', () => {
  it('默认白名单选中并显示白名单说明；切到黑名单后说明文案随之切换', async () => {
    renderAddDialog();

    // assert: 默认值来自 EMPTY_PERM_PACKAGE_FORM.applicableUserSettings.applicableMode = 1
    expect(screen.getByTestId('spread-perm-mode-white')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('spread-perm-mode-black')).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByTestId('spread-perm-mode-tip')).toHaveTextContent(
      '满足任一条件的用户可适用，其余用户不可适用。',
    );
    // assert: 新增态没有「模式未知」护栏（该提示只对编辑回填缺口生效）
    expect(screen.queryByTestId('spread-perm-mode-unknown-tip')).toBeNull();

    fireEvent.click(screen.getByTestId('spread-perm-mode-black'));

    // assert: onValueChange → toApplicableMode('2') → setSetting('applicableMode', 2)
    // 并切到 applicableModeBlackTip（旧页 switchApplicableMode 的同一分流）
    await waitFor(() =>
      expect(screen.getByTestId('spread-perm-mode-black')).toHaveAttribute('aria-checked', 'true'),
    );
    expect(screen.getByTestId('spread-perm-mode-tip')).toHaveTextContent(
      '满足任一条件的用户不可适用，其余用户可适用。',
    );
  });

  it('编辑态回填：列表行带 applicableMode=2 时黑名单选中（缺字段按白名单）', async () => {
    cleanup();
    renderWithProviders(
      <PermPackageDialog
        open
        setOpen={vi.fn()}
        mode="edit"
        item={{ id: '9', name: '黑名单包', code: 'BK', applicableMode: 2 }}
      />,
    );

    // assert: fromListItem 按存在即回填（item.applicableMode → ApplicableMode）
    expect(screen.getByTestId('spread-perm-mode-black')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('spread-perm-mode-tip')).toHaveTextContent(
      '满足任一条件的用户不可适用，其余用户可适用。',
    );
  });

  it('编辑态缺 applicableMode 字段：按白名单回填并提示「保存将按白名单生效」', async () => {
    cleanup();
    renderWithProviders(
      <PermPackageDialog
        open
        setOpen={vi.fn()}
        mode="edit"
        item={{ id: '10', name: '历史包', code: 'HIS' }}
      />,
    );

    // assert: toApplicableMode(undefined) → 1，与后端「NULL/无设置按白名单」口径一致
    expect(screen.getByTestId('spread-perm-mode-white')).toHaveAttribute('aria-checked', 'true');
    // assert: 缺口护栏——拿不到已存模式时必须显式提示，避免黑名单包被静默改白名单（权限放大）
    expect(screen.getByTestId('spread-perm-mode-unknown-tip')).toBeInTheDocument();
  });
});

describe('PermPackageDialog C2：统计适用人数按名单模式提交（dom project）', () => {
  it('未勾选任何适用类型：直接显示 0 且不发请求（旧页同口径）', async () => {
    renderAddDialog();

    fireEvent.click(screen.getByRole('button', { name: '统计适用用户数' }));

    // assert: onCountUsers 的 applicableTypes.length === 0 短路（不发 countApplicableUsers）
    expect(await screen.findByText('适用用户数：0')).toBeInTheDocument();
    expect(captured.count).toHaveLength(0);
  });

  it('勾选类型后：请求体带 applicableMode，切换黑名单后同一按钮带 2', async () => {
    renderAddDialog();

    fireEvent.click(screen.getByLabelText('不限'));
    fireEvent.click(screen.getByRole('button', { name: '统计适用用户数' }));

    // assert: 点「统计适用用户数」后先等到 count 请求发出，再校验请求体
    await waitFor(() => expect(captured.count).toHaveLength(1));
    // assert: 白名单请求体 applicableMode=1 + 勾选的类型 1（useCountApplicableUsers 平铺参数）
    const whiteBody = new URLSearchParams(captured.count[0]);
    expect(whiteBody.get('applicableMode')).toBe('1');
    expect(whiteBody.getAll('applicableTypes')).toEqual(['1']);
    expect(await screen.findByText('适用用户数：42')).toBeInTheDocument();

    // 切黑名单：旧页会清掉上次结果并重算，这里清空结果、保留手动统计
    fireEvent.click(screen.getByTestId('spread-perm-mode-black'));
    await waitFor(() =>
      expect(screen.getByTestId('spread-perm-mode-black')).toHaveAttribute('aria-checked', 'true'),
    );
    // assert: 切模式后旧结果被清空，避免白名单人数被当黑名单人数展示
    expect(screen.getByText('适用用户数：-')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '统计适用用户数' }));
    await waitFor(() => expect(captured.count).toHaveLength(2));
    // assert: 黑名单请求体 applicableMode=2（换算在后端，前端只传 mode）
    expect(new URLSearchParams(captured.count[1]).get('applicableMode')).toBe('2');
  });

  it('提交表单时 applicableUserSettings[applicableMode] 随选择提交（不是固定 1）', async () => {
    renderAddDialog();

    fireEvent.change(screen.getByTestId('spread-perm-name-field'), {
      target: { value: '黑名单测试包' },
    });
    fireEvent.click(screen.getByTestId('spread-perm-mode-black'));
    // assert: 切到黑名单模式后单选态生效（提交前的前置守卫）
    await waitFor(() =>
      expect(screen.getByTestId('spread-perm-mode-black')).toHaveAttribute('aria-checked', 'true'),
    );
    // 满足提交前的适用类型校验（勾「不限」无需填值）
    fireEvent.click(screen.getByTestId('spread-perm-type-1'));
    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 提交后先等到 add 请求发出，再校验 applicableMode 随选择带出
    await waitFor(() => expect(captured.add).toHaveLength(1));
    // assert: toPermPackageFormParams 把 settings.applicableMode 原样带出（嵌套键方括号形态）
    const body = new URLSearchParams(captured.add[0]);
    expect(body.get('applicableUserSettings[applicableMode]')).toBe('2');
  });
});

/**
 * C3：「不限」与其它适用类型互斥（旧页 `toggleApplicablePanel` 规则）。
 * 缺了这段时 UI 会显示「不限 + 角色」同时勾选，而后端 `buildTypeToRelateIds`
 * 以「不限」为准丢弃其它类型 —— 黑名单下「不限」= 排除所有人，UI 与生效范围相反。
 */
describe('PermPackageDialog C3：适用类型互斥（dom project）', () => {
  it('勾「不限」清掉其它类型；勾其它类型取消「不限」', async () => {
    renderAddDialog();
    const unlimited = screen.getByTestId('spread-perm-type-1') as HTMLInputElement;
    const role = screen.getByTestId('spread-perm-type-2') as HTMLInputElement;

    fireEvent.click(role);
    // assert: 勾角色类型 → 角色选中且「不限」自动取消（互斥）
    expect(role.checked).toBe(true);
    expect(unlimited.checked).toBe(false);

    // 勾「不限」→ 其它类型全部取消
    fireEvent.click(unlimited);
    // assert: 再勾「不限」→「不限」选中、其它类型全部取消
    expect(unlimited.checked).toBe(true);
    expect(role.checked).toBe(false);

    // 再勾其它类型 → 「不限」被取消
    fireEvent.click(role);
    // assert: 再勾其它类型 →「不限」被取消、其它类型选中
    expect(role.checked).toBe(true);
    expect(unlimited.checked).toBe(false);
  });

  it('互斥后的集合随表单提交（applicableTypes 只带一个值）', async () => {
    renderAddDialog();

    fireEvent.change(screen.getByTestId('spread-perm-name-field'), {
      target: { value: '互斥测试包' },
    });
    fireEvent.click(screen.getByTestId('spread-perm-type-2'));
    fireEvent.click(screen.getByTestId('spread-perm-type-1'));
    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 互斥后提交先等到 add 请求发出，再校验 applicableTypes 只带一个值
    await waitFor(() => expect(captured.add).toHaveLength(1));
    const body = new URLSearchParams(captured.add[0]);
    // assert: 后端 buildTypeToRelateIds 只会落「不限」一行，前端提交形状与之一致
    expect(body.getAll('applicableUserSettings[applicableTypes]')).toEqual(['1']);
  });
});

/**
 * C5：编辑态「保存会清空已存配置」的二次确认（P0 止损）。
 * 背景：`saveDetails` 对空 `applicableUserSettings` 无 null 守卫，且
 * `deleteByBusinessCodeAndBusinessIdNotIn` 空集合时退化为「删除该业务全部行」
 * → 保存后适用人数归零。后端补 detail/list 字段前，前端只能拦一次确认。
 */
describe('PermPackageDialog C5：编辑态清空配置的二次确认（dom project）', () => {
  const renderEditDialog = (item: {
    id: string;
    name: string;
    code: string;
    applicableMode?: number;
  }) => {
    cleanup();
    renderWithProviders(<PermPackageDialog open setOpen={vi.fn()} mode="edit" item={item} />);
  };

  it('未回显配置时：点确认不提交，先出确认条；点「仍要保存」才发 edit', async () => {
    renderEditDialog({ id: '7', name: '历史包', code: 'HIS' });
    // 满足提交前校验（勾「不限」无需填值），否则会先被适用类型必填拦下
    fireEvent.click(screen.getByTestId('spread-perm-type-1'));

    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 首次点击只弹确认条，不发出 edit（needsWipeConfirm && !wipeConfirmed 分支）
    expect(screen.getByTestId('spread-perm-wipe-confirm')).toBeInTheDocument();
    expect(captured.edit).toHaveLength(0);

    fireEvent.click(screen.getByTestId('spread-perm-wipe-continue'));

    // assert: 明确确认后才提交
    await waitFor(() => expect(captured.edit).toHaveLength(1));
    expect(new URLSearchParams(captured.edit[0]).get('id')).toBe('7');
  });

  it('点「取消」收起确认条，仍不提交', async () => {
    renderEditDialog({ id: '8', name: '历史包2', code: 'HIS2' });
    fireEvent.click(screen.getByTestId('spread-perm-type-1'));

    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));
    fireEvent.click(screen.getByTestId('spread-perm-wipe-cancel'));

    // assert: 点「取消」收起确认条，且不发 edit 请求
    expect(screen.queryByTestId('spread-perm-wipe-confirm')).toBeNull();
    expect(captured.edit).toHaveLength(0);
  });

  it('只补了 applicableMode（无完整 settings）时：仍需确认，不静默提交', async () => {
    renderEditDialog({ id: '9', name: '黑名单包', code: 'BK', applicableMode: 2 });
    fireEvent.click(screen.getByTestId('spread-perm-type-1'));

    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 只有 mode 回显 ⇒ 其余字段仍是空，提交会覆盖成空 → 必须确认
    expect(screen.getByTestId('spread-perm-wipe-confirm')).toBeInTheDocument();
    expect(captured.edit).toHaveLength(0);
  });

  it('后端带回完整 applicableUserSettings 时：不拦截，直接提交原值', async () => {
    renderEditDialog({
      id: '10',
      name: '黑名单包',
      code: 'BK10',
      applicableUserSettings: { applicableMode: 2, applicableTypes: [3], userIds: ['u1'] },
    } as never);

    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 整份配置可回显 ⇒ 提交即原值，不需要二次确认
    await waitFor(() => expect(captured.edit).toHaveLength(1));
    expect(screen.queryByTestId('spread-perm-wipe-confirm')).toBeNull();
  });
});

/** C6：统计结果不陈旧 —— 改了适用类型就清掉上一次数字 */
describe('PermPackageDialog C6：统计结果随类型变化失效（dom project）', () => {
  it('统计出 42 后再勾一个类型：数字清空为 -', async () => {
    renderAddDialog();

    fireEvent.click(screen.getByTestId('spread-perm-type-2'));
    fireEvent.click(screen.getByRole('button', { name: '统计适用用户数' }));
    await screen.findByText('适用用户数：42');

    fireEvent.click(screen.getByTestId('spread-perm-type-7'));
    // assert: 统计出 42 后再改勾选类型 → 数字清空为「-」
    expect(screen.getByText('适用用户数：-')).toBeInTheDocument();
  });
});

/**
 * C7：后端在 `/list` 行带出完整 `applicableUserSettings` 后的整份回填。
 * 这是 CAP-31975 补字段的**推荐形态**：一次解决「模式回显」+「保存清空配置」。
 * 前端不区分后端补的是 mode 还是完整 settings，两者都能吃。
 */
describe('PermPackageDialog C7：完整 settings 回填（dom project）', () => {
  it('回填模式/类型/角色/标签/国家/用户，且不再出护栏与二次确认', async () => {
    cleanup();
    renderWithProviders(
      <PermPackageDialog
        open
        setOpen={vi.fn()}
        mode="edit"
        item={{
          id: '11',
          name: '黑名单包',
          code: 'BK11',
          status: 1,
          applicableUserSettings: {
            applicableMode: 2,
            // 后端 List<Integer> → JSON 数字数组，前端必须能归一成 string[]
            applicableTypes: [3, 7],
            roles: ['r1'],
            tags: ['t1', 't2'],
            countryId: 'CN',
            userIds: ['u1'],
            userSubIds: [],
            agentSubIds: [],
          },
        }}
      />,
    );

    // assert: 模式回填（settings.applicableMode 优先于顶层 applicableMode）
    expect(screen.getByTestId('spread-perm-mode-black')).toHaveAttribute('aria-checked', 'true');
    // assert: 类型按数字数组回填成勾选态
    expect((screen.getByTestId('spread-perm-type-3') as HTMLInputElement).checked).toBe(true);
    expect((screen.getByTestId('spread-perm-type-7') as HTMLInputElement).checked).toBe(true);
    // assert: 已回显 ⇒ 不再显示「配置无法回显」护栏
    expect(screen.queryByTestId('spread-perm-mode-unknown-tip')).toBeNull();

    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 已回显 ⇒ 不弹二次确认，直接提交；且提交的是原值（不是空）
    await waitFor(() => expect(captured.edit).toHaveLength(1));
    expect(screen.queryByTestId('spread-perm-wipe-confirm')).toBeNull();
    const body = new URLSearchParams(captured.edit[0]);
    expect(body.get('applicableUserSettings[applicableMode]')).toBe('2');
    expect(body.get('applicableUserSettings[applicableTypes]')).toBe('3,7');
    expect(body.get('applicableUserSettings[roles]')).toBe('r1');
    expect(body.get('applicableUserSettings[tags]')).toBe('t1,t2');
    expect(body.get('applicableUserSettings[countryId]')).toBe('CN');
    expect(body.get('applicableUserSettings[userIds]')).toBe('u1');
  });
});

/**
 * C8：提交前的两条适用类型校验（PR review 指出，旧页 edit.html:1135-1162）。
 * ① 未勾任何类型 → 拦截；② 勾了非「不限」类型但没填值 → 拦截并指出类型名。
 * 否则可以保存「黑名单 + 空类型」= 对所有人都不适用的权限包。
 */
describe('PermPackageDialog C8：适用类型必填校验（dom project）', () => {
  it('黑名单 + 未勾任何类型：提示必选，不发 add', async () => {
    renderAddDialog();
    fireEvent.change(screen.getByTestId('spread-perm-name-field'), {
      target: { value: '空类型包' },
    });
    fireEvent.click(screen.getByTestId('spread-perm-mode-black'));
    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 黑名单且未勾任何类型 → 提示必选且不发 add 请求
    expect(screen.getByTestId('spread-perm-applicable-types-error')).toHaveTextContent(
      '请至少选择一个适用的用户类型',
    );
    expect(captured.add).toHaveLength(0);
  });

  it('勾了角色但未填值：提示具体类型，不发 add', async () => {
    renderAddDialog();
    fireEvent.change(screen.getByTestId('spread-perm-name-field'), {
      target: { value: '缺值包' },
    });
    fireEvent.click(screen.getByTestId('spread-perm-type-2'));
    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 勾角色但未填值 → 提示具体类型且不发 add 请求
    expect(screen.getByTestId('spread-perm-applicable-types-error')).toHaveTextContent(
      '请完善适用用户-角色 的选择',
    );
    expect(captured.add).toHaveLength(0);
  });

  it('勾了国家/地区但未填值：同样拦截', async () => {
    renderAddDialog();
    fireEvent.change(screen.getByTestId('spread-perm-name-field'), {
      target: { value: '缺国家包' },
    });
    fireEvent.click(screen.getByTestId('spread-perm-type-6'));
    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 勾国家/地区但未填值 → 同样拦截且不发 add 请求
    expect(screen.getByTestId('spread-perm-applicable-types-error')).toHaveTextContent(
      '请完善适用用户-国家/地区 的选择',
    );
    expect(captured.add).toHaveLength(0);
  });

  it('补上角色值后：校验通过并随表单提交', async () => {
    renderAddDialog();
    fireEvent.change(screen.getByTestId('spread-perm-name-field'), {
      target: { value: '完整包' },
    });
    fireEvent.click(screen.getByTestId('spread-perm-type-2'));
    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));
    // assert: 勾角色未填值时提交被拦截，不发 add 请求
    expect(captured.add).toHaveLength(0);

    fireEvent.change(screen.getByRole('textbox', { name: '角色' }), {
      target: { value: 'r1' },
    });
    fireEvent.click(screen.getByTestId('spread-perm-submit-button'));

    // assert: 补上角色值后提交成功，roles=r1 且错误提示消失
    await waitFor(() => expect(captured.add).toHaveLength(1));
    expect(new URLSearchParams(captured.add[0]).get('applicableUserSettings[roles]')).toBe('r1');
    expect(screen.queryByTestId('spread-perm-applicable-types-error')).toBeNull();
  });
});
