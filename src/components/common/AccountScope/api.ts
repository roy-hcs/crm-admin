/// <reference types="vite/client" />
/**
 * 账户范围接口层
 *
 * 对接的管理端端点（后端代码已核实，见 xbroker-crm-service）：
 * - GET  /system/crmUser/accountScopeAdvancedDefault 弹框默认配置（includeSelfDefault / maxRoots）
 * - POST /system/crmUser/listBase        代理下拉（params.fiveCons 搜索）
 * - POST /system/crmUser/scopeTreeNodes  弹框树数据：根节点 + 懒加载直属下级
 * - POST /system/crmUser/scopeNodes      按 id 回显节点
 * - POST /system/crmUser/scopeSearch     按姓名 / ID / 邮箱搜索
 * - POST /system/crmUser/scopeSummary    弹框顶部统计，返回 {userCount, dealAccountCount}
 *
 * 这些接口在 CrmUserController 中直接 @ResponseBody 返回裸数组/Map，没有 AjaxResult 包装；
 * normalizeList/normalizeObject 仅用于兼容其它部署形态。
 *
 * 默认调用真实接口；需要离线/本地假数据时设置 VITE_USE_MOCK_ACCOUNT_SCOPE=true。
 */
import { apiFormPostCustom, apiGetCustom } from '@/api/client';
import {
  type AccountScopeValue,
  type ScopeAgentOption,
  type ScopeConfig,
  type ScopeSummary,
  type ScopeUserNode,
  DEFAULT_SCOPE_CONFIG,
  getScopeNodeDisplayName,
  toAccountScopeRequest,
} from './types';

const USE_MOCK = import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_ACCOUNT_SCOPE === 'true';

const MOCK_DELAY_MS = 120;

function withMockDelay<T>(data: T): Promise<T> {
  // 返回副本，避免调用方修改 mock 常量
  const clone = JSON.parse(JSON.stringify(data)) as T;
  return new Promise(resolve => window.setTimeout(() => resolve(clone), MOCK_DELAY_MS));
}

/** 后端可能返回裸数组、AjaxResult.data 或 TableDataInfo.rows，这里统一拆包 */
function normalizeList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === 'object') {
    const value = payload as {
      data?: unknown;
      rows?: unknown;
    };
    if (Array.isArray(value.data)) return value.data as T[];
    if (Array.isArray(value.rows)) return value.rows as T[];
    if (value.data && typeof value.data === 'object') {
      const inner = value.data as { rows?: unknown };
      if (Array.isArray(inner.rows)) return inner.rows as T[];
    }
  }
  return [];
}

function normalizeObject<T>(payload: T | { data?: T } | null | undefined): T | null {
  if (!payload) return null;
  if (typeof payload === 'object' && payload !== null && 'data' in payload) {
    const inner = (payload as { data?: T }).data;
    if (inner) return inner;
  }
  return payload as T;
}

/** 兼容裸 Map 与 AjaxResult.data 两种返回形态；字段缺失时返回 null，由调用方回退默认值 */
function normalizeScopeConfig(payload: unknown): ScopeConfig | null {
  if (!payload || typeof payload !== 'object') return null;
  const wrapper = payload as {
    data?: unknown;
    includeSelfDefault?: unknown;
    maxRoots?: unknown;
  };
  const source =
    wrapper.data && typeof wrapper.data === 'object'
      ? (wrapper.data as Record<string, unknown>)
      : wrapper;
  const includeSelfDefault = source.includeSelfDefault;
  const maxRoots = Number(source.maxRoots);
  if (typeof includeSelfDefault !== 'boolean' || !Number.isFinite(maxRoots) || maxRoots <= 0) {
    return null;
  }
  return { includeSelfDefault, maxRoots: Math.floor(maxRoots) };
}

// ---------------------------------------------------------------------------
// Mock 数据：仅用于本地开发，字段与 ScopeUserNode 对齐
// ---------------------------------------------------------------------------

