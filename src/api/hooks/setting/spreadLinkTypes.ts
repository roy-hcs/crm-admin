/**
 * 推广链接（平台/个人）· 类型定义（P3c）
 *
 * 事实来源 = `CRM/crm-common/.../domain/SpreadLink.java`（43 字段，此处只取页面消费子集，
 * 字段名与后端实体一致）+ `SpreadLinkController.java` 与旧模板
 * `templates/system/spreadLink/*.html`、`templates/system/crmUserSpread/manage_spread.html`。
 *
 * 枚举口径（与旧页 i18n 对齐，取值见 zh.json spreadLinkPage）：
 * - belongType：'0' 平台链接 / '1' 个人链接（列表双 tab）
 * - linkType：1 直客注册邀请 / 2 代理注册邀请
 * - visibleRange：1 所有用户 / 2 指定角色 / 3 指定用户 / 4 指定用户-下级
 * - useableRange：1 所有用户 / 2 同可见范围
 */

/** 推广链接行（SpreadLink 实体子集） */
export interface SpreadLinkItem {
  id: string;
  linkName: string;
  spreadCode: string;
  /** 1 直客注册邀请 / 2 代理注册邀请 */
  linkType: number | null;
  /** '0' 平台链接 / '1' 个人链接 */
  belongType: string;
  /** 完整链接地址（后端拼装） */
  linkAddr: string;
  channel: string;
  sort: number | null;
  /** 个人链接归属人 crm_user id；平台链接为空 */
  userId: string | null;
  userName: string | null;
  showId: string | null;
  visibleRange: number | null;
  useableRange: number | null;
  /** 账号范围（客户关系链）用户 id 串，后端 params.accounts */
  accounts: string | null;
  accountGroup: string | null;
  defaultRole: number | null;
  serverId: string | null;
  /** 平台直客/代理链接的杠杆串 */
  lever: string | null;
  platformWeb: string | null;
  /** 指定用户 id 串（visibleRange=3） */
  userIds: string | null;
  /** 指定角色 id 串（visibleRange=2） */
  roles: string | null;
  rebateLevel: string | null;
  /** 多语言名称集合串（nameLanguageListStr），回显细节走 detail 端点 */
  nameLanguageListStr: string | null;
  /** 钱包币种串 */
  currencyListStr: string | null;
  createByName: string | null;
  createTime: string | null;
  modifyTime: string | null;
}

/** POST /system/spreadLink/list 入参（RuoYi startPage + params map 绑定） */
export interface SpreadLinkListParams {
  pageNum: number;
  pageSize: number;
  /** '0' 平台链接 tab / '1' 个人链接 tab */
  belongType: string;
  linkName?: string;
  /** 后端 params[spreadCode] */
  spreadCode?: string;
  channel?: string;
  /** '1'/'2'，空 = 全部 */
  linkType?: string;
  /** 个人 tab：归属人 */
  userId?: string;
  /** 个人 tab：账号范围（客户关系链）用户 id，后端 params[accounts] */
  accounts?: string;
  /** 'd' 仅直客 / 'a' 伞下所有，后端 params[drirectFlag] */
  drirectFlag?: string;
}

/** TableDataInfo 形状 */
export interface SpreadLinkListResult {
  rows: SpreadLinkItem[];
  total: number;
}

/**
 * 编辑回显详情 —— P3c REQ-3（GET /system/spreadLink/detail/{id}）。
 * 端点未落地前 detail 相关 hook 不接线；形状以需求包约定为准。
 */
export interface SpreadLinkDetail {
  spreadLink: SpreadLinkItem;
  /** 已选钱包币种缩写 */
  selectedCurrencies: string[];
  /** 个人链接已选开户资源（服务器/账号类型/杠杆） */
  leverList: SpreadLinkLeverItem[];
  /** 归属人展示文本 "userName (showId)" */
  ownerText: string | null;
  ownerShowId: string | null;
}

/** 个人链接开户资源（SpreadLinkLever） */
export interface SpreadLinkLeverItem {
  id: string;
  linkId: string;
  serverId: string;
  accountType: string;
  lever: string;
}

/**
 * 服务器 → 账号类型联动（GET /system/spreadLink/getServerAccountTypes 响应）。
 * ⚠️ 与 SpreadPermPackageController 的同名端点响应形状不同（那边是扁平列表），
 * 这边按 serverId 分桶且带 typeList（含预设杠杆 lever），以本 Controller 实现为准。
 */
