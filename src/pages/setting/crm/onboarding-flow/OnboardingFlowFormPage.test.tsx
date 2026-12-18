import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Navigate, Route, Routes } from 'react-router-dom';
import { OnboardingFlowFormPage } from './OnboardingFlowFormPage';
import { server } from '@/test/msw/server';
import { useUserStore } from '@/store/userStore';

/**
 * Onboarding 流程配置 新增/编辑页（fe-n-02）组件用例：
 * oracle = MSW 捕获的 save/update JSON body + 详情回填后的表单/步骤状态。
 * 重点锁：① 新增态模块/入口条件点击一次只切换一次；
 * ② 必填校验拦截下一步；③ 编辑态详情回填并原样提交步骤/字段/声明。
 */

const saveBodies: string[] = [];
const updateBodies: string[] = [];
let detailRequested = false;

const detailFixture = {
  id: 2,
  flowName: '澳洲流程',
  flowCode: 'AU',
  country: '1,2',
  customerType: '["retail"]',
  productType: 'Forex,CFD',
  priority: 80,
  status: 1,
  isDefault: 0,
  entryConditions:
    '{"defaultRule":true,"ipCountry":true,"residenceCountry":false,"phonePrefix":false,"nationality":false,"certIssuedCountry":false,"taxResidence":false}',
  admissionPath: 'basic_register',
  customerCreateTiming: 'on_register',
  rejectAction: 'reject_delete',
  reapplyStrategy: 'after_cooling',
  coolingPeriod: 3,
  coolingPeriodUnit: 'day',
  modules: '["personal_info","agreement"]',
  statementEnabled: 1,
  steps: [
    { stepType: 'account_register', sortOrder: 1, columns: [] },
    {
      stepType: 'personal_info',
      sortOrder: 2,
      columns: [{ columnId: '11', columnName: '姓名' }],
    },
    { stepType: 'agreement', sortOrder: 3, columns: [{ columnId: '901', columnName: '协议' }] },
  ],
  statements: [{ sortOrder: 1, contentJson: JSON.stringify({ 'zh-CN': '请阅读声明' }) }],
};

function registerHandlers() {
  server.use(
    http.post('*/api/system/country/list', () =>
      HttpResponse.json({
        rows: [
          { id: 1, countryName: '澳大利亚' },
          { id: 2, countryName: '新西兰' },
        ],
        total: 2,
      }),
    ),
    http.post('*/api/system/onboarding/save', async ({ request }) => {
      saveBodies.push(await request.text());
      return HttpResponse.json({ code: 0, msg: 'ok' });
    }),
    http.post('*/api/system/onboarding/update', async ({ request }) => {
      updateBodies.push(await request.text());
      return HttpResponse.json({ code: 0, msg: 'ok' });
    }),
    http.get('*/api/system/onboarding/detail/2', () => {
      detailRequested = true;
      return HttpResponse.json({ code: 0, msg: 'ok', data: detailFixture });
    }),
  );
}

HTMLElement.prototype.setPointerCapture = () => {};
HTMLElement.prototype.releasePointerCapture = () => {};
Element.prototype.scrollIntoView = () => {};

beforeEach(() => {
  saveBodies.length = 0;
  updateBodies.length = 0;
  detailRequested = false;
  registerHandlers();
});

afterEach(() => {
  cleanup();
  useUserStore.setState({ permissions: null });
});

