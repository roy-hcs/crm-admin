import { cleanup, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils/render';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CommissionPreferenceDialog } from './CommissionPreferenceDialog';
import { server } from '@/test/msw/server';

/**
 * CAP-32160/drift-10：佣金方案偏好弹窗第三值「灵活独立定佣」(paramFillType=3)。
 * oracle = MSW 捕获的 POST /system/crmRebateCustomerCommission/setCommissionType 请求体
 * 与弹窗内区块的条件渲染。
 * 规格基线：旧后台 commissionSetting.html（CAP-31887）——mode3 下隐藏「参数未填返佣方案」，
 * 提交时 notFillType 前后端双重兜底强制视为 '2'；级差专属字段（agent-edit 组）不随 mode3 提交。
 */

const captured: string[] = [];

function registerHandlers(detail: Record<string, unknown>) {
  server.use(
    http.get('*/api/system/crmRebateCustomerCommission/getCommissionSetting', () =>
      HttpResponse.json({ code: 0, data: detail }),
    ),
    http.post('*/api/system/crmRebateCustomerCommission/setCommissionType', async ({ request }) => {
      captured.push(await request.text());
      return HttpResponse.json({ code: 0 });
    }),
  );
}

const MODE3_DETAIL = {
  commissionType: '2',
  paramFillType: '3',
  notFillType: '1',
  agentEdit: '1',
  editLevel: '',
  viewSubordinate: '1',
  viewGenerations: '',
  allLevel: [],
};

beforeEach(() => {
  captured.length = 0;
});

afterEach(() => {
  cleanup();
});

describe('CommissionPreferenceDialog 灵活独立定佣(paramFillType=3)', () => {
  it('选中灵活独立定佣后隐藏「参数未填返佣方案」区块并显示第三值提示', async () => {
    // assert: 弹窗渲染 3 个参数填写方式选项，paramFillType=3 时「参数未填返佣方案」组不渲染
    registerHandlers(MODE3_DETAIL);
    renderWithProviders(<CommissionPreferenceDialog />);

    await userEvent.click(screen.getByRole('button', { name: '佣金方案偏好设置' }));
    await waitFor(() => {
      expect(screen.getByText('灵活独立定佣')).toBeInTheDocument();
    });
    // 默认回显 paramFillType=3（服务端当前值），对应 tip3 可见
    expect(
      screen.getByText(
        '为每位代理单独配置本人及各级上级的实得返佣参数。合计不得超过本链路上限，填 0 或留空表示该代理在这条链路不返佣',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('参数未填返佣方案')).not.toBeInTheDocument();
  });

  it('mode3 下提交偏好：载荷 paramFillType=3 且 notFillType 强制为 2，级差专属字段清空', async () => {
    // assert: setCommissionType 请求体为 {paramFillType:'3', notFillType:'2', agentEdit:'', editLevel:'', viewSubordinate:'', viewGenerations:'', commissionType:'2'}
    registerHandlers(MODE3_DETAIL);
    renderWithProviders(<CommissionPreferenceDialog />);

    await userEvent.click(screen.getByRole('button', { name: '佣金方案偏好设置' }));
    await waitFor(() => {
      expect(screen.getByText('灵活独立定佣')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', { name: '确认' }));

    await waitFor(() => {
      expect(captured.length).toBe(1);
    });
    const body = JSON.parse(captured[0]);
    expect(body.commissionType).toBe('2');
    expect(body.paramFillType).toBe('3');
    expect(body.notFillType).toBe('2');
    expect(body.agentEdit).toBe('');
    expect(body.editLevel).toBe('');
    expect(body.viewSubordinate).toBe('');
    expect(body.viewGenerations).toBe('');
  });
});
