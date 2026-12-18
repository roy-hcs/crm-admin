/**
 * Onboarding 流程配置 · 常量与字典 key
 *
 * 与旧模板 `system/crmOnboardingFlow/{add,edit}.html` 的 stepType / module 顺序保持一致：
 * - 步骤顺序（moduleStepOrder）：account_register 始终存在，其余按模块勾选状态过滤；
 * - 模块卡片顺序（moduleGrid）：9 个可选资料模块，不含 account_register。
 */

export const MODULE_STEP_ORDER = [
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
] as const;

export type OnboardingStepType = (typeof MODULE_STEP_ORDER)[number];

export const MODULE_KEYS = [
  'personal_info',
  'finance',
  'trade_assess',
  'identity',
  'material',
  'kyc_aml',
  'knowledge_test',
  'agreement',
  'account_config',
] as const;

export type OnboardingModuleKey = (typeof MODULE_KEYS)[number];

/** 步骤类型 -> 资料模块（account_register 无对应模块，始终展示） */
export const STEP_TO_MODULE: Record<string, OnboardingModuleKey | null> = {
  account_register: null,
  personal_info: 'personal_info',
  finance: 'finance',
  trade_assess: 'trade_assess',
  identity: 'identity',
  kyc_aml: 'kyc_aml',
  material: 'material',
  knowledge_test: 'knowledge_test',
  account_config: 'account_config',
  agreement: 'agreement',
};

/** 步骤是否支持配置明细（account_config 走账户配置弹窗，其余走字段弹窗） */
export const STEP_HAS_FIELDS: Record<string, boolean> = {
  account_register: false,
  personal_info: true,
  finance: true,
  trade_assess: true,
  identity: true,
  kyc_aml: false,
  material: true,
  knowledge_test: true,
  account_config: true,
  agreement: true,
};

export const ENTRY_CONDITION_KEYS = [
  'defaultRule',
  'ipCountry',
  'residenceCountry',
  'phonePrefix',
  'nationality',
  'certIssuedCountry',
  'taxResidence',
] as const;

export const CUSTOMER_TYPE_KEYS = ['individual', 'retail', 'corporate', 'institution'] as const;
export const PRODUCT_TYPE_OPTIONS = ['Forex', 'CFD'] as const;

export const ADMISSION_PATH_KEYS = ['direct', 'basic_register', 'light_register'] as const;
export const CREATE_TIMING_KEYS = ['after_admission', 'on_register'] as const;
export const REJECT_ACTION_KEYS = ['reject_keep', 'reject_delete', 'manual_review'] as const;
export const REAPPLY_STRATEGY_KEYS = ['after_cooling', 'anytime', 'never'] as const;
export const COOLING_PERIOD_UNIT_KEYS = ['month', 'day'] as const;

/** 声明多语言编辑顺序与文案（与旧页 stmtLangs 一致） */
export const STATEMENT_LANGUAGES = [
  { code: 'zh-CN', labelKey: 'onboardingFlowPage.statementLanguages.zhCN' },
  { code: 'zh-TW', labelKey: 'onboardingFlowPage.statementLanguages.zhTW' },
  { code: 'en-US', labelKey: 'onboardingFlowPage.statementLanguages.enUS' },
  { code: 'ja-JP', labelKey: 'onboardingFlowPage.statementLanguages.jaJP' },
  { code: 'th-TH', labelKey: 'onboardingFlowPage.statementLanguages.thTH' },
  { code: 'vi-VN', labelKey: 'onboardingFlowPage.statementLanguages.viVN' },
  { code: 'id-ID', labelKey: 'onboardingFlowPage.statementLanguages.idID' },
  { code: 'ko-KR', labelKey: 'onboardingFlowPage.statementLanguages.koKR' },
] as const;

/** 字段类型（crm_customer_column.column_type） */
export const FIELD_TYPE_LABEL_KEYS: Record<number, string> = {
  1: 'onboardingFlowPage.fieldTypes.text',
  2: 'onboardingFlowPage.fieldTypes.dropdown',
  3: 'onboardingFlowPage.fieldTypes.multiple',
  4: 'onboardingFlowPage.fieldTypes.date',
  5: 'onboardingFlowPage.fieldTypes.image',
  6: 'onboardingFlowPage.fieldTypes.country',
};

/** 字段来源（crm_customer_column.column_source） */
export const FIELD_SOURCE_LABEL_KEYS: Record<number, string> = {
  0: 'onboardingFlowPage.fieldSources.system',
  1: 'onboardingFlowPage.fieldSources.custom',
};

/** 服务器类型标签（sys_mt_service.service_type） */
export const SERVER_TYPE_LABELS: Record<number, string> = {
  1: 'MT5',
  2: 'MT4',
  3: 'Sirix',
  4: 'XForce',
  5: 'XOH',
};
