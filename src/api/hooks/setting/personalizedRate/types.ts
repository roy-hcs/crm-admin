/**
 * 个性化汇率 · 类型定义（fe-a-06 批次二）
 *
 * 事实来源（只读核对，未改后端一行）：
 *   - `CRM/crm-admin/.../controller/system/PersonalizedExchangeRateController.java`
 *     （prefix = `/system/personalizedExchangeRate`）
 *   - `CRM/crm-common/.../domain/PersonalizedExchangeRate.java`
 *   - `CRM/crm-common/.../mapper/system/PersonalizedExchangeRateMapper.xml`（列表 SQL 与筛选口径）
 *   - 旧模板 `system/personalizedExchangeRate/{personalizedExchangeRate,add,applicableUserList}.html`
 *   - 旧常规汇率页 `system/exchangeRate/exchangeRate.html` 顶部 Tab（常规汇率 / 个性化汇率）
 *
 * 与旧页的口径差异（已在《待后端确认/补充接口清单》登记）：
 *   ① 编辑回显 `applicableUserSettings` 已由后端补齐（CAP-32170 / 方案 A）：
 *      `/list` 每行带上聚合后的配置，`applicableUserSettings` 经
 *      `JsonRawValueSerializer` 直出为 **JSON 对象**（不再是字符串、也不再恒为 null）。
 *      前端两种形态都收（`normalizeApplicableUserSettings`），老环境返回 null 时自动退回
 *      「重新选择 + 覆盖确认」。
 *   ② `applicableMode` 在个性化汇率里固定为 1（白名单）：旧 add.html 传
 *      `applicableMode=1&allowedModes=false`，页面上没有白/黑名单单选。
 *   ③ `applicableTypes` 不含 1（不限）：旧 add.html 传 `hideAllType=true`，类型 1 不可选。
 *      历史数据里若出现 1（"全部"），弹窗会给出「保存将收窄范围」的提示并要求二次确认。
 */

/** 状态：1-关闭 / 2-开启（后端 `Constants.ONE` / `Constants.TWO`，注意与常见 0/1 相反） */
export const PERSONALIZED_RATE_STATUS = {
  CLOSED: 1,
  OPEN: 2,
} as const;

/**
 * 适用用户清单的 `businessCode`。
 *
 * 后端 `Constants.PERSONALIZED_EXCHANGE_RATE = "personalyRate"`（**拼写就是少一个 d，
 * 不要"纠正"**，改了就对不上 `crm_applicable_user_settings.business_code` 的存量数据）。
 * 适用用户清单已统一到 `POST /system/crmApplicableUserSettings/applicableUserList`，
 * 靠这个 code 区分业务，个性化汇率专属的 `/applicableUserList` 已在后端移除。
 */
export const PERSONALIZED_RATE_BUSINESS_CODE = 'personalyRate';

/**
 * 适用用户类型（`crm_applicable_user_settings.applicable_type`）：
 * 1-不限 2-角色 3-用户 4-用户及下级 5-代理及下级 6-国家/地区 7-标签。
 * 个性化汇率不提供 1（旧页 `hideAllType=true`）。
 */
export type ApplicableType = '2' | '3' | '4' | '5' | '6' | '7';

/** 类型勾选项（顺序与旧页一致，不含「不限」） */
export const APPLICABLE_TYPE_OPTIONS: ReadonlyArray<{
  value: ApplicableType;
  labelKey: string;
}> = [
  { value: '2', labelKey: 'typeRole' },
  { value: '3', labelKey: 'typeUser' },
  { value: '4', labelKey: 'typeUserSub' },
  { value: '5', labelKey: 'typeAgentSub' },
  { value: '6', labelKey: 'typeCountry' },
  { value: '7', labelKey: 'typeTag' },
];

/**
 * 勾了类型就必须填值（旧页 `applicableUserSettings/edit.html` 的 `applicableTypeSelectors`）。
 * 数组顺序是展示顺序；校验时 6 类**一次性全报**，各字段的错误挂在其自己的 FormMessage 上，
 * 见 `PersonalizedRateDialog` 的 `superRefine`。
 */
export const APPLICABLE_TYPE_VALUE_FIELDS: ReadonlyArray<{
  type: ApplicableType;
  key: 'roles' | 'userIds' | 'userSubIds' | 'agentSubIds' | 'countryId' | 'tags';
  labelKey: string;
}> = [
  { type: '2', key: 'roles', labelKey: 'typeRole' },
  { type: '3', key: 'userIds', labelKey: 'typeUser' },
  { type: '4', key: 'userSubIds', labelKey: 'typeUserSub' },
  { type: '5', key: 'agentSubIds', labelKey: 'typeAgentSub' },
  { type: '6', key: 'countryId', labelKey: 'typeCountry' },
  { type: '7', key: 'tags', labelKey: 'typeTag' },
];

