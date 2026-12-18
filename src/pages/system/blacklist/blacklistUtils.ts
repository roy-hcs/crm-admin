/**
 * 黑名单管理 · 前端纯函数工具
 *
 * 规则与后端 `BlacklistTypeEnum` / `BlacklistStandardizeUtil` 及旧页
 * `templates/system/blacklist/{add,edit,blacklist}.html` 保持一致：
 * - 类型与可选匹配方式（首项为默认）；
 * - 批量内容拆分（换行 / 中英文逗号 / 分号，去空去重）；
 * - 标准化预览（后端为准，前端仅做实时展示）；
 * - 钱包地址格式、手机号格式校验。
 */

/** 名单类型编码（1-8） */
export const BLACKLIST_TYPE_CODES = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/** 匹配方式编码（1-7） */
export const BLACKLIST_MATCH_METHOD_CODES = [1, 2, 3, 4, 5, 6, 7] as const;

/** 来源编码（1-手动 2-导入） */
export const BLACKLIST_SOURCE_CODES = [1, 2] as const;

/** 筛选下拉「全部」哨兵值（Radix Select 不允许空字符串选项） */
export const BLACKLIST_FILTER_ALL = 'all';

/** 黑名单列表筛选值 */
export type BlacklistFilterValues = {
  keyword: string;
  btype: string;
  source: string;
};

/** 黑名单列表默认筛选值 */
export const EMPTY_BLACKLIST_FILTER: BlacklistFilterValues = {
  keyword: '',
  btype: BLACKLIST_FILTER_ALL,
  source: BLACKLIST_FILTER_ALL,
};

/** 命中日志业务场景编码（顺序与旧页统计卡片一致） */
export const BLACKLIST_HIT_SCENE_CODES = [
  'CRM_REGISTER',
  'CRM_LOGIN',
  'PROXY_APPLICATION',
  'KYC',
  'REAL_ACCOUNT_OPEN',
  'ADD_RECEIVING',
  'EDIT_RECEIVING',
  'WITHDRAW',
  'BACKEND_LOGIN',
] as const;

/** 命中来源编码（1-黑名单列表 2-通用黑名单） */
export const BLACKLIST_HIT_SOURCE_CODES = [1, 2] as const;

/** 命中日志筛选值 */
export type BlacklistHitLogFilterValues = {
  keyword: string;
  btype: string;
  sceneCode: string;
  hitSource: string;
};

/** 命中日志默认筛选值 */
export const EMPTY_BLACKLIST_HIT_LOG_FILTER: BlacklistHitLogFilterValues = {
  keyword: '',
  btype: BLACKLIST_FILTER_ALL,
  sceneCode: BLACKLIST_FILTER_ALL,
  hitSource: BLACKLIST_FILTER_ALL,
};

/** 各名单类型允许的匹配方式（首项为默认），对齐 BlacklistTypeEnum */
export const BLACKLIST_TYPE_METHODS: Record<number, number[]> = {
  1: [2, 1, 3],
  2: [1],
  3: [2, 1, 4],
  4: [2, 1, 5, 6, 7],
  5: [1],
  6: [1],
  7: [1],
  8: [1],
};

/** 全部网络候选（「全部币种」时展示），对齐旧页 ALL_NETWORKS */
export const BLACKLIST_ALL_NETWORKS = [
  'TRC20',
  'ERC20',
  'OMNI',
  'P2SH',
  'P2PKH',
  'BECH32',
  'BEP20',
];

/** 各网络钱包地址格式正则（未列出的网络不做格式校验），对齐旧页 NETWORK_REGEX */
const NETWORK_REGEX: Record<string, RegExp> = {
  TRC20: /^T[1-9A-HJ-NP-Za-km-z]{33}$/,
  ERC20: /^0x[a-fA-F0-9]{40}$/,
  BEP20: /^0x[a-fA-F0-9]{40}$/,
  BSC: /^0x[a-fA-F0-9]{40}$/,
  'BSC/BEP20': /^0x[a-fA-F0-9]{40}$/,
  Polygon: /^0x[a-fA-F0-9]{40}$/,
  Arbitrum: /^0x[a-fA-F0-9]{40}$/,
  Optimism: /^0x[a-fA-F0-9]{40}$/,
  BTC: /^(?:[13][1-9A-HJ-NP-Za-km-z]{25,34}|bc1q[ac-hj-np-z02-9]{11,71}|bc1p[ac-hj-np-z02-9]{58})$/,
  Aptos: /^0x[a-fA-F0-9]{1,64}$/,
  OMNI: /(^3[a-km-zA-HJ-NP-Z1-9]{25,34}$)|(^1[a-km-zA-HJ-NP-Z1-9]{25,34}$)/,
  P2SH: /^3[a-km-zA-HJ-NP-Z1-9]{25,34}$/,
  P2PKH: /^1[a-km-zA-HJ-NP-Z1-9]{25,34}$/,
  BECH32:
    /^(?:[13][1-9A-HJ-NP-Za-km-z]{25,34}|bc1q[ac-hj-np-z02-9]{11,71}|bc1p[ac-hj-np-z02-9]{58})$/,
};

