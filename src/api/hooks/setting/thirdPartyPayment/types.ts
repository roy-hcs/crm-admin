/**
 * 第三方支付设置（入金通道 / 出金通道）· 类型定义
 *
 * 事实来源：
 *   - `CRM/crm-admin/.../controller/crm/CrmThirdPaymentSettingController.java`
 *     （prefix = `/system/thirdPaymentSetting`，`channelType` 1 入金 / 2 出金）
 *   - `CRM/crm-common/.../domain/CrmThirdPaymentSetting.java`
 *   - `CRM/crm-common/.../mapper/crm/CrmThirdPaymentSettingMapper.xml`
 *   - `CRM/crm-system/.../vo/ChannelConfigVO.java`、`ChannelParams.java`、`ChannelCurrency.java`
 *   - 旧模板 `templates/system/crmThirdPaymentSetting/{crmThirdPaymentSetting,addDeposit,editDeposit,addWithdraw,editWithdraw}.html`
 *
 * 固定口径：
 *   - `status` 后端实体为 Boolean（0 停用 / 1 启用），列表 JSON 为 true/false；
 *     新增/修改按旧页提交 1/0。
 *   - 新增/修改是 `POST` + `application/json`（`@RequestBody CrmThirdPaymentSetting`），
 *     列表是 `POST` + form 参数（`CrmThirdPaymentSetting` 绑定）。
 *   - `languages` / `specificCurrencyLimits` / `specificCurrencyCommissions` /
 *     `availableTimeConfig` / `applicableUserSettings` 均以 JSON 字符串提交（旧页 JSON.stringify）；
 *     详情接口 `GET /detail/{id}` 返回时兼容 JSON 字符串或已解析对象/数组。
 */
import type { BasicRes } from '@/api/types';

export type ChannelType = 1 | 2;

/** 支付对接：0 内部对接 / 1 外部对接 / 2 OpenAPI */
export type PayJoinType = 0 | 1 | 2;

/** 列表行（后端 `selectCrmThirdPaymentSettingBase` 返回字段子集） */
export type ThirdPartyPaymentListItem = {
  id: number;
  channelName: string;
  channelType: ChannelType;
  payJoinType: PayJoinType | null;
  /** 支付方式：1 UNIOTC / 2 MyPay */
  payWay: number | null;
  payType: number | null;
  currency: string | null;
  status: boolean | number | null;
  sort: number | null;
  payUrl?: string | null;
  remark?: string | null;
  payChannel?: string | null;
  forClientId?: string | null;
  /** 无 viewKey 权限时后端掩码为 `******` */
  payKey?: string | null;
  channelCategory?: string | null;
  createTime?: string | null;
  updateTime?: string | null;
};

export type ThirdPartyPaymentListParams = {
  channelType: ChannelType;
  pageNum: number;
  pageSize: number;
  orderByColumn?: string;
  isAsc?: string;
};

export type ThirdPartyPaymentListRes = BasicRes<ThirdPartyPaymentListItem>;

export type ThirdPartyPaymentStatusParams = {
  id: number;
  /** 1 启用 / 0 停用 */
  status: 0 | 1;
};

export type ThirdPartyPaymentResetKeyParams = {
  id: number;
};

export type ThirdPartyPaymentRemoveParams = {
  ids: string;
};

export type ThirdPartyPaymentDuplicateCheckParams = {
  channelType: ChannelType;
  channelName: string;
  excludeId?: number;
};

export type ThirdPartyPaymentInRemarkCheckParams = {
  inRemark: string;
  excludeId?: number;
};

/** 多语言配置项（`languages` JSON 数组元素） */
export type ChannelLanguage = {
  id?: number | null;
  language: string;
  languageName?: string;
  channelName: string;
  remark: string;
};

/** 特定货币限制（入金行用 minDeposit/maxDeposit，出金行用 minWithdraw/maxWithdraw） */
export type SpecificCurrencyLimit = {
  currency: string;
  minDeposit?: string | number | null;
  maxDeposit?: string | number | null;
  minWithdraw?: string | number | null;
  maxWithdraw?: string | number | null;
};