/**
 * 适用用户配置（表单态，全部字符串数组，便于多选组件直接绑定）。
 * 提交时由 `toApplicableUserSettingsPayload` 转成后端 `CrmApplicableUserSettings` 的线格式。
 */
export interface ApplicableUserSettingsForm {
  applicableTypes: ApplicableType[];
  roles: string[];
  tags: string[];
  countryId: string;
  userIds: string[];
  userSubIds: string[];
  agentSubIds: string[];
}

/**
 * 后端 `CrmApplicableUserSettings` 的线格式（只读回显用）。
 * 后端字段是 `List<Integer>` / `List<String>`，JSON 里元素可能是数字也可能是字符串；
 * `countryId` 后端用 `StringUtils.join(..., ",")` 拼成字符串（历史上可能多值）。
 */
export interface ApplicableUserSettingsPayload {
  applicableMode?: number | null;
  applicableTypes?: Array<string | number> | null;
  roles?: Array<string | number> | null;
  tags?: Array<string | number> | null;
  countryId?: string | null;
  userIds?: Array<string | number> | null;
  userSubIds?: Array<string | number> | null;
  agentSubIds?: Array<string | number> | null;
}

/**
 * `applicableUserSettings` 归一成对象。
 *
 * 后端现在（CAP-32170）用 `JsonRawValueSerializer` 把存在 String 字段里的 JSON 文本直出为
 * JSON 对象；但同一实体在别的接口/旧部署里仍可能是**字符串**（或空串、null），
 * 所以这里两种形态都收：字符串走 `JSON.parse`，解析失败一律当「没有配置」处理，
 * 让弹窗退回「重新选择 + 覆盖确认」，而不是把一段坏 JSON 塞进表单。
 */
export function normalizeApplicableUserSettings(
  raw: unknown,
): ApplicableUserSettingsPayload | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) return null;
    try {
      const parsed: unknown = JSON.parse(text);
      return parsed && typeof parsed === 'object'
        ? (parsed as ApplicableUserSettingsPayload)
        : null;
    } catch {
      return null;
    }
  }
  return typeof raw === 'object' ? (raw as ApplicableUserSettingsPayload) : null;
}

/** 新增/编辑表单值（`sort`/`inRate`/`outRate` 用字符串承接输入框，提交前再转数字） */
export interface PersonalizedRateFormValues {
  id: string;
  /** 常规汇率 id（货币对下拉的 value） */
  exchangeRateId: string;
  sCurrency: string;
  tCurrency: string;
  sort: string;
  inRate: string;
  outRate: string;
  applicableUserSettings: ApplicableUserSettingsForm;
}

export const EMPTY_APPLICABLE_USER_SETTINGS: ApplicableUserSettingsForm = {
  applicableTypes: [],
  roles: [],
  tags: [],
  countryId: '',
  userIds: [],
  userSubIds: [],
  agentSubIds: [],
};

export const EMPTY_PERSONALIZED_RATE_FORM: PersonalizedRateFormValues = {
  id: '',
  exchangeRateId: '',
  sCurrency: '',
  tCurrency: '',
  sort: '',
  inRate: '',
  outRate: '',
  applicableUserSettings: EMPTY_APPLICABLE_USER_SETTINGS,
};

/**
 * 列表行（`POST /system/personalizedExchangeRate/list` 的 `rows`）。
 *
 * ⚠️ 币种字段两套命名都要接：实体字段是 `sCurrency` 且带 `@JsonProperty("sCurrency")`，
 * 但同仓 `ExchangeRate`（货币对下拉的返回体）没有该注解，Jackson 旧式命名会把
 * `getSCurrency()` 序列化成 `scurrency`。这里两种都收，读取统一走 `pickCurrencyPair`。
 */
export interface PersonalizedRateItem {
  id: number | string;
  /** 关联的常规汇率 id */
  exchangeRateId?: number | string | null;
  sCurrency?: string | null;
  tCurrency?: string | null;
  scurrency?: string | null;
  tcurrency?: string | null;
  /** 排序，越大越靠前（后端 `order by sort desc`） */
  sort?: number | null;
  /** 买入汇率，最多 5 位小数 */
  inRate?: number | string | null;
  /** 卖出汇率，最多 5 位小数 */
  outRate?: number | string | null;
  /** 1-关闭 / 2-开启 */
  status?: number | string | null;
  /** 适用用户数快照（后端 `applicable_user_count`，随新增/编辑重算） */
  applicableUserCount?: number | null;
  updateTime?: string | null;
  /**
   * 适用用户配置。`/list` 现在（CAP-32170）按当前页 id 批量回填：
   * 正常是**对象**；老环境 / 其他调用方可能给 JSON 字符串或 null，
   * 读取一律走 `normalizeApplicableUserSettings`。存在即整份回填。
   */
  applicableUserSettings?: ApplicableUserSettingsPayload | string | null;
}

export interface PersonalizedRateListResult {
  rows: PersonalizedRateItem[];
  total: number;
  code?: number;
  msg?: string;
}