/** 手机号正文：国际区号 + 数字（+ 可省略） */
const PHONE_BODY_REGEX = /^\+?[0-9]+$/;

/**
 * 拆分批量录入内容：与后端 parseContent 一致，按换行、中英文逗号、分号拆分，
 * 去空并保持首次出现顺序去重。
 */
export function splitBlacklistContent(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const result: string[] = [];
  const seen = new Set<string>();
  raw.split(/[\n,，;；]+/).forEach(part => {
    const value = part.trim();
    if (value && !seen.has(value)) {
      seen.add(value);
      result.push(value);
    }
  });
  return result;
}

/**
 * 标准化预览（后端为准）：对齐 BlacklistStandardizeUtil.standardize。
 * btype 未知时仅去除空白字符。
 */
export function standardizeBlacklistValue(
  btype: number | string | null | undefined,
  raw: string | null | undefined,
): string {
  if (raw == null) return '';
  const s = String(raw);
  const noWs = s.replace(/[\s\u3000]+/g, '');
  switch (Number(btype)) {
    case 1:
      return noWs.toLowerCase();
    case 2:
      return noWs.toUpperCase();
    case 3:
      return s.replace(/[^0-9+]/g, '');
    case 4:
      return noWs;
    case 5:
      return noWs.toUpperCase();
    case 6: {
      const t = s.trim();
      const m = t.match(/(\d{8})\s*$/);
      let name = t;
      let birthday: string | null = null;
      if (m) {
        birthday = m[1];
        name = t.substring(0, m.index);
      }
      name = name.replace(/[\s\u3000]+/g, '').toUpperCase();
      return birthday ? `${name}/${birthday}` : name;
    }
    case 7:
    case 8:
      return noWs.toLowerCase();
    default:
      return noWs;
  }
}

/** 手机号格式错误类型（返回 i18n key 后缀；格式正确返回 null） */
export type PhoneFormatErrorKey = 'phoneStarOnlySegment' | 'phoneStarTail' | 'phoneFormat';

/**
 * 手机号格式校验：号段匹配（自动匹配 2 / 号段匹配 4）允许单个 * 结尾，
 * * 不允许出现在中间；其余匹配方式不允许 *。
 */
export function getPhoneFormatError(
  matchMethod: number | string | null | undefined,
  value: string | null | undefined,
): PhoneFormatErrorKey | null {
  const v = String(value ?? '').replace(/[\s\u3000]+/g, '');
  if (!v) return null;
  const method = String(matchMethod ?? '');
  const segment = method === '2' || method === '4';
  const star = v.indexOf('*');
  if (star >= 0) {
    if (!segment) return 'phoneStarOnlySegment';
    if (star !== v.length - 1) return 'phoneStarTail';
  }
  const body = star >= 0 ? v.substring(0, star) : v;
  if (!PHONE_BODY_REGEX.test(body)) return 'phoneFormat';
  return null;
}

/** 单个钱包地址是否与所选网络格式不符（未知网络 / 空值不判错） */
export function isWalletAddressValid(
  network: string | null | undefined,
  value: string | null | undefined,
): boolean {
  const re = network ? NETWORK_REGEX[network] : undefined;
  const v = (value ?? '').trim();
  if (!re || !v) return true;
  return re.test(v);
}

/** 返回与所选网络格式不符的钱包地址列表 */
export function getInvalidWalletAddresses(
  network: string | null | undefined,
  values: string[],
): string[] {
  const re = network ? NETWORK_REGEX[network] : undefined;
  if (!re) return [];
  return values.filter(v => !re.test(v));
}

/** 返回手机号格式不正确的值列表 */
export function getInvalidPhones(
  matchMethod: number | string | null | undefined,
  values: string[],
): string[] {
  return values.filter(v => getPhoneFormatError(matchMethod, v) !== null);
}
