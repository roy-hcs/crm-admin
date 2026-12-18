/**
 * Onboarding 流程配置 · 类型定义
 *
 * 后端事实来源：
 * - Controller：`crm-admin/.../controller/crm/CrmOnboardingFlowController.java`（prefix = /system/onboarding）
 * - 实体：`crm-common/.../system/domain/CrmOnboardingFlow*.java`
 * - 旧模板：`system/crmOnboardingFlow/{crmOnboarding,add,edit}.html`
 *
 * 字段口径与实体 1:1 对齐；表单里 `customerType` / `entryConditions` / `modules` 在
 * 接口层是 JSON 字符串（后端按 String 存），页面层解析为数组 / 对象后再序列化回传。
 */

/** 列表 / 详情主表字段（CrmOnboardingFlow） */
export interface OnboardingFlowItem {
  id: number;
  flowName: string;
  flowCode?: string | null;
  /** 适用国家/地区，逗号分隔的 country id */
  country?: string | null;
  /** 后端按当前语言拼好的国家名称，逗号分隔 */
  countryName?: string | null;
  /** 客户类型 JSON 数组字符串 */
  customerType?: string | null;
  /** 产品类别，逗号分隔 */
  productType?: string | null;
  priority?: number | null;
  /** 是否默认方案 0否/1是 */
  isDefault?: number | null;
  /** 入口条件 JSON 字符串 */
  entryConditions?: string | null;
  admissionPath?: string | null;
  customerCreateTiming?: string | null;
  rejectAction?: string | null;
  reapplyStrategy?: string | null;
  coolingPeriod?: number | null;
  coolingPeriodUnit?: string | null;
  /** 启用资料模块 JSON 数组字符串 */
  modules?: string | null;
  /** 声明配置开关 0关/1开 */
  statementEnabled?: number | null;
  /** 状态 1启用/0禁用 */
  status?: number | null;
  createBy?: string | null;
  createTime?: string | null;
  updateBy?: string | null;
  updateTime?: string | null;
}

/** POST /system/onboarding/list 入参 */
export interface OnboardingFlowListParams {
  pageNum: number;
  pageSize: number;
  flowName?: string;
}

/** POST /system/onboarding/list 返回（TableDataInfo） */
export interface OnboardingFlowListResult {
  rows: OnboardingFlowItem[];
  total: number;
  code?: number;
  msg?: string;
}

/** 入口条件（entry_conditions JSON 的 7 个布尔 key） */
export interface OnboardingEntryConditions {
  defaultRule: boolean;
  ipCountry: boolean;
  residenceCountry: boolean;
  phonePrefix: boolean;
  nationality: boolean;
  certIssuedCountry: boolean;
  taxResidence: boolean;
}

/** 步骤字段勾选行（CrmOnboardingFlowStepColumn） */
export interface OnboardingFlowStepColumnItem {
  id?: number;
  flowStepId?: number;
  columnId: string | number;
  sortOrder?: number;
  columnName?: string | null;
  columnBelong?: number | null;
}

/** 账户配置行（CrmOnboardingFlowAccountConfig） */
export interface OnboardingFlowAccountConfigItem {
  id?: number;
  flowStepId?: number;
  serverId: string;
  serverName?: string | null;
  serverType?: number | null;
  accountTypeId: string;
  accountTypeName?: string | null;
  /** 允许使用的杠杆，逗号分隔 */
  leverage?: string | null;
  currency?: string | null;
  mtGroup?: string | null;
  sortOrder?: number | null;
}

/** 流程步骤（CrmOnboardingFlowStep） */
export interface OnboardingFlowStepItem {
  id?: number;
  flowId?: number;
  stepType: string;
  sortOrder?: number;
  status?: number;
  columns?: OnboardingFlowStepColumnItem[];
  accountConfigs?: OnboardingFlowAccountConfigItem[];
  totalColumnCount?: number;
  selectedColumnCount?: number;
}

/** 声明（CrmOnboardingFlowStatement） */
export interface OnboardingFlowStatementItem {
  id?: number;
  flowId?: number;
  /** 多语言内容 JSON 字符串，如 {"zh-CN":"..."} */
  contentJson?: string | null;
  sortOrder?: number;
}

/** GET /system/onboarding/detail/{id} 返回 data */
export interface OnboardingFlowDetail extends OnboardingFlowItem {
  steps?: OnboardingFlowStepItem[];
  statements?: OnboardingFlowStatementItem[];
}