export interface SpreadServerAccountTypeInfo {
  serverId: string;
  serverName: string;
  serviceType: number;
  typeList: {
    associationId: string;
    typeId: string;
    typeName: string;
    /** 该账号类型的预设杠杆（如 "100" 表示 1:100），C-M3-04 收敛数据源 */
    lever: string[];
  }[];
}

export type ServerAccountTypesResult = Record<string, SpreadServerAccountTypeInfo>;

/**
 * 归属人授权资源（GET /system/spreadLink/getOwnerAuthorizedResources）。
 * 语义：归属人命中已启用权限包的资源并集；超出范围的选择**不阻止保存**，
 * 仅前端警示提示（旧页浅黄 warn，C-M5-01 口径）。
 * accountTypeKeys 元素形态 = "serverId:typeId"。
 */
export interface OwnerAuthorizedResources {
  serverIds: string[];
  accountTypeKeys: string[];
  lever: string[];
  accountGroupIds: string[];
  roleIds: string[];
  walletCurrencies: string[];
}

/** 域名配置（SpreadLinkConfig，P3c REQ-1） */
export interface SpreadLinkConfigItem {
  id: string;
  /** 1 直客 / 2 代理 */
  linkType: number;
  linkAddr: string;
}

/** 客户详情推广 tab：权限包绑定行（crmUserSpread/permPackage/bound，service selectBoundPackagesForUser） */
export type BoundPermPackageItem = {
  id: string;
  code: string;
  name: string;
  status: number;
  /** 该包是否通过指定用户直接绑定（规则命中的包无法在此解绑） */
  direct_bind: boolean;
  bind_operator: string | null;
  bind_time: string | null;
  /**
   * 名单模式（1-白名单 / 2-黑名单），CAP-31975 起随行返回（`applicable_mode` 蛇形键，
   * 因为该端点返回 `List<Map<String,Object>>` 而非实体）。黑名单下「指定用户」是排除名单，
   * 在此解绑等于放开权限、与按钮语义相反 → 前端不渲染解绑入口。
   * 缺省/缺字段按白名单处理（与后端 `getOrDefault(..., 1)` 一致）。
   */
  applicable_mode?: number;
};

/** 管理弹窗搜索结果行（crmUserSpread/permPackage/search，CrmSpreadPermPackage 摘要） */
export interface CrmSpreadPermPackageLite {
  id: string;
  name: string;
  code: string;
  /** 1 启用 / 0 禁用（search 端点已按启用过滤，展示用） */
  status: number | string;
  /**
   * 名单模式（1-白名单 / 2-黑名单）。该端点返回 `CrmSpreadPermPackage` 实体，
   * 控制器在 CAP-31975 中补 `setApplicableMode(...)`，序列化为驼峰键。
   * 黑名单包不开放快捷分配（追加进「指定用户」等于加入排除名单）。
   * 缺省按白名单处理。
   */
  applicableMode?: number;
}

/** 客户详情推广 tab：链接行（oneUserSpreadInfo/list，CrmUserSpreadController#toRows 的键集） */
export type UserSpreadLinkRow = {
  id: string;
  linkName: string;
  spreadCode: string;
  linkType: number | null;
  belongType: string;
  /** 完整链接（复制链接操作用） */
  url: string;
  /** 注册数 */
  userCount: number;
  /** 开户数 */
  accountCount: number;
  /** 入金数 */
  depositCount: number;
};

/** 客户详情推广 tab 权限明细聚合（P3c REQ-6，端点后端待补） */
export interface SpreadAggregateDetail {
  permPackages: { id: string; code: string; name: string; status: number }[];
  permPackageCount: number;
  permValidCount: number;
  /** 可用权限计数 = 账号类型键数 + 杠杆数 + 其他权限数（C-M6-02 对账口径） */
  permItemCount: number;
  categoryCount: number;
  accountTypeKeyCount: number;
  permAgg: {
    servers: {
      serverId: string;
      serverName: string;
      serviceTypeLabel: string;
      servicePropertyLabel: string;
      typeCount: number;
      typeNames: string[];
    }[];
    leverList: string[];
    accountGroupNames: string[];
    roleNames: string[];
    linkTypeNames: string[];
    promotionActionNames: string[];
    otherPermCount: number;
  };
}
