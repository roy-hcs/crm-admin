/**
 * Onboarding 流程配置 · 纯函数工具
 *
 * 负责后端字符串字段（JSON / 逗号串）与页面结构之间的转换，以及提交载荷组装；
 * 与组件解耦，便于单测与复用。
 */
import type {
  AccountConfigServer,
  OnboardingEntryConditions,
  OnboardingFlowAccountConfigItem,
  OnboardingFlowAccountConfigPayload,
  OnboardingFlowDetail,
  OnboardingFlowSavePayload,
  OnboardingFlowStepPayload,
  OnboardingStepColumnOption,
  StatementDraft,
  StepColumnSelection,
} from '@/api/hooks/setting/onboardingFlow/types';
import { MODULE_STEP_ORDER, STEP_TO_MODULE } from './constants';

/** 表单值（优先级 / 冷却期用字符串承载输入框，提交时转数字） */
export type OnboardingFlowFormValues = {
  flowName: string;
  country: string[];
  customerType: string[];
  productType: string[];
  priority: string;
  status: '1' | '0';
  admissionPath: string;
  customerCreateTiming: string;
  rejectAction: string;
  reapplyStrategy: string;
  coolingPeriod: string;
  coolingPeriodUnit: string;
  statementEnabled: '1' | '0';
};

export const DEFAULT_FORM_VALUES: OnboardingFlowFormValues = {
  flowName: '',
  country: [],
  customerType: [],
  productType: [],
  priority: '50',
  status: '1',
  admissionPath: 'direct',
  customerCreateTiming: 'after_admission',
  rejectAction: 'reject_keep',
  reapplyStrategy: 'after_cooling',
  coolingPeriod: '6',
  coolingPeriodUnit: 'month',
  statementEnabled: '1',
};

export function splitCsv(value?: string | null): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
}

export function parseJsonStringArray(value?: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(item => String(item)).filter(Boolean);
  } catch {
    return [];
  }
}

export function buildDefaultEntryConditions(): OnboardingEntryConditions {
  return {
    defaultRule: true,
    ipCountry: false,
    residenceCountry: false,
    phonePrefix: false,
    nationality: false,
    certIssuedCountry: false,
    taxResidence: false,
  };
}

export function parseEntryConditions(value?: string | null): OnboardingEntryConditions {
  const base = buildDefaultEntryConditions();
  if (!value) return base;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object') return base;
    const record = parsed as Record<string, unknown>;
    return {
      defaultRule: !!record.defaultRule,
      ipCountry: !!record.ipCountry,
      residenceCountry: !!record.residenceCountry,
      phonePrefix: !!record.phonePrefix,
      nationality: !!record.nationality,
      certIssuedCountry: !!record.certIssuedCountry,
      taxResidence: !!record.taxResidence,
    };
  } catch {
    return base;
  }
}

export function parseStatementContent(value?: string | null): Record<string, string> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, string> = {};
    Object.entries(parsed as Record<string, unknown>).forEach(([lang, text]) => {
      if (typeof text === 'string') result[lang] = text;
    });
    return result;
  } catch {
    return {};
  }
}

let statementDraftSeq = 0;

/** 创建带前端稳定 key 的声明草稿（id 仅用于列表渲染，不提交后端） */
export function createStatementDraft(contentJson: Record<string, string> = {}): StatementDraft {
  statementDraftSeq += 1;
  return { id: `statement-${statementDraftSeq}`, contentJson };
}

/** 按已勾选模块生成步骤顺序：account_register 始终存在，其余按 moduleStepOrder 过滤 */
export function buildStepsFromModules(modules: string[]): string[] {
  const selected = new Set(modules);
  return MODULE_STEP_ORDER.filter(stepType => {
    const moduleKey = STEP_TO_MODULE[stepType];
    return moduleKey === null || moduleKey === undefined || selected.has(moduleKey);
  });
}

/** 从步骤列表反推已勾选模块（回退到上一步时同步模块卡片） */
export function buildModulesFromSteps(steps: string[]): string[] {
  const modules: string[] = [];
  steps.forEach(stepType => {
    const moduleKey = STEP_TO_MODULE[stepType];
    if (moduleKey && !modules.includes(moduleKey)) modules.push(moduleKey);
  });
  return modules;
}

/** 把后端扁平的账户配置行还原为 服务器 -> 账号类型 -> 杠杆 嵌套结构 */
export function rebuildAccountConfigFromRows(
  rows: OnboardingFlowAccountConfigItem[] = [],
): AccountConfigServer[] {
  const serverMap = new Map<string, AccountConfigServer>();
  const order: string[] = [];
  rows.forEach(row => {
    let server = serverMap.get(row.serverId);
    if (!server) {
      server = {
        serverId: row.serverId,
        serverName: row.serverName || row.serverId,
        serverType: row.serverType ?? undefined,
        accountTypes: [],
      };
      serverMap.set(row.serverId, server);
      order.push(row.serverId);
    }
    server.accountTypes.push({
      typeId: String(row.accountTypeId),
      typeName: row.accountTypeName || String(row.accountTypeId),
      leverages: splitCsv(row.leverage),
    });
  });
  return order.map(serverId => serverMap.get(serverId)!);
}

