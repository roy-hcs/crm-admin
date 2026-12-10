/**
 * 权限包管理 · 类型定义（P3a）
 *
 * 事实来源 = 旧 RuoYi 模板
 * `CRM/crm-admin/src/main/resources/templates/system/spreadPermPackage/{add,edit,spreadPermPackage}.html`
 * 与 `SpreadPermPackageController.java`。19 个表单字段一个不少，命名与旧页 `name=` 对齐，
 * 便于后端 `CrmSpreadPermPackage` / `CrmApplicableUserSettings` 直接绑定。
 * 详见 `crm-admin/docs/P3a-PAGE-PLAN.md` §5。
 */

/**
 * 适用用户名单模式（`crm_applicable_user_settings.applicable_mode`）：
 * 1-白名单（命中即适用）/ 2-黑名单（命中即排除）。
 * CAP-31975 起旧页新增该单选（此前为固定 hidden=1），历史 NULL 数据按白名单处理。
 */
export type ApplicableMode = 1 | 2;

/** 适用用户配置：对应旧页 `applicableUserSettings.*` 的 8 个子字段 */
export interface ApplicableUserSettingsForm {
  /** 1-白名单 / 2-黑名单，对应旧页 `applicableUserSettings.applicableMode` 单选 */
  applicableMode: ApplicableMode;
  /** 1 不限 / 2 角色 / 3 指定用户 / 4 用户下级 / 5 代理下级 / 6 国家地区 / 7 标签 */
  applicableTypes: string[];
  roles: string[];
  tags: string[];
  countryId: string;
  userIds: string[];
  userSubIds: string[];
  agentSubIds: string[];
}

/**
 * 后端 `CrmApplicableUserSettings` 的**线格式**（只读回显用）。
 * 与 `ApplicableUserSettingsForm` 的区别：后端字段是 `List<Integer>`/`List<String>`，
 * JSON 里是数组，元素可能是数字（适用类型）也可能是字符串（各种 id）；
 * 表单侧统一是 `string[]`，由 `fromListItem` 的 `toIdList` 归一。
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

/** 多语言条目：旧页 `.lang-name`(maxlength=50) / `.lang-remark`(maxlength=200) */
export interface PermPackageLanguageItem {
  language: string;
  name: string;
  remark: string;
}

/**
 * 旧页 `#form-spreadPermPackage-add` 的 19 个 `name=` 字段（含 1 个 hidden id）。
 * `nameLanguageList` 为旧页多语言弹窗收集后随表单提交的附加结构
 * （Controller `checkNameLanguageUnique(...getNameLanguageList())` 消费）。
 */
export interface PermPackageFormValues {
  id: string;
  name: string;
  code: string;
  remark: string;
  purpose: string;
  purposeDisabled: string;
  status: string;
  serverIds: string[];
  accountGroupIds: string[];
  lever: string;
  defaultRoleIds: string[];
  walletCurrency: string;
  applicableUserSettings: ApplicableUserSettingsForm;
  nameLanguageList: PermPackageLanguageItem[];
}

export const EMPTY_PERM_PACKAGE_FORM: PermPackageFormValues = {
  id: '',
  name: '',
  code: '',
  remark: '',
  purpose: '',
  purposeDisabled: '',
  status: '1',
  serverIds: [],
  accountGroupIds: [],
  lever: '',
  defaultRoleIds: [],
  walletCurrency: '',
  applicableUserSettings: {
    applicableMode: 1,
    applicableTypes: [],
    roles: [],
    tags: [],
    countryId: '',
    userIds: [],
    userSubIds: [],
    agentSubIds: [],
  },
  nameLanguageList: [],
};

/** 旧页列表行（`/list` 返回 RuoYi TableDataInfo） */
export interface PermPackageItem {
  id: number | string;
  name: string;
  code: string;
  remark?: string;
  /**
   * 1 启用 / 0 停用。
   * ⚠️ 后端 `CrmSpreadPermPackage.status` 是 `Integer`，JSON 里是**数字**；
   * 历史用例 fixture 写成字符串，所以两处都要用 `String(status)` 归一后比较
   * （见 PermPackagePage 的列渲染与启停）。类型保留双形态以免再次踩坑。
   */
  status?: number | string;
  purpose?: string;
  purposeDisabled?: string;
  serverIds?: string;
  accountGroupIds?: string;
  lever?: string;
  defaultRoleIds?: string;
  walletCurrency?: string;
  applicableUserCount?: number;
  /**
   * 适用用户设置（CAP-31975 补字段方案）。
   *
   * 旧页编辑由服务端 `selectById` 渲染该结构；REST `/list` 的
   * `selectCrmSpreadPermPackageVo` 只取主表字段，**当前不返回**。两条收口路径：
   * ① `/list` 行带上完整 `applicableUserSettings`（推荐，一次解决回显 + 保存清空）；
   * ② 只带 `applicableMode`（见下）—— **仅回显单选，保存仍会清空配置**。
   * 前端已同时兼容：本字段存在即整份回填；只有 `applicableMode` 时仅回填模式并走护栏。
   */
  applicableUserSettings?: ApplicableUserSettingsPayload;
  /**
   * 适用用户名单模式（1-白名单 / 2-黑名单），编辑弹窗回填用。
   *
   * ⚠️ 契约缺口（CAP-31975）：REST `/list` 不返回该值，也没有详情端点。
   * 缺失时按白名单（1）回填——与后端「NULL/无设置按白名单」口径一致，不伪造黑名单。
   * 后端把 `applicable_mode` 加进 `/list` 行或补详情端点后自动生效。
   */
  applicableMode?: number;
  createTime?: string;
}

/** RuoYi TableDataInfo：`apiFormPostCustom` 直接返回该结构 */
export interface PermPackageListResult {
  rows: PermPackageItem[];
  total: number;
  code?: number;
  msg?: string;
}

/** RuoYi AjaxResult：`apiFormPost` 返回该结构 */
export interface AjaxResult<T> {
  code: number;
  msg?: string;
  data?: T;
}

/** `/getServerAccountTypes` 返回 { [serverId]: 账号类型列表 } */
export type ServerAccountTypesResult = Record<string, unknown>;

/** `/applicableUserList` 行 */
export interface ApplicableUserItem {
  id?: number | string;
  userName?: string;
  nickName?: string;
  [key: string]: unknown;
}

export interface ApplicableUserListResult {
  rows: ApplicableUserItem[];
  total: number;
  code?: number;
  msg?: string;
}

export interface PermPackageListParams {
  pageNum: number;
  pageSize: number;
  name?: string;
  status?: string;
  orderByColumn?: string;
  isAsc?: string;
}

export type PermPackageDialogMode = 'add' | 'edit';