/** 特定货币手续费 */
export type SpecificCurrencyCommission = {
  currency: string;
  /** 1 比例 / 2 固定 */
  commissionMod: 1 | 2;
  commissionRate?: string | number | null;
  minCommission?: string | number | null;
  maxCommission?: string | number | null;
  fixCommission?: string | number | null;
};

export type AvailableTimeMode = 'daily' | 'weekly';

export type AvailableTimeConfig = {
  mode: AvailableTimeMode;
  startTime: string;
  endTime: string;
  weekdays?: number[];
};

/** 适用用户配置（`applicableUserSettings` JSON 对象） */
export type ApplicableUserSettings = {
  applicableMode?: number | null;
  applicableTypes?: Array<string | number> | null;
  roles?: Array<string | number> | null;
  tags?: Array<string | number> | null;
  countryId?: string | null;
  userIds?: Array<string | number> | null;
  userSubIds?: Array<string | number> | null;
  agentSubIds?: Array<string | number> | null;
};

/** 出金通道动态参数（`ChannelParams` 序列化字段名以下划线为准） */
export type ChannelParam = {
  param_name: string;
  param_type: string;
  is_require: boolean | number | string;
  default_value?: string | null;
  decimal_count?: number | null;
  description?: string | null;
  is_dynamic?: boolean | number | string;
  value?: string | null;
};

/** 出金通道配置（`ChannelConfigVO`） */
export type ChannelConfigOption = {
  channel: string;
  channelName: string;
  params?: ChannelParam[] | null;
  paramsStr?: string | null;
  currencyStr?: string | null;
  currency_list?: Array<{ currency: string; currency_name?: string }> | null;
};

/** 编辑回显详情（旧视图页 `mmap.put` 聚合结构 + 主表全字段） */
export type ThirdPartyPaymentDetail = ThirdPartyPaymentListItem & {
  // 入金
  payUrl?: string | null;
  apiUrl?: string | null;
  mchId?: string | null;
  enterSecret?: string | null;
  backSecret?: string | null;
  logo?: string | null;
  cashierOpenScheme?: number | null;
  restrictCurrency?: number | null;
  minDeposit?: number | string | null;
  maxDeposit?: number | string | null;
  minWithdraw?: number | string | null;
  maxWithdraw?: number | string | null;
  exchangeRateFloat?: number | string | null;
  commissionMod?: number | null;
  commissionRate?: number | string | null;
  minCommission?: number | string | null;
  maxCommission?: number | string | null;
  fixCommission?: number | string | null;
  specificCurrencyLimits?: SpecificCurrencyLimit[] | string | null;
  specificCurrencyCommissions?: SpecificCurrencyCommission[] | string | null;
  timeEnabled?: number | null;
  availableTimeConfig?: AvailableTimeConfig | string | null;
  applicableUserSettings?: ApplicableUserSettings | string | null;
  amountDigits?: number | null;
  needVerify?: number | null;
  digitsCompensate?: number | boolean | null;
  /** 强制KYC：0 关闭 / 1 开启 */
  forceKyc?: number | null;
  inRemark?: string | null;
  forClientId?: string | null;
  // 出金
  payChannel?: string | null;
  channelConfig?: Record<string, string> | string | null;
  channelCategory?: string | null;
  roleIds?: Array<number | string> | null;
  limitSingle?: number | string | null;
  limitDay?: number | string | null;
  limitMonth?: number | string | null;
  languages?: ChannelLanguage[] | string | null;
};

