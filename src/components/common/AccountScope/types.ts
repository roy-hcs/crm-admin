/**
 * 账户范围（Account Scope）共用类型定义
 *
 * 老项目字段：accounts / drirectFlag / scopeUserIds / scopeSelfIds /
 * scopeExcludeIds / scopeMode / scopeIncludeSelf。
 * 这里把这些参数收敛成一个受控组件的值对象，页面侧通过
 * toAccountScopeRequest() 还原成后端需要的扁平参数。
 *
 * 后端依据：xbroker-crm-service
 * - crm-common/.../vo/AccountScopeQuery.java（scopeMode / rootIds / selfIds / excludeIds）
 * - crm-system/.../CrmUserScopeServiceImpl.java（解析优先级、统计口径）
 * - crm-admin/.../CrmUserController.java（scopeTreeNodes / scopeNodes / scopeSummary / scopeSearch）
 */

/**
 * 范围口径 scopeMode，取值与后端 AccountScopeQuery.MODE_UMBRELLA / MODE_DIRECT_CUSTOMER /
 * MODE_DIRECT_AGENT 完全一致。它是独立于「勾选决定」的统计口径，不是勾选方式。
 */
export const SCOPE_MODE = {
  UMBRELLA: 'a', // 全部伞下
  DIRECT_CUSTOMER: 'd', // 仅直属客户
  DIRECT_AGENT: 's', // 仅直属下级代理本人
} as const;

export type ScopeMode = (typeof SCOPE_MODE)[keyof typeof SCOPE_MODE];

/**
 * 勾选决定：只决定把节点 ID 写进哪一个列表，与 scopeMode 是两个独立维度。
 * r=勾选范围 -> scopeUserIds；p=仅本人 -> scopeSelfIds；x=排除 -> scopeExcludeIds。
 */
export type ScopeDecision = 'include' | 'self' | 'exclude';

/** 快捷范围：a=伞下所有，d=直客（与老项目 drirectFlag 一致） */
export type DirectFlag = '' | 'a' | 'd';

/** 代理搜索下拉项 */
export interface ScopeAgentOption {
  value: string;
  label: string;
}

/** 高级搜索树节点（老项目 ScopeUserNode） */
export interface ScopeUserNode {
  id: string;
  /** 姓：后端 ScopeUserNode.getUserName() 按 lastName + " " + name 展示 */
  lastName?: string;
  name: string;
  showId?: string;
  email?: string;
  inviter?: string;
  inviterChain?: string;
  level?: number;
  levelName?: string;
  hasChildren?: boolean;
  /** 后端若直接返回整棵树，子节点放在这里 */
  children?: ScopeUserNode[];
  /** 1=客户，2/3/4=代理 */
  accountType?: number | string;
}

/** 弹框顶部统计（后端 CrmUserController.scopeSummary 返回 userCount / dealAccountCount） */
export interface ScopeSummary {
  userCount: number;
  dealAccountCount: number;
}

/** 弹框配置：由 GET /system/crmUser/accountScopeAdvancedDefault 提供 */
export interface ScopeConfig {
  includeSelfDefault: boolean;
  maxRoots: number;
}

/**
 * 接口未就绪 / 请求失败时的兜底值：CrmUserController.accountScopeAdvanced 中
 * includeSelfDefault = !"0".equals(adminIncludeSelf)（未配置为 true），
 * ICrmUserScopeService.MAX_ROOTS = 50。
 */
export const DEFAULT_SCOPE_CONFIG: ScopeConfig = {
  includeSelfDefault: true,
  maxRoots: 50,
};