/** 将嵌套账户配置拍平为后端可保存的行列表 */
export function flattenAccountConfig(
  servers: AccountConfigServer[],
): OnboardingFlowAccountConfigPayload[] {
  const rows: OnboardingFlowAccountConfigPayload[] = [];
  servers.forEach(server => {
    server.accountTypes.forEach(accountType => {
      rows.push({
        serverId: server.serverId,
        serverName: server.serverName,
        serverType: server.serverType,
        accountTypeId: accountType.typeId,
        accountTypeName: accountType.typeName,
        leverage: accountType.leverages.join(','),
      });
    });
  });
  return rows;
}

/** 字段配置项的唯一 key：优先取 id（普通字段），协议/知识测试回落到 columnId（与旧页一致） */
export function getColumnOptionKey(column: OnboardingStepColumnOption): string {
  if (column.id !== null && column.id !== undefined) {
    return String(column.id);
  }
  return String(column.columnId ?? '');
}

/** 详情 -> 表单值 */
export function mapDetailToFormValues(detail: OnboardingFlowDetail): OnboardingFlowFormValues {
  return {
    flowName: detail.flowName ?? '',
    country: splitCsv(detail.country),
    customerType: parseJsonStringArray(detail.customerType),
    productType: splitCsv(detail.productType),
    priority: String(detail.priority ?? 50),
    status: detail.status === 1 ? '1' : '0',
    admissionPath: detail.admissionPath || 'direct',
    customerCreateTiming: detail.customerCreateTiming || 'after_admission',
    rejectAction: detail.rejectAction || 'reject_keep',
    reapplyStrategy: detail.reapplyStrategy || 'after_cooling',
    coolingPeriod: detail.coolingPeriod ? String(detail.coolingPeriod) : '6',
    coolingPeriodUnit: detail.coolingPeriodUnit || 'month',
    statementEnabled: detail.statementEnabled === 1 ? '1' : '0',
  };
}

export interface BuildOnboardingFlowPayloadArgs {
  id?: number;
  values: OnboardingFlowFormValues;
  entryConditions: OnboardingEntryConditions;
  modules: string[];
  steps: string[];
  stepColumns: Record<string, StepColumnSelection[]>;
  accountConfig: AccountConfigServer[];
  statements: StatementDraft[];
}

/** 表单 + 页面状态 -> POST /system/onboarding/{save,update} 载荷（与旧页 buildPayload 对齐） */
export function buildOnboardingFlowPayload(
  args: BuildOnboardingFlowPayloadArgs,
): OnboardingFlowSavePayload {
  const { id, values, entryConditions, modules, steps, stepColumns, accountConfig, statements } =
    args;

  const stepsPayload: OnboardingFlowStepPayload[] = steps.map((stepType, index) => {
    const columns = (stepColumns[stepType] ?? []).map((column, columnIndex) => ({
      columnId: String(column.columnId),
      sortOrder: columnIndex,
    }));
    const step: OnboardingFlowStepPayload = {
      stepType,
      sortOrder: index + 1,
      status: 1,
      columns,
    };
    if (stepType === 'account_config') {
      step.accountConfigs = flattenAccountConfig(accountConfig);
    }
    return step;
  });

  const statementPayload =
    values.statementEnabled === '1'
      ? statements.map((statement, index) => ({
          sortOrder: index + 1,
          contentJson: JSON.stringify(statement.contentJson ?? {}),
        }))
      : [];

  return {
    ...(id ? { id } : {}),
    flowName: values.flowName.trim(),
    country: values.country.join(','),
    customerType: JSON.stringify(values.customerType),
    productType: values.productType.join(','),
    priority: Number(values.priority) || 50,
    status: values.status === '1' ? 1 : 0,
    entryConditions: JSON.stringify(entryConditions),
    admissionPath: values.admissionPath,
    customerCreateTiming: values.customerCreateTiming,
    rejectAction: values.rejectAction,
    reapplyStrategy: values.reapplyStrategy,
    coolingPeriod: Number(values.coolingPeriod) || 6,
    coolingPeriodUnit: values.coolingPeriodUnit,
    modules: JSON.stringify(modules),
    statementEnabled: values.statementEnabled === '1' ? 1 : 0,
    steps: stepsPayload,
    statements: statementPayload,
  };
}