/** 新增 / 修改请求体（JSON body） */
export type ThirdPartyPaymentSaveParams = {
  id?: number;
  channelType: ChannelType;
  channelName: string;
  remark: string;
  languages: string;
  payJoinType: PayJoinType;
  sort?: number;
  /** 1 启用 / 0 停用 */
  status: 0 | 1;
  logo: string;
  restrictCurrency: string;
  minDeposit?: number;
  maxDeposit?: number;
  minWithdraw?: number;
  maxWithdraw?: number;
  specificCurrencyLimits: string;
  exchangeRateFloat?: number;
  commissionMod: 1 | 2;
  commissionRate?: number;
  minCommission?: number;
  maxCommission?: number;
  fixCommission?: number;
  specificCurrencyCommissions: string;
  timeEnabled: 0 | 1;
  availableTimeConfig: string;
  amountDigits?: number;
  // 入金专属
  currency?: string;
  payUrl?: string;
  apiUrl?: string;
  payWay?: number;
  mchId?: string;
  enterSecret?: string;
  backSecret?: string;
  payType?: number;
  cashierOpenScheme?: number;
  applicableUserSettings?: string;
  needVerify?: 0 | 1;
  digitsCompensate?: 0 | 1;
  /** 强制KYC：0 关闭 / 1 开启 */
  forceKyc?: 0 | 1;
  inRemark?: string;
  forClientId?: string;
  // 出金专属
  payChannel?: string;
  channelConfig?: string;
  channelCategory?: string;
  roleIds?: number[];
  limitSingle?: number;
  limitDay?: number;
  limitMonth?: number;
};

/** 多语言表单行 */
export type ChannelLanguageFormValue = {
  id?: number | null;
  language: string;
  languageName: string;
  channelName: string;
  remark: string;
};

/** 特定货币限制表单行（入金/出金共用，提交时按 channelType 取对应字段） */
export type SpecificCurrencyLimitFormRow = {
  currency: string;
  minDeposit: string;
  maxDeposit: string;
  minWithdraw: string;
  maxWithdraw: string;
};

/** 特定货币手续费表单行 */
export type SpecificCurrencyCommissionFormRow = {
  currency: string;
  commissionRate: string;
  minCommission: string;
  maxCommission: string;
  fixCommission: string;
};

/** 入金 / 出金弹窗共用的表单字段（共享表单区块按此类型绑定） */
export type ChannelFormBase = {
  languages: ChannelLanguageFormValue[];
  restrictCurrency: '1' | '2';
  minDeposit: string;
  maxDeposit: string;
  minWithdraw: string;
  maxWithdraw: string;
  specificCurrencyLimits: SpecificCurrencyLimitFormRow[];
  exchangeRateFloat: string;
  commissionMod: '1' | '2';
  commissionRate: string;
  minCommission: string;
  maxCommission: string;
  fixCommission: string;
  specificCurrencyCommissions: SpecificCurrencyCommissionFormRow[];
  timeEnabled: '0' | '1';
  availMode: AvailableTimeMode;
  availStartTime: string;
  availEndTime: string;
  availWeekdays: string[];
  sort: string;
  status: '0' | '1';
  logo: File | string | null;
  amountDigits: string;
};

/** 入金通道弹窗表单值 */
export type DepositChannelFormValues = ChannelFormBase & {
  payJoinType: '0' | '1' | '2';
  currency: string;
  payUrl: string;
  apiUrl: string;
  payWay: '1' | '2';
  mchId: string;
  enterSecret: string;
  backSecret: string;
  payType: string;
  cashierOpenScheme: '1' | '2';
  applicableMode: '1' | '2';
  applicableTypes: string[];
  applicableRoles: string[];
  applicableTags: string[];
  applicableCountryId: string;
  applicableUserIds: string[];
  applicableUserSubIds: string[];
  applicableAgentSubIds: string[];
  needVerify: '0' | '1';
  digitsCompensate: '0' | '1';
  forceKyc: '0' | '1';
  inRemark: string;
  forClientId: string;
};

/** 出金通道弹窗表单值 */
export type WithdrawChannelFormValues = ChannelFormBase & {
  payJoinType: '0' | '2';
  apiUrl: string;
  payChannel: string;
  currency: string[];
  channelCategory: string[];
  needVerify: '0' | '1';
  limitSingle: string;
  limitDay: string;
  limitMonth: string;
  roleIds: string[];
};
