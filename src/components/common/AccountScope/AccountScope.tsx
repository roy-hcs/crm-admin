import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import { RrhSearchSelect } from '../RrhSearchSelect';
import { RrhSelect } from '../RrhSelect';
import { AccountScopeDialog } from './AccountScopeDialog';
import { getScopeNodes, searchScopeAgents, type ScopeAgentSearchParams } from './api';
import {
  EMPTY_ACCOUNT_SCOPE,
  getScopeNodeDisplayName,
  hasAccountScope,
  hasAdvancedScope,
  type AccountScopeValue,
  type DirectFlag,
  type ScopeAgentOption,
} from './types';

export interface AccountScopeProps {
  value: AccountScopeValue;
  onChange: (value: AccountScopeValue) => void;
  /** 列表页当前服务器，传给弹框统计以对齐老页面 */
  server?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * 账户范围公用筛选组件
 *
 * 一行内包含：代理选择 + 伞下/直客快捷范围 + 高级搜索入口 + 范围摘要。
 * 高级搜索的所有结果都收敛到 value，页面只负责把 value 提交给列表接口。
 */
export const AccountScope = ({
  value,
  onChange,
  server,
  disabled = false,
  className,
}: AccountScopeProps) => {
  const { t } = useTranslation();
  const advancedActive = hasAdvancedScope(value);
  const quickDisabled = disabled || advancedActive;

  const agentSearchParams = useMemo<ScopeAgentSearchParams>(
    () => ({ keyword: '', pageNum: 1, pageSize: 20 }),
    [],
  );
  const buildSearchParams = useCallback(
    (base: ScopeAgentSearchParams, text: string) => ({ ...base, keyword: text, pageNum: 1 }),
    [],
  );
  const mapOption = useCallback((item: ScopeAgentOption) => item, []);

  // 摘要只统计勾选范围 + 仅本人；排除节点单独展示，与老版 renderSummary 一致
  const includedIds = useMemo(
    () => Array.from(new Set([...value.scopeUserIds, ...value.scopeSelfIds])),
    [value.scopeUserIds, value.scopeSelfIds],
  );
  const excludedCount = value.scopeExcludeIds.length;
  // 名称回显仍需要拉取全部节点（含排除节点），但计数不混在一起
  const selectedIds = useMemo(
    () => Array.from(new Set([...includedIds, ...value.scopeExcludeIds])),
    [includedIds, value.scopeExcludeIds],
  );
  const selectedIdsKey = selectedIds.join(',');
  const { data: selectedNodes } = useQuery({
    queryKey: ['accountScopeNodes', selectedIdsKey],
    queryFn: () => getScopeNodes(selectedIdsKey.split(',')),
    enabled: selectedIds.length > 0,
  });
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
  const summaryText = [
    includedText,
    excludedCount > 0 && t('accountScope.excludedCount', { count: excludedCount }),
  ]
    .filter(Boolean)
    .join(' · ');

  const quickOptions = useMemo(
    () => [
      { value: 'a', label: t('accountScope.umbrella') },
      { value: 'd', label: t('accountScope.direct') },
    ],
    [t],
  );

  return (
    <div className={cn('flex min-w-0 flex-wrap items-center gap-2', className)}>
      <span className="text-muted-foreground shrink-0 text-sm whitespace-nowrap">
        {t('accountScope.label')}：
      </span>
      <div className="flex min-w-0 items-center gap-2">
        <div
          className={cn(
            'relative w-64 shrink-0',
            summaryText ? '[&_input]:pr-40' : '[&_input]:pr-8',
          )}
        >
          <RrhSearchSelect<ScopeAgentSearchParams, ScopeAgentOption>
            fetchFunction={searchScopeAgents}
            params={agentSearchParams}
            buildSearchParams={buildSearchParams}
            mapOption={mapOption}
            value={advancedActive ? '' : value.accounts}
            displayLabel={advancedActive ? undefined : value.accountLabel || undefined}
            disabled={quickDisabled}
            placeholder={t('accountScope.agentPlaceholder')}
            popoverContentCls="!w-64"
            onSelect={option => {
              onChange({ ...value, accounts: option.value, accountLabel: option.label });
            }}
          />
          {hasAdvancedScope(value) && summaryText && (
            <span
              className="text-muted-foreground absolute top-1/2 right-8 max-w-28 -translate-y-1/2 truncate text-xs"
              title={summaryText}
            >
              {summaryText}
            </span>
          )}
          {hasAccountScope(value) && !disabled && (
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1 z-10 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center"
              title={t('accountScope.clear')}
              aria-label={t('accountScope.clear')}
              onClick={() => onChange({ ...EMPTY_ACCOUNT_SCOPE })}
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <RrhSelect
          className="!h-9 w-24 shrink-0"
          showRowValue={false}
          options={quickOptions}
          value={advancedActive ? undefined : value.drirectFlag || undefined}
          disabled={quickDisabled}
          onValueChange={flag => onChange({ ...value, drirectFlag: flag as DirectFlag })}
        />
        {!disabled && <AccountScopeDialog value={value} onConfirm={onChange} server={server} />}
      </div>
    </div>
  );
};