describe('OnboardingFlowFormPage（fe-n-02）', () => {
  it('新增态：模块卡片与入口条件点击一次只切换一次（无 label 双触发）', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OnboardingFlowFormPage />);

    // assert: 新增态默认勾选全部资料模块（个人信息已选，步骤列表含 personal_info）
    const moduleLabel = screen.getByText('个人信息').closest('label') as HTMLElement;
    expect(within(moduleLabel).getByRole('checkbox')).toBeChecked();
    expect(screen.getByTestId('onboarding-step-personal_info')).toBeInTheDocument();

    await user.click(screen.getByText('个人信息'));

    // assert: 点击一次后模块取消勾选且对应步骤被移除（若双触发则仍为选中）
    await waitFor(() => expect(within(moduleLabel).getByRole('checkbox')).not.toBeChecked());
    expect(screen.queryByTestId('onboarding-step-personal_info')).toBeNull();

    await user.click(screen.getByText('个人信息'));
    // assert: 再次点击恢复勾选并重新生成步骤
    await waitFor(() => expect(within(moduleLabel).getByRole('checkbox')).toBeChecked());
    expect(screen.getByTestId('onboarding-step-personal_info')).toBeInTheDocument();

    // assert: 直接点击 Checkbox 本体同样只切换一次（不会与 label 双触发抵消）
    await user.click(within(moduleLabel).getByRole('checkbox'));
    await waitFor(() => expect(within(moduleLabel).getByRole('checkbox')).not.toBeChecked());
    await user.click(within(moduleLabel).getByRole('checkbox'));
    await waitFor(() => expect(within(moduleLabel).getByRole('checkbox')).toBeChecked());

    const conditionLabel = screen.getByText('IP 国家/地区').closest('label') as HTMLElement;
    // assert: 入口条件默认仅默认规则勾选，IP 国家/地区未勾选
    expect(within(conditionLabel).getByRole('checkbox')).not.toBeChecked();
    await user.click(screen.getByText('IP 国家/地区'));
    // assert: 点击一次后 IP 国家/地区勾选
    await waitFor(() => expect(within(conditionLabel).getByRole('checkbox')).toBeChecked());
  });

  it('新增态：必填校验拦截下一步；补齐后提交 save 载荷', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OnboardingFlowFormPage />);

    await user.click(screen.getByTestId('onboarding-flow-next'));
    // assert: 未填流程名称/国家时停留在第 1 步且不发保存请求
    await waitFor(() => expect(screen.getByText('流程名称不能为空')).toBeInTheDocument());
    expect(screen.getByText('第 1 / 2 页')).toBeInTheDocument();
    expect(saveBodies.length).toBe(0);

    await user.type(screen.getByTestId('onboarding-flow-name-input'), '澳洲开户流程');
    // 选择适用国家/地区（占位文案可能同时出现在 trigger 与列表，取首个 trigger）
    const countryTrigger = screen
      .getAllByText('请选择适用国家/地区')
      .map(node => node.closest('button'))
      .find(Boolean) as HTMLElement;
    await user.click(countryTrigger);
    await user.click(await screen.findByText('澳大利亚'));
    // 多选弹层选择后保持打开（modal 会给 body 加 pointer-events:none），先关闭再继续
    await user.keyboard('{Escape}');
    await user.click(screen.getByTestId('onboarding-flow-next'));

    // assert: 校验通过进入第 2 步（按钮文案切换为保存）
    await waitFor(() => expect(screen.getByText('第 2 / 2 页')).toBeInTheDocument());
    await user.click(screen.getByTestId('onboarding-flow-next'));

    // assert: save 载荷字段与旧页 buildPayload 一致（country 逗号串、modules JSON 串、步骤全量）
    await waitFor(() => expect(saveBodies.length).toBe(1));
    const payload = JSON.parse(saveBodies[0]);
    expect(payload.id).toBeUndefined();
    expect(payload.flowName).toBe('澳洲开户流程');
    expect(payload.country).toBe('1');
    expect(payload.customerType).toBe('[]');
    expect(payload.productType).toBe('');
    expect(payload.priority).toBe(50);
    expect(payload.status).toBe(1);
    expect(payload.admissionPath).toBe('direct');
    expect(payload.customerCreateTiming).toBe('after_admission');
    expect(payload.rejectAction).toBe('reject_keep');
    expect(payload.reapplyStrategy).toBe('after_cooling');
    expect(payload.coolingPeriod).toBe(6);
    expect(payload.coolingPeriodUnit).toBe('month');
    expect(payload.modules).toBe(
      '["personal_info","finance","trade_assess","identity","material","kyc_aml","knowledge_test","agreement","account_config"]',
    );
    expect(payload.steps.map((step: { stepType: string }) => step.stepType)).toEqual([
      'account_register',
      'personal_info',
      'finance',
      'trade_assess',
      'identity',
      'kyc_aml',
      'material',
      'knowledge_test',
      'account_config',
      'agreement',
    ]);
    expect(payload.statements).toEqual([]);
  });

  it('编辑态：详情回填表单/模块/步骤/声明，保存走 update 并携带 id 与已选字段', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/" element={<Navigate to="/settings/crm/onboarding-flow/edit/2" replace />} />
        <Route path="/settings/crm/onboarding-flow/edit/:id" element={<OnboardingFlowFormPage />} />
      </Routes>,
    );

    // assert: 进入编辑页请求详情接口并回填流程名称
    await waitFor(() => expect(detailRequested).toBe(true));
    await waitFor(() =>
      expect(screen.getByTestId('onboarding-flow-name-input')).toHaveValue('澳洲流程'),
    );
    // assert: 模块按详情 modules 回填（personal_info/agreement 勾选，finance 未勾选）
    const personalLabel = screen.getByText('个人信息').closest('label') as HTMLElement;
    const financeLabel = screen.getByText('财务信息').closest('label') as HTMLElement;
    expect(within(personalLabel).getByRole('checkbox')).toBeChecked();
    expect(within(financeLabel).getByRole('checkbox')).not.toBeChecked();
    // assert: 步骤按详情 sortOrder 回填（含 account_register/personal_info/agreement，不含 finance）
    expect(screen.getByTestId('onboarding-step-account_register')).toBeInTheDocument();
    expect(screen.getByTestId('onboarding-step-personal_info')).toBeInTheDocument();
    expect(screen.getByTestId('onboarding-step-agreement')).toBeInTheDocument();
    expect(screen.queryByTestId('onboarding-step-finance')).toBeNull();
    // assert: 声明内容回填到对应语言文本域
    expect(screen.getByDisplayValue('请阅读声明')).toBeInTheDocument();
    // assert: 下拉框展示选项文案而非原始枚举值（showRowValue=false）
    expect(screen.queryByText('on_register')).toBeNull();
    expect(
      screen
        .getAllByRole('combobox')
        .some(element => element.textContent?.includes('注册时立即创建客户')),
    ).toBe(true);

    await user.click(screen.getByTestId('onboarding-flow-next'));
    await waitFor(() => expect(screen.getByText('第 2 / 2 页')).toBeInTheDocument());
    await user.click(screen.getByTestId('onboarding-flow-next'));

    // assert: update 载荷携带 id、详情字段、步骤字段与声明
    await waitFor(() => expect(updateBodies.length).toBe(1));
    const payload = JSON.parse(updateBodies[0]);
    expect(payload.id).toBe(2);
    expect(payload.flowName).toBe('澳洲流程');
    expect(payload.country).toBe('1,2');
    expect(payload.customerType).toBe('["retail"]');
    expect(payload.productType).toBe('Forex,CFD');
    expect(payload.priority).toBe(80);
    expect(payload.entryConditions).toContain('"ipCountry":true');
    expect(payload.admissionPath).toBe('basic_register');
    expect(payload.customerCreateTiming).toBe('on_register');
    expect(payload.rejectAction).toBe('reject_delete');
    expect(payload.reapplyStrategy).toBe('after_cooling');
    expect(payload.coolingPeriod).toBe(3);
    expect(payload.coolingPeriodUnit).toBe('day');
    expect(payload.modules).toBe('["personal_info","agreement"]');
    expect(payload.steps).toEqual([
      { stepType: 'account_register', sortOrder: 1, status: 1, columns: [] },
      {
        stepType: 'personal_info',
        sortOrder: 2,
        status: 1,
        columns: [{ columnId: '11', sortOrder: 0 }],
      },
      {
        stepType: 'agreement',
        sortOrder: 3,
        status: 1,
        columns: [{ columnId: '901', sortOrder: 0 }],
      },
    ]);
    expect(payload.statements).toEqual([
      { sortOrder: 1, contentJson: JSON.stringify({ 'zh-CN': '请阅读声明' }) },
    ]);
  });
});