/**
 * GET /system/onboarding/step/columns?stepType=xxx 返回项
 * 普通步骤来自 CrmCustomerColumn（id + columnType + columnSource）；
 * 协议步骤（sys_protocol）与知识测试（crm_exam_template）SQL 只回填 columnId/columnName。
 */
export interface OnboardingStepColumnOption {
  id?: number | null;
  columnId?: string | number | null;
  columnName?: string | null;
  columnType?: number | null;
  columnSource?: number | null;
  columnBelong?: number | null;
}

/** 保存步骤字段行（只提交 columnId + sortOrder） */
export interface OnboardingFlowStepColumnPayload {
  columnId: string;
  sortOrder: number;
}

/** 保存账户配置行（拍平：每行 = 服务器 + 账号类型 + 杠杆） */
export interface OnboardingFlowAccountConfigPayload {
  serverId: string;
  serverName?: string;
  serverType?: number;
  accountTypeId: string;
  accountTypeName?: string;
  leverage: string;
}

/** 保存步骤行 */
export interface OnboardingFlowStepPayload {
  stepType: string;
  sortOrder: number;
  status: number;
  columns: OnboardingFlowStepColumnPayload[];
  accountConfigs?: OnboardingFlowAccountConfigPayload[];
}

/** 保存声明行 */
export interface OnboardingFlowStatementPayload {
  sortOrder: number;
  contentJson: string;
}

/** POST /system/onboarding/save 与 /update 入参（@RequestBody CrmOnboardingFlow） */
export type OnboardingFlowSavePayload = {
  id?: number;
  flowName: string;
  country: string;
  customerType: string;
  productType: string;
  priority: number;
  status: number;
  entryConditions: string;
  admissionPath: string;
  customerCreateTiming: string;
  rejectAction: string;
  reapplyStrategy: string;
  coolingPeriod: number;
  coolingPeriodUnit: string;
  modules: string;
  statementEnabled: number;
  steps: OnboardingFlowStepPayload[];
  statements: OnboardingFlowStatementPayload[];
};

/** POST /system/onboarding/changeStatus 入参（@RequestParam） */
export interface OnboardingFlowChangeStatusParams {
  id: number;
  status: number;
}

/** POST /system/country/list 返回项（本页只需要 id + 名称 + 启用态） */
export interface OnboardingCountryOption {
  id: number;
  countryName: string;
  status?: boolean | number;
}

/** POST /system/country/list 返回（TableDataInfo） */
export interface OnboardingCountryListResult {
  rows: OnboardingCountryOption[];
  total: number;
  code?: number;
  msg?: string;
}

/** POST /system/mtService/servers 返回项（MtService 子集） */
export interface MtServiceServer {
  id: string;
  aliasName?: string | null;
  serverName?: string | null;
  serviceType?: number | null;
  serviceProperty?: number | null;
  status?: number | null;
}

/** 服务器-账号类型关联（MtServerTypeAssociation 子集） */
export interface MtServerTypeItem {
  id?: string;
  serverId?: string;
  typeId: string;
  typeName?: string | null;
  /** 可用杠杆，逗号分隔 */
  lever?: string | null;
  defaultMtGroup?: string | null;
  status?: number | null;
}

/** POST /system/mtServerTypeAssociation/allListByServerIds 返回：serverId -> 服务器与类型列表 */
export interface MtServerTypeMapItem {
  serverName?: string;
  serverType?: number;
  typeList?: MtServerTypeItem[];
}

export type MtServerTypeMap = Record<string, MtServerTypeMapItem>;

/** 页面层：步骤字段选择（columnId 统一字符串，便于表单比较） */
export interface StepColumnSelection {
  columnId: string;
  columnName?: string;
}

/** 页面层：账户配置嵌套结构（服务器 -> 账号类型 -> 杠杆） */
export interface AccountConfigTypeSelection {
  typeId: string;
  typeName: string;
  leverages: string[];
}

export interface AccountConfigServer {
  serverId: string;
  serverName: string;
  serverType?: number;
  accountTypes: AccountConfigTypeSelection[];
}

/** 页面层：声明草稿（多语言 key -> 文案） */
export interface StatementDraft {
  /** 前端列表稳定 key（不提交后端） */
  id: string;
  contentJson: Record<string, string>;
}
