import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Network, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import { RrhButton } from '../RrhButton';
import { RrhDialog } from '../RrhDialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';

import {
  getAccountScopeAdvancedDefault,
  getScopeNodes,
  getScopeSummary,
  getScopeTreeNodes,
  searchScopeUsers,
} from './api';
import {
  DEFAULT_SCOPE_CONFIG,
  EMPTY_ACCOUNT_SCOPE,
  SCOPE_MODE,
  getScopeNodeDisplayName,
  hasAdvancedScope,
  isAgentNode,
  type AccountScopeValue,
  type ScopeConfig,
  type ScopeDecision,
  type ScopeMode,
  type ScopeUserNode,
} from './types';

interface TreeNodeRowProps {
  node: ScopeUserNode;
  depth: number;
  checkedIds: Set<string>;
  expandedIds: Set<string>;
  childrenMap: Record<string, ScopeUserNode[]>;
  onToggleCheck: (id: string, checked: boolean, depth: number) => void;
  onToggleExpand: (node: ScopeUserNode) => void;
}

const TreeNodeRow = memo(function TreeNodeRow({
  node,
  depth,
  checkedIds,
  expandedIds,
  childrenMap,
  onToggleCheck,
  onToggleExpand,
}: TreeNodeRowProps) {
  const { t } = useTranslation();
  const checked = checkedIds.has(node.id);
  const expanded = expandedIds.has(node.id);
  const children = childrenMap[node.id] ?? node.children ?? [];
  const displayName = getScopeNodeDisplayName(node);
  // 后端不一定返回 hasChildren；未知时允许展开，避免“展开全部”没反应
  const canExpand = node.hasChildren !== false || children.length > 0;
  const agent = isAgentNode(node);

  return (
    <div>
      <div
        className="hover:bg-accent/50 flex items-center gap-2 rounded-sm py-1.5 pr-2 select-none"
        style={{ paddingLeft: depth * 18 }}
      >
        <button
          type="button"
          aria-label={expanded ? t('accountScope.collapse') : t('accountScope.expand')}
          className={cn(
            'text-muted-foreground hover:bg-muted flex size-5 shrink-0 items-center justify-center rounded-sm',
            !canExpand && 'invisible',
          )}
          onClick={() => onToggleExpand(node)}
        >
          {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        </button>
        <Checkbox
          checked={checked}
          onCheckedChange={value => onToggleCheck(node.id, Boolean(value), depth)}
          aria-label={displayName}
        />
        <span className="min-w-0 flex-1 truncate text-sm" title={displayName}>
          {displayName}
          {node.showId && (
            <span className="text-muted-foreground ml-1 text-xs">（{node.showId}）</span>
          )}
        </span>
        <span
          className={cn(
            'shrink-0 rounded px-1.5 py-0.5 text-[10px] leading-none',
            agent ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
          )}
        >
          {t(agent ? 'accountScope.agentTag' : 'accountScope.customerTag')}
        </span>
        {typeof node.level === 'number' && (
          <span className="text-muted-foreground shrink-0 text-xs">
            {t('accountScope.levelTag', { level: node.level })}
          </span>
        )}
      </div>
      {expanded &&
        children.map(child => (
          <TreeNodeRow
            key={child.id}
            node={child}
            depth={depth + 1}
            checkedIds={checkedIds}
            expandedIds={expandedIds}
            childrenMap={childrenMap}
            onToggleCheck={onToggleCheck}
            onToggleExpand={onToggleExpand}
          />
        ))}
    </div>
  );
});

/** 后端 inviterChain 形如 "root,parent,self"，用于还原勾选节点的上级链 */
function getInviterChain(node: ScopeUserNode): string[] {
  return (node.inviterChain ?? '').split(',').filter(Boolean);
}

/**
 * 再次打开弹框时还原老版 loadSelected 的顶层节点：
 * - 排除节点不单独作根；
 * - 被上级「勾选范围」覆盖的节点不重复作根；
 * - 「仅本人」节点改为展示其上级，并需要自动展开。
 */
function getInitialTreeIds(
  value: AccountScopeValue,
  nodes: ScopeUserNode[],
): { topIds: string[]; expandIds: string[] } {
  const decisions = new Map<string, ScopeDecision>();
  value.scopeUserIds.forEach(id => decisions.set(id, 'include'));
  value.scopeSelfIds.forEach(id => decisions.set(id, 'self'));
  value.scopeExcludeIds.forEach(id => decisions.set(id, 'exclude'));

  const chainById = new Map(nodes.map(node => [node.id, getInviterChain(node)]));
  const coveredByChecked = (id: string) =>
    (chainById.get(id) ?? [])
      .slice(0, -1)
      .some(ancestorId => decisions.get(ancestorId) === 'include');

  const topIds: string[] = [];
  const expandIds: string[] = [];
  [...value.scopeUserIds, ...value.scopeSelfIds, ...value.scopeExcludeIds].forEach(id => {
    const decision = decisions.get(id);
    if (!decision || decision === 'exclude' || coveredByChecked(id)) return;
    const chain = chainById.get(id) ?? [];
    let topId = id;
    if (decision === 'self' && chain.length > 1) {
      topId = chain[chain.length - 2];
      if (!expandIds.includes(topId)) expandIds.push(topId);
    }
    if (topId && !topIds.includes(topId)) topIds.push(topId);
  });
  return { topIds, expandIds };
}

export const AccountScopeDialog = ({
  value,
  onConfirm,
  server,
}: {
  value: AccountScopeValue;
  onConfirm: (value: AccountScopeValue) => void;
  /** 列表页当前服务器，传给 scopeSummary 以对齐老页面的交易账号统计口径 */
  server?: string;
}) => {
  const { t } = useTranslation();

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<AccountScopeValue>(value);
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [roots, setRoots] = useState<ScopeUserNode[]>([]);
  const [childrenMap, setChildrenMap] = useState<Record<string, ScopeUserNode[]>>({});
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [searchResults, setSearchResults] = useState<ScopeUserNode[]>([]);
  const [warning, setWarning] = useState('');
  const [expanding, setExpanding] = useState(false);
  const [scopeConfig, setScopeConfig] = useState<ScopeConfig>(DEFAULT_SCOPE_CONFIG);

  const loadedChildrenRef = useRef<Set<string>>(new Set());
  const expandAllRef = useRef(false);
  const openRef = useRef(false);
  const expandingRef = useRef(false);
  const includeSelfTouchedRef = useRef(false);
  // 父组件每次渲染可能生成新的 value 对象；用 ref 取最新值，避免误触发弹框初始化
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  // 打开弹框时复制页面值为草稿；有高级勾选则按勾选节点重建树，否则载入根用户
  useEffect(() => {
    if (!open) return;
    let ignore = false;
    const initialValue = valueRef.current;
    setDraft(initialValue);
    includeSelfTouchedRef.current = false;
    setKeyword('');
    setDebouncedKeyword('');
    setSearchResults([]);
    setExpanded(new Set());
    setWarning('');
    loadedChildrenRef.current = new Set();
    expandAllRef.current = false;
    // 默认值改为接口下发；用户手动切过开关后不再覆盖其选择
    void getAccountScopeAdvancedDefault().then(config => {
      if (ignore) return;
      setScopeConfig(config);
      if (!includeSelfTouchedRef.current) {
        setDraft(prev =>
          hasAdvancedScope(prev) ? prev : { ...prev, scopeIncludeSelf: config.includeSelfDefault },
        );
      }
    });

    const loadRoots = async () => {
      const nodes = await getScopeTreeNodes('');
      if (ignore) return;
      setRoots(nodes);
      // 兼容后端一次返回整棵树（children 内联）的情况
      const initialChildren: Record<string, ScopeUserNode[]> = {};
      nodes.forEach(node => {
        if (node.children?.length) initialChildren[node.id] = node.children;
      });
      setChildrenMap(initialChildren);
      loadedChildrenRef.current = new Set(Object.keys(initialChildren));
    };

    const loadInitialTree = async () => {
      const ids = Array.from(
        new Set([
          ...initialValue.scopeUserIds,
          ...initialValue.scopeSelfIds,
          ...initialValue.scopeExcludeIds,
        ]),
      );
      if (!ids.length) {
        await loadRoots();
        return;
      }
      const nodes = await getScopeNodes(ids);
      if (ignore) return;
      const { topIds, expandIds } = getInitialTreeIds(initialValue, nodes);
      if (!topIds.length) {
        await loadRoots();
        return;
      }
      const topNodes = await getScopeNodes(topIds);
      if (ignore) return;
      topNodes.sort((a, b) => topIds.indexOf(a.id) - topIds.indexOf(b.id));
      setRoots(topNodes);
      const initialChildren: Record<string, ScopeUserNode[]> = {};
      [...nodes, ...topNodes].forEach(node => {
        if (node.children?.length) initialChildren[node.id] = node.children;
      });
      setChildrenMap(initialChildren);
      loadedChildrenRef.current = new Set(Object.keys(initialChildren));
      setExpanded(new Set(expandIds));
      await Promise.all(
        expandIds.map(async parentId => {
          if (loadedChildrenRef.current.has(parentId)) return;
          loadedChildrenRef.current.add(parentId);
          try {
            const children = await getScopeTreeNodes(parentId);
            if (ignore) return;
            const fallback = nodes.find(node => node.id === parentId)?.children ?? [];
            setChildrenMap(current => ({
              ...current,
              [parentId]: children.length > 0 ? children : fallback,
            }));
          } catch {
            loadedChildrenRef.current.delete(parentId);
          }
        }),
      );
    };

    void loadInitialTree().catch(() => {
      if (!ignore) void loadRoots();
    });
    return () => {
      ignore = true;
    };
  }, [open]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedKeyword(keyword.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    if (!open || !debouncedKeyword) {
      setSearchResults([]);
      return;
    }
    let ignore = false;
    void searchScopeUsers(debouncedKeyword).then(nodes => {
      if (!ignore) setSearchResults(nodes);
    });
    return () => {
      ignore = true;
    };
  }, [open, debouncedKeyword]);

  const currentMode: ScopeMode = draft.scopeMode || SCOPE_MODE.UMBRELLA;

  const rootIds = useMemo(() => new Set(draft.scopeUserIds), [draft.scopeUserIds]);
  const selfIds = useMemo(() => new Set(draft.scopeSelfIds), [draft.scopeSelfIds]);
  const excludeIds = useMemo(() => new Set(draft.scopeExcludeIds), [draft.scopeExcludeIds]);
  const selectedIds = useMemo(
    () => [...draft.scopeUserIds, ...draft.scopeSelfIds, ...draft.scopeExcludeIds],
    [draft.scopeUserIds, draft.scopeSelfIds, draft.scopeExcludeIds],
  );
  const selectedIdsKey = selectedIds.join(',');

  const { data: selectedNodes } = useQuery({
    queryKey: ['accountScopeNodes', selectedIdsKey],
    queryFn: () => getScopeNodes(selectedIdsKey ? selectedIdsKey.split(',') : []),
    enabled: open && selectedIds.length > 0,
  });

  // 与老版 renderSummary 一致：已选只算 r+p，排除 x 单独展示
  const includedIds = useMemo(
    () => Array.from(new Set([...draft.scopeUserIds, ...draft.scopeSelfIds])),
    [draft.scopeUserIds, draft.scopeSelfIds],
  );
  const excludedCount = draft.scopeExcludeIds.length;
  const selectedNodeById = useMemo(
    () => new Map((selectedNodes ?? []).map(node => [node.id, node])),
    [selectedNodes],
  );
  const firstIncluded = includedIds.length === 1 ? selectedNodeById.get(includedIds[0]) : undefined;
  const includedText =
    includedIds.length === 1
      ? firstIncluded
        ? `${getScopeNodeDisplayName(firstIncluded)}${
            firstIncluded.showId ? `（${firstIncluded.showId}）` : ''
          }`
        : includedIds[0]
      : includedIds.length > 1
        ? t('accountScope.selectedCount', { count: includedIds.length })
        : '';
  const excludedText =
    excludedCount > 0 ? t('accountScope.excludedCount', { count: excludedCount }) : '';

  const { data: summary } = useQuery({
    queryKey: ['accountScopeDialogSummary', draft, server],
    queryFn: () => getScopeSummary(draft, server),
    enabled: open && hasAdvancedScope(draft),
  });

  // 当前可见树（含搜索结果）：展开全部必须以它为准，否则搜索态下按钮无效
  const allKnownNodes = useMemo(() => {
    const map = new Map<string, ScopeUserNode>();
    [...roots, ...searchResults, ...Object.values(childrenMap).flat()].forEach(node => {
      map.set(node.id, node);
    });
    return Array.from(map.values());
  }, [roots, searchResults, childrenMap]);

  const nodeById = useMemo(() => {
    const map = new Map<string, ScopeUserNode>();
    allKnownNodes.forEach(node => map.set(node.id, node));
    return map;
  }, [allKnownNodes]);

  // 用当前已加载的树还原父子关系：勾选决定按「最近的祖先决定」判定，与后端按深度解析一致
  const parentMap = useMemo(() => {
    const map = new Map<string, string>();
    const visit = (nodes: ScopeUserNode[], parentId?: string) => {
      nodes.forEach(node => {
        if (parentId) map.set(node.id, parentId);
        visit(node.children ?? [], node.id);
        visit(childrenMap[node.id] ?? [], node.id);
      });
    };
    visit(roots);
    visit(searchResults);
    return map;
  }, [roots, searchResults, childrenMap]);

  const ancestorsOf = useCallback(
    (id: string): string[] => {
      const chain: string[] = [];
      let current = parentMap.get(id);
      while (current && !chain.includes(current)) {
        chain.push(current);
        current = parentMap.get(current);
      }
      return chain;
    },
    [parentMap],
  );

  const matchesMode = useCallback(
    (node: ScopeUserNode) =>
      currentMode === SCOPE_MODE.DIRECT_CUSTOMER ? !isAgentNode(node) : isAgentNode(node),
    [currentMode],
  );

  /** 节点是否应显示为勾选：自身决定优先，其次最近的祖先勾选决定 */
  const isIncluded = useCallback(
    (id: string, skipSelf: boolean): boolean => {
      const node = nodeById.get(id);
      if (!node) return false;
      const ancestors = ancestorsOf(id);
      const chain = skipSelf ? ancestors : [id, ...ancestors];
      for (const chainId of chain) {
        if (excludeIds.has(chainId)) return false;
        const isSelfDecision = chainId === id && selfIds.has(chainId);
        const isRootDecision = rootIds.has(chainId);
        // 祖先上的 self 决定不向下继承（老版 nearestDecision 同样跳过）
        if (!isSelfDecision && !isRootDecision) continue;
        if (chainId === id) return true;
        if (currentMode === SCOPE_MODE.UMBRELLA) return true;
        const distance = ancestors.indexOf(chainId) + 1;
        if (distance === 1 && matchesMode(node)) return true;
      }
      return false;
    },
    [ancestorsOf, currentMode, excludeIds, matchesMode, nodeById, rootIds, selfIds],
  );

  // 懒加载子节点：优先按 parentId 查，后端返回空时回退到节点内联 children
  const loadChildren = useCallback((node: ScopeUserNode) => {
    const nodeId = node.id;
    if (loadedChildrenRef.current.has(nodeId)) return;
    loadedChildrenRef.current.add(nodeId);
    void getScopeTreeNodes(nodeId)
      .then(children => {
        const list = children.length > 0 ? children : (node.children ?? []);
        setChildrenMap(current => ({ ...current, [nodeId]: list }));
      })
      .catch(() => {
        // 请求失败时允许下次展开重试
        loadedChildrenRef.current.delete(nodeId);
      });
  }, []);

  const toggleExpand = useCallback(
    (node: ScopeUserNode) => {
      expandAllRef.current = false;
      setExpanded(prev => {
        const next = new Set(prev);
        if (next.has(node.id)) {
          next.delete(node.id);
        } else {
          next.add(node.id);
        }
        return next;
      });
      loadChildren(node);
    },
    [loadChildren],
  );

  // 对齐老版 expandLoaded(true) / expandLoaded(false)
  useEffect(() => {
    if (!expandAllRef.current) return;
    setExpanded(new Set(allKnownNodes.map(node => node.id)));
  }, [allKnownNodes]);

  // 限频并发展开：最多 3 个并发，每个请求间隔 150ms，避免打爆后端
  const expandAll = async () => {
    if (expandingRef.current) return;
    expandingRef.current = true;
    setExpanding(true);
    expandAllRef.current = true;

    const expandable = allKnownNodes.filter(
      node =>
        node.hasChildren !== false ||
        (node.children?.length ?? 0) > 0 ||
        (childrenMap[node.id]?.length ?? 0) > 0,
    );
    setExpanded(new Set(expandable.map(node => node.id)));

    const queue = [...expandable];
    const workers = Array.from({ length: Math.min(3, queue.length) }, async () => {
      while (queue.length > 0) {
        if (!openRef.current) return;
        const node = queue.shift();
        if (!node || loadedChildrenRef.current.has(node.id)) continue;
        loadedChildrenRef.current.add(node.id);
        try {
          const children = await getScopeTreeNodes(node.id);
          const list = children.length > 0 ? children : (node.children ?? []);
          if (!openRef.current) return;
          setChildrenMap(current => ({ ...current, [node.id]: list }));
          list.forEach(child => {
            if (child.hasChildren !== false || (child.children?.length ?? 0) > 0) {
              queue.push(child);
            }
          });
        } catch {
          loadedChildrenRef.current.delete(node.id);
        }
        await new Promise(resolve => window.setTimeout(resolve, 150));
      }
    });
    await Promise.all(workers);
    expandingRef.current = false;
    setExpanding(false);
  };

  const collapseAll = () => {
    expandAllRef.current = false;
    setExpanded(new Set());
  };

  /**
   * 勾选决定：r 勾选范围 / p 仅本人 / x 排除。
   * p 只在 d/s 口径下单独勾选第一层下级时出现；未勾选且祖先已勾选时记为 x。
   */
  const toggleCheck = useCallback(
    (id: string, checked: boolean, depth: number) => {
      const next: AccountScopeValue = {
        ...draft,
        scopeUserIds: [...draft.scopeUserIds],
        scopeSelfIds: [...draft.scopeSelfIds],
        scopeExcludeIds: [...draft.scopeExcludeIds],
      };
      // 与老版 toggle 一致：本次操作覆盖该节点下所有后代的决定
      const affected = new Set(
        allKnownNodes
          .filter(node => node.id === id || ancestorsOf(node.id).includes(id))
          .map(node => node.id),
      );
      next.scopeUserIds = next.scopeUserIds.filter(item => !affected.has(item));
      next.scopeSelfIds = next.scopeSelfIds.filter(item => !affected.has(item));
      next.scopeExcludeIds = next.scopeExcludeIds.filter(item => !affected.has(item));

      if (checked) {
        const field =
          currentMode !== SCOPE_MODE.UMBRELLA && depth === 1 ? 'scopeSelfIds' : 'scopeUserIds';
        next[field] = Array.from(new Set([...next[field], id]));
      } else if (isIncluded(id, true)) {
        next.scopeExcludeIds = Array.from(new Set([...next.scopeExcludeIds, id]));
      }

      if (next.scopeUserIds.length + next.scopeSelfIds.length > scopeConfig.maxRoots) {
        setWarning(t('accountScope.maxRootsWarning', { count: scopeConfig.maxRoots }));
        return;
      }
      setWarning('');
      setDraft(next);
    },
    [allKnownNodes, ancestorsOf, currentMode, draft, isIncluded, scopeConfig.maxRoots, t],
  );

  const clearChecked = () => {
    setDraft(prev => ({
      ...prev,
      scopeUserIds: [],
      scopeSelfIds: [],
      scopeExcludeIds: [],
    }));
    setWarning('');
  };

  const resetScope = () => {
    includeSelfTouchedRef.current = false;
    setDraft({
      ...EMPTY_ACCOUNT_SCOPE,
      accounts: draft.accounts,
      accountLabel: draft.accountLabel,
      drirectFlag: draft.drirectFlag,
      scopeIncludeSelf: scopeConfig.includeSelfDefault,
    });
    setKeyword('');
    setExpanded(new Set());
    setWarning('');
  };

  const switchMode = (nextMode: ScopeMode) => {
    if (nextMode === currentMode) return;
    const apply = () => {
      setDraft(prev => ({
        ...prev,
        scopeMode: nextMode,
        scopeUserIds: [],
        scopeSelfIds: [],
        scopeExcludeIds: [],
      }));
      setWarning('');
    };
    // 不同口径下勾选含义不同，已有勾选时确认后清空（老版同样处理）
    if (selectedIds.length > 0 && !window.confirm(t('accountScope.modeSwitchConfirm'))) return;
    apply();
  };

  const tooManyRoots = !debouncedKeyword && roots.length > scopeConfig.maxRoots;
  // 不限角色时根节点过多，按老版要求先搜索
  const visibleRoots = debouncedKeyword ? searchResults : tooManyRoots ? [] : roots;
  const visibleCheckedIds = useMemo(
    () => new Set([...rootIds, ...selfIds].filter(id => !excludeIds.has(id))),
    [rootIds, selfIds, excludeIds],
  );

  const modeOptions = useMemo(
    () => [
      { value: SCOPE_MODE.UMBRELLA, label: t('accountScope.modeUmbrella') },
      { value: SCOPE_MODE.DIRECT_CUSTOMER, label: t('accountScope.modeDirectCustomer') },
      { value: SCOPE_MODE.DIRECT_AGENT, label: t('accountScope.modeDirectAgent') },
    ],
    [t],
  );

  return (
    <RrhDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <RrhButton
          variant="ghost"
          className="size-9 shrink-0"
          title={t('accountScope.advanced')}
          aria-label={t('accountScope.advanced')}
        >
          <Network className="size-4" />
        </RrhButton>
      }
      title={t('accountScope.advancedTitle')}
      variant="large"
      className="!max-h-[85vh]"
      cancelText={t('common.Cancel')}
      confirmText={t('accountScope.viewResult')}
      onCancel={() => setOpen(false)}
      onConfirm={() => {
        onConfirm(draft);
        setOpen(false);
      }}
    >
      <div className="flex flex-col gap-4 py-4">
        <div className="bg-muted/40 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5 rounded-md px-3 py-2 text-xs">
          <span className="text-muted-foreground shrink-0">{t('accountScope.summaryTitle')}</span>
          {includedText || excludedText ? (
            <span className="min-w-0 truncate">
              {[includedText, excludedText].filter(Boolean).join(' · ')}
            </span>
          ) : (
            <span className="text-muted-foreground shrink-0">{t('common.NoData')}</span>
          )}
          {summary && hasAdvancedScope(draft) && (
            <span className="text-muted-foreground min-w-0 truncate">
              {t('accountScope.dealAccountSummary', {
                users: summary.userCount,
                accounts: summary.dealAccountCount,
              })}
            </span>
          )}
        </div>

        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            className="h-9 pl-9"
            value={keyword}
            placeholder={t('accountScope.searchPlaceholder')}
            onChange={event => setKeyword(event.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground shrink-0 text-xs">
              {t('accountScope.scopeMode')}
            </span>
            <RadioGroup
              value={currentMode}
              className="flex flex-wrap gap-x-4 gap-y-2"
              onValueChange={value => switchMode(value as ScopeMode)}
            >
              {modeOptions.map(option => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-1.5 text-sm whitespace-nowrap"
                >
                  <RadioGroupItem value={option.value} />
                  <span>{option.label}</span>
                </label>
              ))}
            </RadioGroup>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm whitespace-nowrap">
            <Switch
              checked={draft.scopeIncludeSelf}
              onCheckedChange={checked => {
                includeSelfTouchedRef.current = true;
                setDraft(prev => ({ ...prev, scopeIncludeSelf: checked }));
              }}
            />
            {t('accountScope.includeSelf')}
          </label>
        </div>

        <div className="text-muted-foreground flex items-center justify-between text-xs">
          <span>{t('accountScope.selectedNodes', { count: selectedIds.length })}</span>
          {tooManyRoots && <span>{t('accountScope.searchHint')}</span>}
        </div>
        {warning && (
          <div className="text-destructive -mt-2 text-xs" role="alert">
            {warning}
          </div>
        )}

        <div className="bg-background/40 max-h-[38vh] min-h-28 overflow-y-auto rounded-md border p-1">
          {visibleRoots.length === 0 ? (
            <div className="text-muted-foreground py-8 text-center text-sm">
              {t('common.NoData')}
            </div>
          ) : (
            visibleRoots.map(node => (
              <TreeNodeRow
                key={node.id}
                node={node}
                depth={0}
                checkedIds={visibleCheckedIds}
                expandedIds={expanded}
                childrenMap={childrenMap}
                onToggleCheck={toggleCheck}
                onToggleExpand={toggleExpand}
              />
            ))
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <RrhButton type="button" variant="outline" className="h-9" onClick={clearChecked}>
            {t('accountScope.clearChecked')}
          </RrhButton>
          <RrhButton
            type="button"
            variant="outline"
            className="h-9"
            loading={expanding}
            disabled={expanding}
            onClick={() => void expandAll()}
          >
            {expanding ? t('accountScope.expanding') : t('accountScope.expandAll')}
          </RrhButton>
          <RrhButton
            type="button"
            variant="outline"
            className="h-9"
            disabled={expanding}
            onClick={collapseAll}
          >
            {t('accountScope.collapseAll')}
          </RrhButton>
          <RrhButton type="button" variant="outline" className="h-9" onClick={resetScope}>
            {t('accountScope.resetScope')}
          </RrhButton>
        </div>
      </div>
    </RrhDialog>
  );
};