/** 列表筛选（旧页 7 个筛选项，其中货币对 + 用户 + 代理下级 + 标签 + 角色 + 用户下级 + 国家） */
export interface PersonalizedRateListParams {
  pageNum: number;
  pageSize: number;
  orderByColumn?: string;
  isAsc?: string;
  /** 货币对：常规汇率 id */
  exchangeRateId?: string;
  /** 用户（`params[userId]`） */
  userId?: string;
  /** 代理-下级（`params[agentSubId]`） */
  agentSubId?: string;
  /** 用户-下级（`params[userSubType]`，后端参数名与语义不一致，按后端为准） */
  userSubId?: string;
  /** 角色（`params[roleId]`） */
  roleId?: string;
  /**
   * 标签，逗号分隔多值（`params[tagId]`）。
   * 后端 SQL 是 `CONCAT(',', relate_id, ',') REGEXP CONCAT(',(', REPLACE(#{...}, ',', '|'), '),')`，
   * 天生支持多选，前端按多选提交。
   */
  tagId?: string;
  /** 国家/地区（`params[countryId]`） */
  countryId?: string;
}

/** `POST /system/exchangeRate/currencyPairList` 的行（ExchangeRate 实体子集） */
export interface CurrencyPairItem {
  id: number | string;
  sCurrency?: string | null;
  tCurrency?: string | null;
  scurrency?: string | null;
  tcurrency?: string | null;
}

export interface CurrencyPairListResult {
  rows: CurrencyPairItem[];
  total: number;
  code?: number;
  msg?: string;
}

/** `POST /system/crmApplicableUserSettings/applicableUserList` 的行（CrmUser 子集） */
export interface ApplicableUserRow {
  id?: string;
  /** 后端 `CrmUser#getUserName()`：lastName + name */
  userName?: string;
  showId?: string;
  /** 1-客户 2-IB 3-业务员 4-销售（旧页 `row.accountType` 映射） */
  accountType?: number | null;
  role?: string | null;
  countryName?: string | null;
  /** 逗号串 */
  tags?: string | null;
}

export interface ApplicableUserListResult {
  rows: ApplicableUserRow[];
  total: number;
  code?: number;
  msg?: string;
}

/** 币种对读取：兼容 `sCurrency` / `scurrency` 两种 JSON 命名 */
export function pickCurrencyPair(row: {
  sCurrency?: string | null;
  tCurrency?: string | null;
  scurrency?: string | null;
  tcurrency?: string | null;
}): { sCurrency: string; tCurrency: string } {
  const sCurrency = row.sCurrency ?? row.scurrency ?? '';
  const tCurrency = row.tCurrency ?? row.tcurrency ?? '';
  return { sCurrency: sCurrency || '', tCurrency: tCurrency || '' };
}

/** 后端数组字段归一：数字/字符串/undefined 统一成 string[] */
export function toIdList(value?: Array<string | number> | null): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

/** 逗号串 → string[]（`tags` 等旧字段是逗号串） */
export function csvToIds(value?: string | null): string[] {
  return value
    ? value
        .split(',')
        .map(part => part.trim())
        .filter(Boolean)
    : [];
}

/** 列表行 → 表单值（编辑回显；`applicableUserSettings` 缺失时保持空并由调用方提示） */
export function fromListItem(item: PersonalizedRateItem): PersonalizedRateFormValues {
  const pair = pickCurrencyPair(item);
  const settings = normalizeApplicableUserSettings(item.applicableUserSettings);
  return {
    ...EMPTY_PERSONALIZED_RATE_FORM,
    id: String(item.id ?? ''),
    exchangeRateId: String(item.exchangeRateId ?? ''),
    sCurrency: pair.sCurrency,
    tCurrency: pair.tCurrency,
    sort: item.sort === null || item.sort === undefined ? '' : String(item.sort),
    inRate: item.inRate === null || item.inRate === undefined ? '' : String(item.inRate),
    outRate: item.outRate === null || item.outRate === undefined ? '' : String(item.outRate),
    applicableUserSettings: {
      ...EMPTY_APPLICABLE_USER_SETTINGS,
      applicableTypes: toIdList(settings?.applicableTypes).filter(isApplicableType),
      roles: toIdList(settings?.roles),
      tags: toIdList(settings?.tags),
      countryId: settings?.countryId ?? '',
      userIds: toIdList(settings?.userIds),
      userSubIds: toIdList(settings?.userSubIds),
      agentSubIds: toIdList(settings?.agentSubIds),
    },
  };
}

export function isApplicableType(value: string): value is ApplicableType {
  return APPLICABLE_TYPE_OPTIONS.some(option => option.value === value);
}

/** 汇率输入约束：正数、最多 5 位小数（与输入归一化和后端 BigDecimal(10,5) 同口径） */
export const RATE_PATTERN = /^\d+(\.\d{1,5})?$/;
