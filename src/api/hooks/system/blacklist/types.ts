/**
 * 黑名单管理 · 类型定义
 *
 * 后端事实来源：`SysBlacklistController`（`/system/blacklist`）、`SysBlacklist` 实体、
 * `BlacklistTypeEnum` / `BlacklistMatchMethodEnum`（crm-common）与旧页
 * `templates/system/blacklist/{blacklist,add,edit,batch_import_dialog}.html`。
 *
 * 契约说明：列表 / 新增 / 编辑 / 删除 / 通用黑名单开关 / 批量导入 / 清理导入结果
 * 均已在 `src/test/contract/admin-paths.json` 登记，全部为真实后端接口，无 Mock。
 */

/** 黑名单条目（对齐 SysBlacklist 实体 + 列表回显字段） */
export interface BlacklistItem {
  id: number;
  /** 类型：1-邮箱 2-国家/地区 3-手机号段 4-IP/CIDR 5-证件号 6-姓名生日 7-银行卡 8-钱包地址 */
  btype: number;
  /** 名单值 */
  bvalue: string;
  /** 标准化值（后端按类型清洗生成） */
  standardValue?: string | null;
  /** 匹配方式：1-精确 2-自动 3-域名/子域名 4-号段 5-CIDR 6-IP范围 7-通配符 */
  matchMethod: number;
  /** 来源：1-手动 2-导入 */
  source?: number | null;
  reason?: string | null;
  /** 证件号类型的国家/地区 ID */
  country?: string | null;
  idType?: number | null;
  /** 钱包地址类型的币种（空表示全部币种） */
  currency?: string | null;
  /** 钱包地址类型的网络 */
  network?: string | null;
  updateBy?: string | null;
  updateTime?: string | null;
  /** 国家/地区类型（btype=2）的值回显名称 */
  bvalueName?: string | null;
  /** 证件号类型（btype=5）的国家名称回显 */
  countryName?: string | null;
}

/** POST /system/blacklist/list 入参 */
export interface BlacklistListParams {
  pageNum: number;
  pageSize: number;
  /** 关键词：匹配值 / 标准化值 / 原因 */
  keyword?: string;
  /** 类型筛选（空串表示全部） */
  btype?: string;
  /** 来源筛选（空串表示全部） */
  source?: string;
}

/** POST /system/blacklist/list 返回（TableDataInfo） */
export interface BlacklistListResult {
  rows: BlacklistItem[];
  total: number;
  code?: number;
  msg?: string;
}

/** POST /system/blacklist/add 入参（content 支持多值批量拆分） */
export interface BlacklistAddParams {
  btype: number;
  matchMethod: number;
  content: string;
  reason?: string;
  currency?: string;
  network?: string;
}

/** POST /system/blacklist/edit 入参 */
export interface BlacklistEditParams {
  id: number;
  btype: number;
  matchMethod: number;
  bvalue: string;
  standardValue?: string;
  reason?: string;
  currency?: string;
  network?: string;
}

/** POST /system/blacklist/importExcel 返回 data */
export interface BlacklistImportResult {
  successCount: number;
  errorCount: number;
  totalCount: number;
  errorDataId?: string | null;
}

/** GET /system/currency/getCurrencyNetworks 返回（AjaxResult） */
export interface CurrencyNetworksResult {
  code: number;
  msg?: string;
  data?: string[];
}

/** 命中日志条目（对齐 SysBlacklistHitLog 及列表联查用户字段） */
export interface BlacklistHitLogItem {
  id: number;
  /** 业务场景编码（CRM_REGISTER / KYC / WITHDRAW 等） */
  sceneCode: string;
  /** 命中类型：1-8，同黑名单 btype */
  btype: number;
  /** 命中值（国家/地区类型为 crm_country ID，展示用 countryName） */
  hitValue?: string | null;
  /** 命中的黑名单记录 ID */
  blacklistId?: number | null;
  /** 网络（钱包地址类型） */
  network?: string | null;
  /** 币种（钱包地址类型，空代表全部币种） */
  currency?: string | null;
  /** 关联用户 ID */
  userId?: string | null;
  /** 命中来源：1-黑名单列表 2-通用黑名单 */
  hitSource?: number | null;
  operIp?: string | null;
  operLocation?: string | null;
  browser?: string | null;
  os?: string | null;
  /** 命中时间（yyyy-MM-dd HH:mm:ss） */
  hitTime?: string | null;
  /** 关联用户姓（crm_user 联查） */
  lastName?: string | null;
  /** 关联用户名（crm_user 联查） */
  name?: string | null;
  /** 关联用户展示 ID（crm_user 联查） */
  showId?: string | null;
  /** 国家/地区名称（btype=2 时由 hitValue 解析） */
  countryName?: string | null;
}

/** 命中日志筛选条件（列表 / 统计 / 导出共用） */
export interface BlacklistHitLogFilterParams {
  keyword?: string;
  btype?: string;
  sceneCode?: string;
  hitSource?: string;
}

/** POST /system/blacklist/hitLog/list 入参 */
export interface BlacklistHitLogListParams extends BlacklistHitLogFilterParams {
  pageNum: number;
  pageSize: number;
}

/** POST /system/blacklist/hitLog/list 返回（TableDataInfo） */
export interface BlacklistHitLogListResult {
  rows: BlacklistHitLogItem[];
  total: number;
  code?: number;
  msg?: string;
}

/** POST /system/blacklist/hitLog/stats 返回 data */
export interface BlacklistHitLogStats {
  /** 命中总数（当前筛选条件） */
  total: number;
  /** 按业务场景编码统计的命中数 */
  byScene: Record<string, number>;
}

/** 业务拦截范围配置（对齐 SysBlacklistBizScope；英文环境后端已用 *_en 覆盖展示字段） */
export interface BlacklistBizScopeItem {
  id: number;
  /** 拦截环节编码（业务判定唯一标识） */
  sceneCode: string;
  /** 拦截环节名称 */
  sceneName: string;
  sceneNameEn?: string | null;
  /** 拦截环节描述 */
  sceneDesc?: string | null;
  sceneDescEn?: string | null;
  /** 识别名单徽标文案 */
  listBadge?: string | null;
  listBadgeEn?: string | null;
  /** 覆盖说明（展示用） */
  coverage?: string | null;
  coverageEn?: string | null;
  /** 覆盖的名单类型编码，逗号分隔（拦截判定用） */
  btypes?: string | null;
  /** 开关：1-开启 0-关闭 */
  status: number;
  sortNo?: number | null;
  updateBy?: string | null;
  updateTime?: string | null;
}
