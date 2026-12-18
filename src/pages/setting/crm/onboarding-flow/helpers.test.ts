import { describe, expect, it } from 'vitest';
import {
  buildModulesFromSteps,
  buildOnboardingFlowPayload,
  buildStepsFromModules,
  DEFAULT_FORM_VALUES,
  flattenAccountConfig,
  mapDetailToFormValues,
  parseEntryConditions,
  parseJsonStringArray,
  parseStatementContent,
  rebuildAccountConfigFromRows,
  splitCsv,
} from './helpers';
import type { AccountConfigServer } from '@/api/hooks/setting/onboardingFlow/types';

/**
 * Onboarding 流程配置（fe-n-02）纯函数用例：
 * oracle = 表单/详情与后端字符串字段之间的转换结果 + 保存载荷结构。
 * 重点锁：① 载荷字段与旧页 buildPayload 口径一致（JSON 串 / 逗号串 / 排序号）；
 * ② 声明关闭时不提交 statements；③ 账户配置拍平与还原可逆。
 */

describe('onboardingFlow helpers（fe-n-02）', () => {
  it('buildStepsFromModules：account_register 始终存在，其余按 moduleStepOrder 过滤', () => {
    const steps = buildStepsFromModules(['agreement', 'personal_info']);
    // assert: 账号注册固定排第一，仅保留已勾选模块对应步骤并按固定顺序排列
    expect(steps).toEqual(['account_register', 'personal_info', 'agreement']);
  });

  it('buildModulesFromSteps：从步骤反推模块并忽略 account_register', () => {
    const modules = buildModulesFromSteps(['account_register', 'finance', 'agreement']);
    // assert: 反推结果只含已出现模块（finance / agreement），account_register 无对应模块
    expect(modules).toEqual(['finance', 'agreement']);
  });

  it('JSON / 逗号串解析容错', () => {
    // assert: 逗号串去空白并过滤空项
    expect(splitCsv(' 1, 2 ,,3 ')).toEqual(['1', '2', '3']);
    // assert: 非数组或非法 JSON 返回空数组
    expect(parseJsonStringArray('{"a":1}')).toEqual([]);
    expect(parseJsonStringArray('not-json')).toEqual([]);
    // assert: 合法 JSON 数组转字符串数组
    expect(parseJsonStringArray('["individual",2]')).toEqual(['individual', '2']);
    // assert: 声明内容只保留字符串值
    expect(parseStatementContent('{"zh-CN":"甲","en-US":1}')).toEqual({ 'zh-CN': '甲' });
    expect(parseStatementContent('bad')).toEqual({});
  });

  it('parseEntryConditions：缺失字段回落默认值', () => {
    const conditions = parseEntryConditions('{"ipCountry":true}');
    // assert: 仅 ipCountry 为 true，其余布尔项回落 false（defaultRule 也按实际值取 false）
    expect(conditions).toEqual({
      defaultRule: false,
      ipCountry: true,
      residenceCountry: false,
      phonePrefix: false,
      nationality: false,
      certIssuedCountry: false,
      taxResidence: false,
    });
  });

  it('buildOnboardingFlowPayload：步骤/字段/账户配置/声明按后端结构组装', () => {
    const accountConfig: AccountConfigServer[] = [
      {
        serverId: '10',
        serverName: 'MT5-A',
        serverType: 1,
        accountTypes: [
          { typeId: '101', typeName: 'Standard', leverages: ['100', '200'] },
          { typeId: '102', typeName: 'ECN', leverages: ['50'] },
        ],
      },
    ];
    const payload = buildOnboardingFlowPayload({
      values: {
        ...DEFAULT_FORM_VALUES,
        flowName: '  澳洲流程  ',
        country: ['1', '2'],
        customerType: ['individual'],
        productType: ['Forex'],
        priority: '80',
        coolingPeriod: '3',
      },
      entryConditions: {
        defaultRule: true,
        ipCountry: true,
        residenceCountry: false,
        phonePrefix: false,
        nationality: false,
        certIssuedCountry: false,
        taxResidence: false,
      },
      modules: ['personal_info', 'account_config', 'agreement'],
      steps: ['account_register', 'personal_info', 'account_config', 'agreement'],
      stepColumns: {
        personal_info: [
          { columnId: '11', columnName: '姓名' },
          { columnId: '12', columnName: '邮箱' },
        ],
        agreement: [{ columnId: '901', columnName: '协议' }],
      },
      accountConfig,
      statements: [{ id: 'statement-test-1', contentJson: { 'zh-CN': '声明一' } }],
    });

    // assert: 流程名去首尾空格；国家/产品用逗号串，客户类型与入口条件用 JSON 串
    expect(payload.flowName).toBe('澳洲流程');
    expect(payload.country).toBe('1,2');
    expect(payload.productType).toBe('Forex');
    expect(payload.customerType).toBe('["individual"]');
    expect(JSON.parse(payload.entryConditions)).toMatchObject({
      defaultRule: true,
      ipCountry: true,
    });
    // assert: 数字字段由字符串表单值转换
    expect(payload.priority).toBe(80);
    expect(payload.coolingPeriod).toBe(3);
    // assert: modules 与 steps 顺序保持一致，步骤 sortOrder 从 1 递增
    expect(payload.modules).toBe('["personal_info","account_config","agreement"]');
    expect(payload.steps.map(step => [step.stepType, step.sortOrder])).toEqual([
      ['account_register', 1],
      ['personal_info', 2],
      ['account_config', 3],
      ['agreement', 4],
    ]);
    // assert: 字段行只提交 columnId + 递增 sortOrder
    expect(payload.steps[1].columns).toEqual([
      { columnId: '11', sortOrder: 0 },
      { columnId: '12', sortOrder: 1 },
    ]);
    // assert: 仅 account_config 步骤携带拍平后的账户配置行
    expect(payload.steps[2].accountConfigs).toEqual([
      {
        serverId: '10',
        serverName: 'MT5-A',
        serverType: 1,
        accountTypeId: '101',
        accountTypeName: 'Standard',
        leverage: '100,200',
      },
      {
        serverId: '10',
        serverName: 'MT5-A',
        serverType: 1,
        accountTypeId: '102',
        accountTypeName: 'ECN',
        leverage: '50',
      },
    ]);
    // assert: 其余步骤不携带 accountConfigs
    expect(payload.steps[1].accountConfigs).toBeUndefined();
    // assert: 声明开启时按顺序提交 contentJson 字符串
    expect(payload.statements).toEqual([
      { sortOrder: 1, contentJson: JSON.stringify({ 'zh-CN': '声明一' }) },
    ]);
  });

  it('buildOnboardingFlowPayload：声明开关关闭时不提交 statements；带 id 时透传', () => {
    const payload = buildOnboardingFlowPayload({
      id: 7,
      values: { ...DEFAULT_FORM_VALUES, flowName: '流程', statementEnabled: '0' },
      entryConditions: parseEntryConditions(null),
      modules: [],
      steps: ['account_register'],
      stepColumns: {},
      accountConfig: [],
      statements: [{ id: 'statement-test-2', contentJson: { 'zh-CN': '不提交' } }],
    });

    // assert: 声明关闭时 statements 为空数组且 statementEnabled=0
    expect(payload.statements).toEqual([]);
    expect(payload.statementEnabled).toBe(0);
    // assert: 编辑态透传 id
    expect(payload.id).toBe(7);
  });

  it('账户配置拍平与还原：服务器 -> 类型 -> 杠杆可逆', () => {
    const rows = flattenAccountConfig([
      {
        serverId: '10',
        serverName: 'MT5-A',
        serverType: 1,
        accountTypes: [{ typeId: '101', typeName: 'Standard', leverages: ['100', '200'] }],
      },
    ]);
    const restored = rebuildAccountConfigFromRows([
      { ...rows[0], leverage: '100,200' },
      {
        serverId: '10',
        serverName: 'MT5-A',
        serverType: 1,
        accountTypeId: '102',
        accountTypeName: 'ECN',
        leverage: '50',
      },
    ]);

    // assert: 同一服务器的多行合并为一个服务器节点
    expect(restored).toHaveLength(1);
    // assert: 账号类型与杠杆按行还原
    expect(restored[0].accountTypes).toEqual([
      { typeId: '101', typeName: 'Standard', leverages: ['100', '200'] },
      { typeId: '102', typeName: 'ECN', leverages: ['50'] },
    ]);
  });

  it('mapDetailToFormValues：详情字段回填表单值', () => {
    const values = mapDetailToFormValues({
      id: 2,
      flowName: '流程A',
      country: '1,2',
      customerType: '["individual","retail"]',
      productType: 'Forex,CFD',
      priority: 60,
      status: 0,
      admissionPath: 'light_register',
      customerCreateTiming: 'on_register',
      rejectAction: 'manual_review',
      reapplyStrategy: 'never',
      coolingPeriod: 15,
      coolingPeriodUnit: 'day',
      statementEnabled: 1,
    });

    // assert: 逗号串 / JSON 串还原为数组，数值与状态转为表单字符串
    expect(values.country).toEqual(['1', '2']);
    expect(values.customerType).toEqual(['individual', 'retail']);
    expect(values.productType).toEqual(['Forex', 'CFD']);
    expect(values.priority).toBe('60');
    expect(values.status).toBe('0');
    expect(values.coolingPeriod).toBe('15');
    // assert: 策略字段按详情原值回填
    expect(values.admissionPath).toBe('light_register');
    expect(values.rejectAction).toBe('manual_review');
    expect(values.reapplyStrategy).toBe('never');
  });
});