const MOCK_ROOTS: ScopeUserNode[] = [
  {
    id: '1001',
    lastName: '环宇',
    name: '国际',
    showId: 'A1001',
    email: 'global@example.com',
    level: 1,
    levelName: '一级代理',
    accountType: 2,
    hasChildren: true,
  },
  {
    id: '1002',
    lastName: '启航',
    name: '资本',
    showId: 'A1002',
    email: 'qihang@example.com',
    level: 1,
    levelName: '一级代理',
    accountType: 3,
    hasChildren: true,
  },
  {
    id: '1003',
    lastName: '星辰',
    name: '金融',
    showId: 'A1003',
    email: 'star@example.com',
    level: 1,
    levelName: '一级代理',
    accountType: 4,
    hasChildren: true,
  },
];

const MOCK_CHILDREN: Record<string, ScopeUserNode[]> = {
  '1001': [
    {
      id: '2001',
      lastName: '环宇国际',
      name: '直属客户组',
      showId: 'C2001',
      inviter: '1001',
      inviterChain: '1001,2001',
      level: 2,
      accountType: 1,
      hasChildren: true,
    },
    {
      id: '2002',
      name: '环宇国际 - 直客组',
      showId: 'C2002',
      inviter: '1001',
      inviterChain: '1001,2002',
      level: 2,
      accountType: 1,
      hasChildren: false,
    },
  ],
  '1002': [
    {
      id: '2003',
      name: '启航资本 - 直属客户组',
      showId: 'C2003',
      inviter: '1002',
      inviterChain: '1002,2003',
      level: 2,
      accountType: 1,
      hasChildren: false,
    },
  ],
  '1003': [
    {
      id: '2004',
      name: '星辰金融 - 二级代理',
      showId: 'C2004',
      inviter: '1003',
      inviterChain: '1003,2004',
      level: 2,
      accountType: 2,
      hasChildren: false,
    },
  ],
  '2001': [
    {
      id: '3001',
      name: '环宇国际 - 终端客户 A',
      showId: 'U3001',
      inviter: '2001',
      inviterChain: '1001,2001,3001',
      level: 3,
      accountType: 1,
      hasChildren: false,
    },
  ],
};

const MOCK_ALL_NODES: ScopeUserNode[] = [...MOCK_ROOTS, ...Object.values(MOCK_CHILDREN).flat()];

const mockSummary = (value: AccountScopeValue): ScopeSummary => {
  const selectedIds = new Set([...value.scopeUserIds, ...value.scopeSelfIds]);
  const excludedIds = new Set(value.scopeExcludeIds);
  const nodes = MOCK_ALL_NODES.filter(
    node => selectedIds.has(node.id) && !excludedIds.has(node.id),
  );
  return {
    userCount: nodes.length,
    dealAccountCount: nodes.length * 3,
  };
};

// ---------------------------------------------------------------------------
// 接口
// ---------------------------------------------------------------------------

/** 弹框默认配置；接口未就绪或返回异常时回退后端默认值，避免弹框不可用 */
export async function getAccountScopeAdvancedDefault(): Promise<ScopeConfig> {
  if (USE_MOCK) {
    return withMockDelay({ ...DEFAULT_SCOPE_CONFIG });
  }
  try {
    const res = await apiGetCustom<ScopeConfig | { data?: ScopeConfig }>(
      '/system/crmUser/accountScopeAdvancedDefault',
    );
    return normalizeScopeConfig(res) ?? { ...DEFAULT_SCOPE_CONFIG };
  } catch {
    return { ...DEFAULT_SCOPE_CONFIG };
  }
}

export interface ScopeAgentSearchParams {
  keyword?: string;
  pageNum: number;
  pageSize: number;
}

/** /system/crmUser/listBase 返回的用户行（只取下拉展示需要的字段） */
interface ScopeAgentRow {
  id?: string;
  lastName?: string;
  name?: string;
  showId?: string;
  email?: string;
}