/** 账户范围组件的受控值 */
export interface AccountScopeValue {
  /** 代理 CRM 用户 ID（对应列表页顶层 accounts） */
  accounts: string;
  /** 代理展示名，仅用于组件回显；后端不接收 params[accounts] */
  accountLabel: string;
  drirectFlag: DirectFlag;
  /** 勾选范围（决定 r）的节点 ID */
  scopeUserIds: string[];
  /** 仅本人（决定 p）的节点 ID */
  scopeSelfIds: string[];
  /** 排除（决定 x）的节点 ID */
  scopeExcludeIds: string[];
  scopeMode: ScopeMode | '';
  scopeIncludeSelf: boolean;
}

export const EMPTY_ACCOUNT_SCOPE: AccountScopeValue = {
  accounts: '',
  accountLabel: '',
  drirectFlag: 'a',
  scopeUserIds: [],
  scopeSelfIds: [],
  scopeExcludeIds: [],
  scopeMode: SCOPE_MODE.UMBRELLA,
  scopeIncludeSelf: DEFAULT_SCOPE_CONFIG.includeSelfDefault,
};

/** 后端 ScopeUserNode.getUserName()：lastName + 空格 + name */
export function getScopeNodeDisplayName(node: Pick<ScopeUserNode, 'lastName' | 'name'>): string {
  return `${node.lastName ?? ''}${node.lastName && node.name ? ' ' : ''}${node.name ?? ''}`.trim();
}

/** 1=客户，2/3/4=代理；与后端 ScopeUserNode.isAgent() 一致 */
export function isAgentNode(node: Pick<ScopeUserNode, 'accountType'>): boolean {
  const type = Number(node.accountType);
  return type >= 2 && type <= 4;
}

/** 提交给列表/报表接口的参数形状（accounts 在顶层，其余在 params 里） */
export interface AccountScopeRequestFields {
  accounts: string;
  params: {
    drirectFlag: DirectFlag;
    scopeUserIds: string;
    scopeSelfIds: string;
    scopeExcludeIds: string;
    scopeMode: ScopeMode | '';
    scopeIncludeSelf: string;
  };
}

export type ScopeIdField = 'scopeUserIds' | 'scopeSelfIds' | 'scopeExcludeIds';

export const decisionToField = (decision: ScopeDecision): ScopeIdField => {
  switch (decision) {
    case 'self':
      return 'scopeSelfIds';
    case 'exclude':
      return 'scopeExcludeIds';
    default:
      return 'scopeUserIds';
  }
};

/**
 * 值对象 → 后端参数。
 *
 * 后端 doResolveAccountScopeWithCriteria 明确「高级搜索优先，其次 accounts + drirectFlag」，
 * 所以高级勾选生效时不再提交快捷参数，避免老页面 disable 快捷控件的语义丢失。
 * ID 列表按后端 splitIds 约定逗号拼接；空列表交给后端返回 null（不过滤）。
 */
export function toAccountScopeRequest(value: AccountScopeValue): AccountScopeRequestFields {
  const advanced = hasAdvancedScope(value);
  return {
    accounts: advanced ? '' : value.accounts,
    params: {
      drirectFlag: advanced ? '' : value.drirectFlag,
      scopeUserIds: value.scopeUserIds.join(','),
      scopeSelfIds: value.scopeSelfIds.join(','),
      scopeExcludeIds: value.scopeExcludeIds.join(','),
      scopeMode: advanced ? value.scopeMode || SCOPE_MODE.UMBRELLA : '',
      scopeIncludeSelf: advanced ? (value.scopeIncludeSelf ? '1' : '0') : '',
    },
  };
}

/**
 * 是否设置了高级范围。后端 AccountScopeQuery.fromParams 只看 scopeUserIds / scopeSelfIds，
 * 只有排除列表时等同于没设置；scopeMode 单独存在也不构成范围。
 */
export function hasAdvancedScope(value: AccountScopeValue): boolean {
  return value.scopeUserIds.length > 0 || value.scopeSelfIds.length > 0;
}

/** 是否设置了任意账户范围（含代理 / 快捷范围） */
export function hasAccountScope(value: AccountScopeValue): boolean {
  return Boolean(value.accounts) || hasAdvancedScope(value);
}