/** 代理下拉：与仓内其它用户搜索一致，走 /system/crmUser/listBase + params.fiveCons */
export async function searchScopeAgents(
  params: ScopeAgentSearchParams,
): Promise<{ rows: ScopeAgentOption[]; total: number }> {
  if (USE_MOCK) {
    const keyword = (params.keyword ?? '').trim().toLowerCase();
    const rows = MOCK_ROOTS.filter(
      node =>
        !keyword ||
        getScopeNodeDisplayName(node).toLowerCase().includes(keyword) ||
        (node.showId ?? '').toLowerCase().includes(keyword) ||
        (node.email ?? '').toLowerCase().includes(keyword),
    ).map(node => ({
      value: node.id,
      label: `${getScopeNodeDisplayName(node)} (${node.showId ?? node.id})`,
    }));
    return withMockDelay({ rows, total: rows.length });
  }

  const res = await apiFormPostCustom<{
    rows?: ScopeAgentRow[];
    total?: string | number;
    data?: { rows?: ScopeAgentRow[]; total?: string | number };
  }>('/system/crmUser/listBase', {
    origin: 0,
    pageNum: params.pageNum,
    pageSize: params.pageSize,
    params: { fiveCons: params.keyword ?? '' },
  });

  const payload = res.data ?? res;
  const rows = (payload.rows ?? []).map(item => ({
    value: String(item.id ?? ''),
    label: `${item.lastName ?? ''}${item.name ?? ''} (${item.showId ?? item.id ?? ''})`,
  }));
  return { rows: rows.filter(item => item.value), total: Number(payload.total ?? rows.length) };
}

/** 高级搜索：查询直属下级；parentId 为空时返回角色可见的根用户 */
export async function getScopeTreeNodes(parentId: string): Promise<ScopeUserNode[]> {
  if (USE_MOCK) {
    return withMockDelay(parentId ? (MOCK_CHILDREN[parentId] ?? []) : MOCK_ROOTS);
  }
  const res = await apiFormPostCustom<ScopeUserNode[] | { data?: ScopeUserNode[] }>(
    '/system/crmUser/scopeTreeNodes',
    { parentId },
  );
  return normalizeList<ScopeUserNode>(res);
}

/** 高级搜索：按 id 批量回显已勾选节点 */
export async function getScopeNodes(ids: string[]): Promise<ScopeUserNode[]> {
  if (USE_MOCK) {
    return withMockDelay(MOCK_ALL_NODES.filter(node => ids.includes(node.id)));
  }
  const res = await apiFormPostCustom<ScopeUserNode[] | { data?: ScopeUserNode[] }>(
    '/system/crmUser/scopeNodes',
    { ids: ids.join(',') },
  );
  return normalizeList<ScopeUserNode>(res);
}

/** 高级搜索：按名字 / ID / 邮箱搜索，空格分词（后端限制 50 条） */
export async function searchScopeUsers(keyword: string): Promise<ScopeUserNode[]> {
  if (USE_MOCK) {
    const terms = keyword.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return withMockDelay(
      MOCK_ALL_NODES.filter(node =>
        terms.every(
          term =>
            getScopeNodeDisplayName(node).toLowerCase().includes(term) ||
            (node.showId ?? '').toLowerCase().includes(term) ||
            (node.email ?? '').toLowerCase().includes(term),
        ),
      ),
    );
  }
  const res = await apiFormPostCustom<ScopeUserNode[] | { data?: ScopeUserNode[] }>(
    '/system/crmUser/scopeSearch',
    { keyword },
  );
  return normalizeList<ScopeUserNode>(res);
}

/**
 * 高级搜索：顶部实时统计。
 *
 * 后端 scopeSummary 用 @RequestParam Map 直接读顶层 scope 字段（不是 params[...]），
 * 且用顶层 server 参与交易账号统计；老页面同样单独传 server。
 */
export async function getScopeSummary(
  value: AccountScopeValue,
  server?: string,
): Promise<ScopeSummary> {
  if (USE_MOCK) {
    return withMockDelay(mockSummary(value));
  }
  const fields = toAccountScopeRequest(value);
  const res = await apiFormPostCustom<ScopeSummary | { data?: ScopeSummary }>(
    '/system/crmUser/scopeSummary',
    {
      ...fields.params,
      server: server ?? '',
    },
  );
  return (
    normalizeObject(res) ?? {
      userCount: 0,
      dealAccountCount: 0,
    }
  );
}
