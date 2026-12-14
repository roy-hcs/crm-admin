import {
  useCheckNotInviteBoss,
  useCheckSubUserGroupSetting,
  useGetCustomRebate,
  useGetRuleGroups,
  useGetSpreadLinks,
  useGetTraderListForLevel,
  useGetUpperInput,
  useGetUpperUserRebateTwo,
  useGetUserInviterLevel,
  useSaveRebateSettingModel1,
  useSaveRebateSettingModel2,
} from '@/api/hooks/agent/agent';
import { useGetCommissionSetting } from '@/api/hooks/rebate';
import type {
  CommissionOptionItem,
  CrmUserRebateTemplate,
  RuleGroupItem,
  SaveRebateSettingModel2Params,
  SpreadLinkItem,
  UpperInputRule,
  UpperRuleParam,
  UserTwoRuleParam,
} from '@/api/hooks/agent/types';
import type { CrmUserItem } from '@/api/hooks/account';
import { useGetRebateLevelList, useGetRebateSettingsTemplate } from '@/api/hooks/rebate';
import { ChainEditDialog } from '@/pages/rebate/commisstion-settings/rebate-customer-commission/components/ChainEditDialog';
import { UpperChainDialog } from '../components/UpperChainDialog';
import { UpperSelectDialog } from '../components/UpperSelectDialog';
import { InviterChainDialog } from '../components/InviterChainDialog';
import { useGetSysConfig, useGeCrmUserInfo } from '@/api/hooks/system/system';
import { REBATE_LEVEL_SETTING, REBATE_MODEL_SETTING } from '@/lib/constant';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhCard } from '@/components/common/RrhCard';
import { RrhDialog } from '@/components/common/RrhDialog';
import { RrhSelect } from '@/components/common/RrhSelect';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useHasPerm } from '@/hooks/useHasPerm';
import { ChevronRight, PenLine, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

/**
 * 只读态（未点右上角「编辑」）的控件样式。
 * 旧版 Bootstrap3 `form-control[disabled]` 是灰底，view 态所有控件一眼可辨只读；
 * 重构版默认白底 + opacity-50，「有值」的输入框/下拉在白底上仍像可编辑控件，
 * 容易被误判为「没点编辑就能改」。这里把禁用态补成灰底、不再衰减透明度。
 */
const READONLY_FIELD_CLASS =
  'disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 disabled:cursor-not-allowed';

/** 单位口径对齐旧版 manage_template getUnit：非交易返佣为 %；交易返佣 {数额|点}/{N手|订单|N合约} */
function getUnit(
  settleType: number,
  settleUnit: string,
  settleValue: number,
  rebateType: number,
  t: (key: string) => string,
): string {
  if (rebateType !== 1) return '%';
  const pre = settleType === 1 ? t('common.amount') : t('user.reabte.setting.template16');
  const sval = settleValue > 1 ? String(settleValue) : '';
  const unitMap: Record<string, string> = {
    '0': `${sval}${t('user.reabte.setting.template17')}`,
    '1': t('user.reabte.setting.template18'),
    '2': `${sval}${t('user.reabte.setting.template25')}`,
  };
  return `${pre}/${unitMap[settleUnit] ?? t('user.reabte.setting.template17')}`;
}

/** 从 "ruleId:commissionId|..." 字符串中查找指定 ruleId 的 commissionId */
function parseCommissionRule(ruleStr: string, ruleId: string): string {
  if (!ruleStr) return '';
  for (const seg of ruleStr.split('|')) {
    const [rid, cid] = seg.split(':');
    if (rid === ruleId) return cid ?? '';
  }
  return '';
}

// ---------------------------------------------------------------------------
// Local state shapes
// ---------------------------------------------------------------------------

type UserTwoRuleState = {
  ruleId: string;
  ruleName: string;
  rebateType: number;
  settleType: number;
  settleUnit: string;
  settleValue: number;
  // commissionType=1
  groupOptions: RuleGroupItem[];
  selectedAgencyId: string;
  selectedUserTwoId: string;
  // commissionType=2
  customValue: string;
  maxRebate: number | null;
  minRebate: number;
  // 灵活独立定佣(paramFillType=3)：getCustomRebate 返回链路上限替代 maxRebate
  totalRebate: number | null;
};

type Model1RuleState = {
  ruleId: string;
  ruleName: string;
  commissions: CommissionOptionItem[];
  selectedCommissionId: string;
};

// ---------------------------------------------------------------------------
// UpperRuleRow  (model=2 上级规则行)
// ---------------------------------------------------------------------------

const UpperRuleRow = ({
  rule,
  editable,
  rebateLevelSetting,
  onChange,
}: {
  rule: UpperInputRule;
  editable: boolean;
  rebateLevelSetting: string;
  onChange: (updated: UpperInputRule) => void;
}) => {
  const { t } = useTranslation();
  const unit = getUnit(
    rule.crmRebateTrader.settleType,
    rule.crmRebateTrader.settleUnit,
    rule.settleValue,
    rule.rebateType,
    t,
  );
  const checked = rule.traderChecked === 1;

  return (
    // 只读态整行 not-allowed 光标：覆盖 label/复选框/下拉/输入（旧版 view 态整块不可编辑）
    <div className={cn('flex flex-col gap-1 py-2 text-sm', !editable && 'cursor-not-allowed')}>
      {/* 行 1：规则名称（label 列）+ 启用复选框 + 佣金参数输入（旧版同款布局） */}
      <div className="flex items-center gap-3">
        <Label
          className={cn(
            'text-muted-foreground shrink-0 basis-3/12',
            !editable && 'cursor-not-allowed',
          )}
        >
          {rule.rebateTraderName}
        </Label>
        <div className="flex basis-9/12 items-center gap-3">
          <input
            type="checkbox"
            checked={checked}
            disabled={!editable}
            className="disabled:cursor-not-allowed"
            onChange={e => onChange({ ...rule, traderChecked: e.target.checked ? 1 : 0 })}
          />
          <Input
            type="number"
            className={cn('w-72', READONLY_FIELD_CLASS)}
            disabled={!editable || !checked}
            value={rule.commissionValue ?? ''}
            min={0}
            placeholder={t('user.reabte.setting.template1')}
            onChange={e =>
              onChange({ ...rule, commissionValue: e.target.value ? Number(e.target.value) : null })
            }
          />
          <span className="text-muted-foreground text-xs">{unit}</span>
        </div>
      </div>

      {/* 上级已配置的值（只读提示，缩进对齐右列） */}
      <div className="flex items-center text-xs">
        <span className="shrink-0 basis-3/12" />
        <div className="text-muted-foreground basis-9/12">
          {t('user.reabte.setting.template11')}：{rule.upperValue}
          {unit}
        </div>
      </div>

      {/* 平级设置 */}
      {rebateLevelSetting !== '0' && checked && (
        <div className="flex items-center text-xs">
          <span className="shrink-0 basis-3/12" />
          <div className="flex basis-9/12 flex-wrap items-center gap-2">
            <span className="text-muted-foreground">{t('user.reabte.setting.template2')}</span>
            <select
              className={cn(
                'border-input h-8 w-36 rounded border bg-transparent px-2 text-sm',
                READONLY_FIELD_CLASS,
              )}
              disabled={!editable}
              value={rule.equalType}
              onChange={e => onChange({ ...rule, equalType: Number(e.target.value) })}
            >
              <option value={1}>{t('user.reabte.setting.template3')}</option>
              <option value={2}>{t('user.reabte.setting.template4')}</option>
              <option value={3}>{t('user.reabte.setting.template5')}</option>
            </select>
            {rule.equalType !== 1 && (
              <>
                <Input
                  type="number"
                  className={cn('w-24', READONLY_FIELD_CLASS)}
                  disabled={!editable}
                  value={rule.equalMoney ?? ''}
                  min={0}
                  onChange={e =>
                    onChange({
                      ...rule,
                      equalMoney: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
                <span className="text-muted-foreground">{rule.equalType === 3 ? '%' : unit}</span>
                <span className="text-muted-foreground">{t('user.reabte.setting.template23')}</span>
                <Input
                  type="number"
                  className={cn('w-16', READONLY_FIELD_CLASS)}
                  disabled={!editable}
                  value={rule.equalLimit ?? ''}
                  min={1}
                  onChange={e =>
                    onChange({
                      ...rule,
                      equalLimit: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
                <span className="text-muted-foreground">{t('user.reabte.setting.template24')}</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* 越级设置 */}
      {rebateLevelSetting === '2' && checked && (
        <div className="flex items-center text-xs">
          <span className="shrink-0 basis-3/12" />
          <div className="flex basis-9/12 flex-wrap items-center gap-2">
            <span className="text-muted-foreground">{t('user.reabte.setting.template22')}</span>
            <select
              className={cn(
                'border-input h-8 w-36 rounded border bg-transparent px-2 text-sm',
                READONLY_FIELD_CLASS,
              )}
              disabled={!editable}
              value={rule.passType}
              onChange={e => onChange({ ...rule, passType: Number(e.target.value) })}
            >
              <option value={1}>{t('user.reabte.setting.template3')}</option>
              <option value={2}>{t('user.reabte.setting.template4')}</option>
              <option value={3}>{t('user.reabte.setting.template5')}</option>
            </select>
            {rule.passType !== 1 && (
              <>
                <Input
                  type="number"
                  className={cn('w-24', READONLY_FIELD_CLASS)}
                  disabled={!editable}
                  value={rule.passMoney ?? ''}
                  min={0}
                  onChange={e =>
                    onChange({ ...rule, passMoney: e.target.value ? Number(e.target.value) : null })
                  }
                />
                <span className="text-muted-foreground">{rule.passType === 3 ? '%' : unit}</span>
                <span className="text-muted-foreground">{t('user.reabte.setting.template23')}</span>
                <Input
                  type="number"
                  className="w-16"
                  disabled={!editable}
                  value={rule.passLimit ?? ''}
                  min={1}
                  onChange={e =>
                    onChange({ ...rule, passLimit: e.target.value ? Number(e.target.value) : null })
                  }
                />
                <span className="text-muted-foreground">{t('user.reabte.setting.times')}</span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// AttributionSection (归属与来源)
// ---------------------------------------------------------------------------

const AttributionSection = ({
  inviterId,
  inviterName,
  registerSourceText,
  sourceOptions,
  selectedSourceId,
  sourceDisplayText,
  editable,
  onSourceChange,
  onClearInviter,
  onSelectInviter,
  onViewUpperChain,
}: {
  inviterId: string;
  inviterName: string;
  registerSourceText: string;
  sourceOptions: SpreadLinkItem[];
  /** 推荐来源选中值（crm_user.source 原始值，形状与接口选项 id 一致） */
  selectedSourceId: string;
  /** 推荐来源展示文案（crm_user.source，后端 getSourceText 生成，如「后台创建」） */
  sourceDisplayText: string;
  editable: boolean;
  onSourceChange: (id: string) => void;
  onClearInviter: () => void;
  onSelectInviter: () => void;
  /** 有上级时展示「查看完整上级」入口（CAP-32291） */
  onViewUpperChain?: () => void;
}) => {
  const { t } = useTranslation();

  // 编辑态选项 = 当前值选项（旧版初始 option 口径：value=sourceText、text=source 展示文案）
  // + 接口选项，按 value 去重、当前值置顶
  const sourceSelectOptions = useMemo(() => {
    const current =
      sourceDisplayText && selectedSourceId
        ? [{ label: sourceDisplayText, value: selectedSourceId }]
        : [];
    const remote = sourceOptions.map(s => ({ label: s.text, value: s.id }));
    const seen = new Set<string>();
    return [...current, ...remote].filter(o =>
      seen.has(o.value) ? false : (seen.add(o.value), true),
    );
  }, [sourceDisplayText, selectedSourceId, sourceOptions]);

  return (
    <RrhCard className="mb-4">
      <h3 className="mb-4 text-base font-semibold">{t('user.attribution.and.origin')}</h3>
      <div className="flex flex-col gap-4">
        {/* 上级 */}
        <div className="flex items-start text-sm">
          <Label className="text-muted-foreground shrink-0 basis-3/12 leading-9">
            {t('front.crm.user.b')}
          </Label>
          <div className="flex basis-9/12 flex-wrap items-center gap-2">
            <Input
              className="max-w-72"
              value={inviterName}
              disabled
              placeholder={t('user.reabte.setting.template19')}
              readOnly
            />
            {editable && (
              <>
                <RrhButton size="sm" onClick={onSelectInviter}>
                  {t('common.select')}
                </RrhButton>
                {inviterId && (
                  <RrhButton size="sm" variant="outline" onClick={onClearInviter}>
                    <X className="mr-1 h-3 w-3" />
                    {t('common.CLEAR')}
                  </RrhButton>
                )}
              </>
            )}
            {inviterId && onViewUpperChain && (
              <RrhButton size="sm" onClick={onViewUpperChain}>
                {t('user.reabte.setting.template10')}
              </RrhButton>
            )}
          </div>
        </div>

        {/* 推荐来源：value 与 label 同行对齐，说明文字位于 value 下方 */}
        <div className="flex items-start text-sm">
          <Label className="text-muted-foreground shrink-0 basis-3/12 leading-9">
            {t('user.recommended.source')}
          </Label>
          <div className="basis-9/12">
            {editable ? (
              <RrhSelect
                className="w-full max-w-72"
                options={sourceSelectOptions}
                value={selectedSourceId}
                onValueChange={onSourceChange}
                placeholder={t('common.pleaseSelect')}
                showRowValue={false}
              />
            ) : (
              <div className="leading-9">{sourceDisplayText || '—'}</div>
            )}
            <p className="text-muted-foreground mt-1 text-xs">{t('user.recommended.sourceTip')}</p>
          </div>
        </div>

        {/* 注册来源（只读 + 说明文字位于值下方） */}
        <div className="flex items-start text-sm">
          <Label className="text-muted-foreground shrink-0 basis-3/12 leading-9">
            {t('user.register.source')}
          </Label>
          <div className="basis-9/12">
            <div className="leading-9">{registerSourceText || '—'}</div>
            <p className="text-muted-foreground mt-1 text-xs">{t('user.register.sourceTip')}</p>
          </div>
        </div>
      </div>
    </RrhCard>
  );
};

// ---------------------------------------------------------------------------
// Model1Config (model=1 模板模式配置)
// ---------------------------------------------------------------------------

const Model1Config = ({
  rebateType,
  editable,
  template,
  commissionType,
  onRebateTypeChange,
  onConfigChange,
}: {
  rebateType: number;
  editable: boolean;
  template: CrmUserRebateTemplate;
  commissionType: number;
  onRebateTypeChange: (t: number) => void;
  /** 模板/层级/规则选择状态上报（页面保存 payload 构建来源） */
  onConfigChange?: (cfg: {
    templateReferId: string;
    rebateLevel: string;
    ruleString: string;
  }) => void;
}) => {
  const { t } = useTranslation();
  const [selectedTemplateId, setSelectedTemplateId] = useState(template.templateReferId ?? '');
  const [selectedLevelId, setSelectedLevelId] = useState(template.rebateLevel ?? '');
  const [rules, setRules] = useState<Model1RuleState[]>([]);

  // 配置状态上报：rule 串格式 "ruleId:commissionId|..."（buildRebateTraderCommissionRule 同口径）
  useEffect(() => {
    const ruleString = rules
      .filter(r => r.selectedCommissionId)
      .map(r => `${r.ruleId}:${r.selectedCommissionId}`)
      .join('|');
    onConfigChange?.({
      templateReferId: selectedTemplateId,
      rebateLevel: selectedLevelId,
      ruleString,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTemplateId, selectedLevelId, rules]);

  const { data: levelListData } = useGetRebateLevelList(1);
  const levelList = levelListData ?? [];

  const { data: templateListData } = useGetRebateSettingsTemplate(rebateType, {
    pageNum: 1,
    pageSize: 999,
  });
  const templateList = templateListData?.rows ?? [];

  // 快速连续切换层级/模板时并发加载，须 then 链式 + 代际守卫（React Query v5 并发 mutate
  // 吞 per-call onSuccess，且迟到响应不得覆盖当前层级数据）
  const ruleSeqRef = useRef(0);
  const { mutateAsync: getTraderList, isPending: loadingRules } = useGetTraderListForLevel();

  const loadRulesForLevel = useCallback(
    (levelId: string) => {
      if (!levelId) {
        setRules([]);
        return;
      }
      const seq = ++ruleSeqRef.current;
      getTraderList({ levelId, rebateType, commissionType, model: 1 })
        .then(data => {
          if (seq !== ruleSeqRef.current) return;
          setRules(
            (data ?? []).map(item => ({
              ruleId: item.ruleId,
              ruleName: item.ruleName,
              commissions: item.commissions ?? [],
              selectedCommissionId: parseCommissionRule(
                template.rebateTraderCommissionRule ?? '',
                item.ruleId,
              ),
            })),
          );
        })
        .catch(console.error);
    },
    [rebateType, commissionType, template.rebateTraderCommissionRule, getTraderList],
  );

  useEffect(() => {
    if (selectedLevelId) loadRulesForLevel(selectedLevelId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tpl = templateList.find(item => item.id === templateId);
    if (tpl) {
      setSelectedLevelId(tpl.rebateLevel ?? '');
      loadRulesForLevel(tpl.rebateLevel ?? '');
    }
  };

  const handleLevelChange = (levelId: string) => {
    setSelectedLevelId(levelId);
    loadRulesForLevel(levelId);
  };

  const updateRuleCommission = (ruleId: string, commissionId: string) => {
    setRules(prev =>
      prev.map(r => (r.ruleId === ruleId ? { ...r, selectedCommissionId: commissionId } : r)),
    );
  };

  const levelOptions = useMemo(
    () => levelList.map(l => ({ label: l.levelName, value: l.id })),
    [levelList],
  );
  const templateOptions = useMemo(
    () => templateList.map(tpl => ({ label: tpl.templateName, value: tpl.id })),
    [templateList],
  );

  return (
    <div className="flex flex-col gap-4">
      {/* 返佣类型 tab */}
      <div className="flex gap-2 border-b pb-2">
        {[
          { type: 1, label: t('front.promote.link.o') },
          { type: 2, label: t('front.promote.link.p') },
          { type: 3, label: t('front.promote.link.q') },
        ].map(tab => (
          <button
            key={tab.type}
            type="button"
            className={cn(
              'rounded px-4 py-1.5 text-sm',
              rebateType === tab.type
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted',
            )}
            onClick={() => onRebateTypeChange(tab.type)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 返佣模板 */}
      <div className="flex items-center text-sm">
        <Label className="text-muted-foreground shrink-0 basis-3/12">
          {t('front.promote.link.s')}
        </Label>
        <div className="basis-9/12">
          {editable ? (
            <RrhSelect
              className="max-w-72"
              options={templateOptions}
              value={selectedTemplateId}
              onValueChange={handleTemplateChange}
              placeholder={t('background.conditional.selection')}
              showRowValue={false}
            />
          ) : (
            <span>
              {templateList.find(tp => tp.id === selectedTemplateId)?.templateName || '—'}
            </span>
          )}
        </div>
      </div>

      {/* 返佣层级 */}
      <div className="flex items-center text-sm">
        <Label className="text-muted-foreground shrink-0 basis-3/12">
          {t('front.promote.link.r')}
        </Label>
        <div className="basis-9/12">
          {editable ? (
            <RrhSelect
              className="max-w-72"
              options={levelOptions}
              value={selectedLevelId}
              onValueChange={handleLevelChange}
              placeholder={t('user.reabte.setting.template14')}
              showRowValue={false}
            />
          ) : (
            <span>{levelList.find(l => l.id === selectedLevelId)?.levelName || '—'}</span>
          )}
        </div>
      </div>

      {/* 规则列表 */}
      {loadingRules ? (
        <div className="text-muted-foreground text-sm">{t('common.loading')}...</div>
      ) : (
        rules.map(rule => (
          <div key={rule.ruleId} className="flex items-center text-sm">
            <Label className="text-muted-foreground shrink-0 basis-3/12">{rule.ruleName}</Label>
            <div className="basis-9/12">
              {editable ? (
                <RrhSelect
                  className="max-w-72"
                  options={rule.commissions.map(c => ({ label: c.rebateGroupName, value: c.id }))}
                  value={rule.selectedCommissionId}
                  onValueChange={val => updateRuleCommission(rule.ruleId, val)}
                  placeholder={t('background.conditional.selection')}
                  showRowValue={false}
                />
              ) : (
                <span>
                  {rule.commissions.find(c => c.id === rule.selectedCommissionId)
                    ?.rebateGroupName || '—'}
                </span>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// TradeRebateCards (灵活独立定佣 paramFillType=3：交易返佣卡片式设置)
// ---------------------------------------------------------------------------

type TradeRebateTab = 'all' | 'yes' | 'no';

const TradeRebateCards = ({
  rules,
  userId,
  onRefreshRule,
}: {
  rules: UserTwoRuleState[];
  userId: string;
  onRefreshRule: (ruleId: string) => void;
}) => {
  const { t } = useTranslation();
  // 设置入口受链式专属权限门控（CAP-32315：commission1.edit → commissionChain.edit）
  const canEditChain = useHasPerm('system:customer:commissionChain.edit');
  const [tab, setTab] = useState<TradeRebateTab>('all');
  const [keyword, setKeyword] = useState('');
  const [chainEditOpen, setChainEditOpen] = useState(false);
  const [activeRuleId, setActiveRuleId] = useState('');

  const configuredCount = rules.filter(r => r.customValue !== '').length;

  const visibleRules = rules.filter(r => {
    if (tab === 'yes' && r.customValue === '') return false;
    if (tab === 'no' && r.customValue !== '') return false;
    if (keyword && !r.ruleName.toLowerCase().includes(keyword.toLowerCase())) return false;
    return true;
  });

  const openChainEdit = (ruleId: string) => {
    setActiveRuleId(ruleId);
    setChainEditOpen(true);
  };

  const tabOptions: { value: TradeRebateTab; label: string; count: number }[] = [
    { value: 'all', label: t('common.all'), count: rules.length },
    { value: 'yes', label: t('commissionRebateSettings.chain.configYes'), count: configuredCount },
    {
      value: 'no',
      label: t('commissionRebateSettings.chain.configNo'),
      count: rules.length - configuredCount,
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* 全部/已配置/未配置 三态 + 规则名搜索 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {tabOptions.map(op => (
            <button
              key={op.value}
              type="button"
              onClick={() => setTab(op.value)}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm',
                tab === op.value
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted',
              )}
            >
              {op.label}({op.count})
            </button>
          ))}
        </div>
        <Input
          className="h-8 w-56"
          value={keyword}
          placeholder={t('commissionRebateSettings.chain.searchPlaceholder')}
          onChange={e => setKeyword(e.target.value)}
        />
      </div>

      {/* 规则卡片列表 */}
      {visibleRules.length === 0 ? (
        <div className="text-muted-foreground py-6 text-center text-sm">{t('common.noData')}</div>
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {visibleRules.map(rule => {
            const unit = getUnit(
              rule.settleType,
              rule.settleUnit,
              rule.settleValue,
              rule.rebateType,
              t,
            );
            const configured = rule.customValue !== '';
            return (
              <div
                key={rule.ruleId}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="text-foreground truncate text-sm font-medium">
                    {rule.ruleName}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span
                      className={cn(
                        'size-2 rounded-full',
                        configured ? 'bg-emerald-500' : 'bg-muted-foreground/40',
                      )}
                    />
                    <span className="text-muted-foreground">
                      {configured
                        ? t('commissionRebateSettings.chain.configYes')
                        : t('commissionRebateSettings.chain.configNo')}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm">
                    {configured ? `${rule.customValue} ${unit}` : '—'}
                  </span>
                  {canEditChain && (
                    <button
                      type="button"
                      className="text-primary flex items-center gap-0.5 text-sm hover:underline"
                      onClick={() => openChainEdit(rule.ruleId)}
                    >
                      {t('commissionRebateSettings.chain.set')}
                      <ChevronRight className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ChainEditDialog
        open={chainEditOpen}
        onOpenChange={setChainEditOpen}
        traderId={activeRuleId}
        userId={userId}
        onSuccess={() => onRefreshRule(activeRuleId)}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Model2RebateSection (model=2 单个返佣类型区块)
// ---------------------------------------------------------------------------

const Model2RebateSection = ({
  userId,
  inviterId,
  levelId,
  rebateType,
  commissionType,
  paramFillType,
  rebateLevelSetting,
  editable,
  ready,
  onPayloadChange,
}: {
  userId: string;
  inviterId: string;
  levelId: string;
  rebateType: number;
  commissionType: number;
  paramFillType: number;
  rebateLevelSetting: string;
  editable: boolean;
  /** 数据就绪门槛：crmUser 与全局偏好均已加载后为 true，避免依赖分批就绪导致规则加载多轮竞态 */
  ready: boolean;
  /** 本人规则(userTwo[])+上级规则(upper[])状态上报（页面保存 payload 构建来源） */
  onPayloadChange?: (p: { userTwo: UserTwoRuleParam[]; upper: UpperRuleParam[] }) => void;
}) => {
  const { t } = useTranslation();
  const [userTwoRules, setUserTwoRules] = useState<UserTwoRuleState[]>([]);
  const [upperRules, setUpperRules] = useState<UpperInputRule[]>([]);
  // 加载代际守卫：levelId/inviterId 变化重入时丢弃上一轮迟到的响应，防止旧数据覆盖新回填
  const loadSeqRef = useRef(0);
  // 上级链只读查看（交易返佣行式「查看」按钮）
  const [inviterChainRuleId, setInviterChainRuleId] = useState('');
  const [inviterChainOpen, setInviterChainOpen] = useState(false);

  const openInviterChain = (ruleId: string) => {
    setInviterChainRuleId(ruleId);
    setInviterChainOpen(true);
  };

  // 注意：React Query v5 下同一 useMutation 实例并发 mutate 时，per-call onSuccess 只有
  // 最后一次调用会执行（并发回填会被吞）。逐规则并发加载必须用 mutateAsync().then()。
  const { mutateAsync: getTraderList, isPending: loadingTraders } = useGetTraderListForLevel();
  const { mutateAsync: getRuleGroups } = useGetRuleGroups();
  const { mutateAsync: getCustomRebate } = useGetCustomRebate();
  const { mutateAsync: getUpperInput } = useGetUpperInput();

  useEffect(() => {
    // 就绪门槛：levelId 来自 crmUser（异步），commissionType 来自全局偏好（异步）——
    // 两者分批就绪会让本 effect 多轮执行，早轮的 getCustomRebate 响应会被守卫丢弃
    // （值随机丢失），因此等 ready（crmUser+偏好均就绪）后才加载一次
    if (!levelId || !ready) {
      setUserTwoRules([]);
      setUpperRules([]);
      return;
    }

    const seq = ++loadSeqRef.current;
    getTraderList({ levelId, userId, model: 2, commissionType, upperId: inviterId || undefined })
      .then(traders => {
        if (seq !== loadSeqRef.current) return;
        const filtered = (traders ?? []).filter(tr => tr.rebateType === rebateType);
        const baseRules = filtered.map(tr => ({
          ruleId: tr.ruleId,
          ruleName: tr.ruleName,
          rebateType: tr.rebateType,
          settleType: tr.settleType,
          settleUnit: tr.settleUnit,
          settleValue: tr.settleValue,
          groupOptions: [],
          selectedAgencyId: '',
          selectedUserTwoId: '',
          customValue: '',
          maxRebate: null,
          minRebate: 0,
          totalRebate: null,
        }));
        setUserTwoRules(baseRules);

        filtered.forEach(tr => {
          // 旧版口径：仅交易返佣(rebateType=1)在自定义方案下走数字输入（getCustomRebate）；
          // 手续费/入金(rebateType 2/3)始终为佣金组下拉（getRuleGroups）
          if (commissionType === 2 && rebateType === 1) {
            // 自定义方案：加载自定义值和上下限（灵活独立定佣时 totalRebate=链路上限）
            getCustomRebate({
              rebateTraderId: tr.ruleId,
              userId,
              inviter: inviterId || undefined,
            })
              .then(res => {
                if (seq !== loadSeqRef.current) return;
                if (res?.code === 0 && res.data) {
                  setUserTwoRules(prev =>
                    prev.map(r =>
                      r.ruleId === tr.ruleId
                        ? {
                            ...r,
                            customValue: String(res.data.rebateValue ?? ''),
                            maxRebate: res.data.maxRebate,
                            minRebate: res.data.minRebate,
                            totalRebate: res.data.totalRebate ?? null,
                          }
                        : r,
                    ),
                  );
                } else if (res?.code !== 0) {
                  // 隐藏失败不再静默：与旧版 $.modal.msgError 同口径浮出
                  toast.error(res?.msg || t('common.AnErrorOccurred'));
                }
              })
              .catch(console.error);
          } else {
            // 佣金组方案：加载佣金组选项
            getRuleGroups({ levelId, model: 2, rebateTraderId: tr.ruleId, userId })
              .then(res => {
                if (seq !== loadSeqRef.current) return;
                if (res?.code === 0) {
                  setUserTwoRules(prev =>
                    prev.map(r => {
                      if (r.ruleId !== tr.ruleId) return r;
                      const sel = res.data.find(g => g.selected);
                      return {
                        ...r,
                        groupOptions: res.data,
                        selectedAgencyId: sel?.id ?? '',
                        selectedUserTwoId: sel?.userTwoId ?? '',
                      };
                    }),
                  );
                }
              })
              .catch(console.error);
          }
        });

        // 加载上级规则
        if (inviterId) {
          getUpperInput({ userId, levelId, upperId: inviterId })
            .then(res => {
              if (seq !== loadSeqRef.current) return;
              if (res?.code === 0) {
                setUpperRules((res.data ?? []).filter(r => r.rebateType === rebateType));
              }
            })
            .catch(console.error);
        }
      })
      .catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelId, inviterId, commissionType, ready]);

  const updateUserTwo = (ruleId: string, patch: Partial<UserTwoRuleState>) => {
    setUserTwoRules(prev => prev.map(r => (r.ruleId === ruleId ? { ...r, ...patch } : r)));
  };

  const updateUpperRule = (index: number, updated: UpperInputRule) => {
    setUpperRules(prev => prev.map((r, i) => (i === index ? updated : r)));
  };

  // 规则状态上报（saveModal2 payload 的 userTwo[]/upper[] 构建来源，字段口径对齐 CrmUserRebateTwoVO）
  useEffect(() => {
    // 旧版口径：仅交易返佣在自定义方案下提交 customRebateValue；手续费/入金始终佣金组形状
    const customNumeric = commissionType === 2 && rebateType === 1;
    const userTwo: UserTwoRuleParam[] = userTwoRules.map(r =>
      customNumeric
        ? {
            rebateTraderId: r.ruleId,
            customRebateValue: r.customValue === '' ? null : Number(r.customValue),
          }
        : {
            id: r.selectedUserTwoId || undefined,
            agencyId: r.selectedAgencyId || undefined,
            rebateTraderId: r.ruleId,
          },
    );
    const upper: UpperRuleParam[] = upperRules.map(r => ({
      id: r.isShow ? undefined : r.id,
      commissionAgencyId: r.commissionAgencyId,
      rebateType: r.rebateType,
      rebateTraderId: r.rebateTraderId,
      commissionGroupId: r.commissionGroupId,
      userId,
      traderIsChecked: r.traderChecked === 1,
      commissionValue: r.commissionValue,
      equalType: r.equalType,
      equalMoney: r.equalMoney,
      equalLimit: r.equalLimit,
      passType: r.passType,
      passMoney: r.passMoney,
      passLimit: r.passLimit,
    }));
    onPayloadChange?.({ userTwo, upper });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userTwoRules, upperRules, commissionType, rebateType, userId]);

  // 链式弹窗保存后按服务端数据刷新单张卡片（旧版 refreshTradeRebateRule 同款）。
  // 与上方注释一致：快速连续保存两条规则时两次刷新并发，必须 .then() 而非 per-call onSuccess
  const refreshRule = (ruleId: string) => {
    getCustomRebate({ rebateTraderId: ruleId, userId, inviter: inviterId || undefined })
      .then(res => {
        if (res?.code === 0 && res.data) {
          updateUserTwo(ruleId, {
            customValue: String(res.data.rebateValue ?? ''),
            maxRebate: res.data.maxRebate,
            minRebate: res.data.minRebate,
            totalRebate: res.data.totalRebate ?? null,
          });
        }
      })
      .catch(console.error);
  };

  // 灵活独立定佣：交易返佣区块切换为卡片式视图（唯一展示，隐藏行式规则与上级规则区）
  const isChainCardMode = commissionType === 2 && paramFillType === 3 && rebateType === 1;

  if (loadingTraders) {
    return <div className="text-muted-foreground py-2 text-sm">{t('common.loading')}...</div>;
  }
  if (!levelId) {
    return (
      <div className="text-muted-foreground py-2 text-sm">
        {t('user.reabte.setting.template14')}
      </div>
    );
  }

  if (isChainCardMode) {
    return <TradeRebateCards rules={userTwoRules} userId={userId} onRefreshRule={refreshRule} />;
  }

  return (
    <div className="flex flex-col gap-3">
      {/* 当前用户规则 */}
      {userTwoRules.map(rule => {
        const unit = getUnit(
          rule.settleType,
          rule.settleUnit,
          rule.settleValue,
          rule.rebateType,
          t,
        );
        return (
          <div
            key={rule.ruleId}
            className={cn('flex items-start gap-3 text-sm', !editable && 'cursor-not-allowed')}
          >
            <Label
              className={cn(
                'text-muted-foreground mt-2 shrink-0 basis-3/12',
                !editable && 'cursor-not-allowed',
              )}
            >
              {rule.ruleName}
            </Label>
            <div className="flex basis-9/12 flex-col gap-1">
              {commissionType === 2 && rebateType === 1 ? (
                (() => {
                  // 旧版口径：有上级时上限取 mode3 的 totalRebate（链路上限）/ 其余 maxRebate（上级已设值）；
                  // 有上级但上级未设（上限为空）→ 禁用并提示；无上级可自由编辑
                  const hasUpper = !!inviterId;
                  const cap = paramFillType === 3 ? rule.totalRebate : rule.maxRebate;
                  const upperNotSet = hasUpper && (cap === null || cap === undefined);
                  const inputDisabled =
                    !editable ||
                    paramFillType === 1 ||
                    // 灵活独立定佣(mode3)下行内输入恒禁用，仅链路弹窗可编辑（保存时不落库）
                    paramFillType === 3 ||
                    upperNotSet;
                  return (
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        className={cn('w-72', READONLY_FIELD_CLASS)}
                        disabled={inputDisabled}
                        value={rule.customValue}
                        min={rule.minRebate || 0}
                        max={cap ?? undefined}
                        placeholder={
                          upperNotSet ? t('crm.rebate.commission.uper.empty') : undefined
                        }
                        onChange={e => updateUserTwo(rule.ruleId, { customValue: e.target.value })}
                      />
                      {/* 单位/上限/查看按钮固定宽度列，查看按钮右对齐（旧版同款布局） */}
                      <span className="text-muted-foreground w-16 shrink-0 text-xs">{unit}</span>
                      <span className="text-muted-foreground w-20 shrink-0 text-xs">
                        {cap !== null && cap !== undefined
                          ? `${t('crm.rebate.commission.limit')}${cap}`
                          : ''}
                      </span>
                      {/* 交易返佣已配置值时展示上级链只读表格（旧版 editCustomGroup 同口径） */}
                      {rule.customValue !== '' && (
                        <RrhButton
                          size="sm"
                          variant="outline"
                          className="ml-auto shrink-0"
                          onClick={() => openInviterChain(rule.ruleId)}
                        >
                          {t('user.reabte.setting.template9')}
                        </RrhButton>
                      )}
                    </div>
                  );
                })()
              ) : (
                // 佣金组下拉：佣金组方案 + 手续费/入金（自定义方案下仍为佣金组，旧版同口径）
                <RrhSelect
                  className={cn('w-full max-w-72', READONLY_FIELD_CLASS)}
                  options={rule.groupOptions.map(g => ({
                    // 旧版口径（manage_template.html:1137）：price (佣金组: commissionGroupName)
                    label: `${g.price} (${t('crm.rebate.commissionGroup')}: ${g.commissionGroupName})`,
                    value: g.id,
                  }))}
                  value={rule.selectedAgencyId}
                  onValueChange={val => {
                    const group = rule.groupOptions.find(g => g.id === val);
                    updateUserTwo(rule.ruleId, {
                      selectedAgencyId: val,
                      selectedUserTwoId: group?.userTwoId ?? '',
                    });
                  }}
                  placeholder={t('user.reabte.setting.template8')}
                  showRowValue={false}
                  disabled={!editable}
                />
              )}
            </div>
          </div>
        );
      })}

      {/* 上级规则 */}
      {upperRules.length > 0 && (
        <div className="border-t pt-3">
          {upperRules.map((rule: UpperInputRule, index: number) => (
            <UpperRuleRow
              key={rule.id}
              rule={rule}
              editable={editable}
              rebateLevelSetting={rebateLevelSetting}
              onChange={updated => updateUpperRule(index, updated)}
            />
          ))}
        </div>
      )}

      {/* 上级链只读查看（交易返佣行式「查看」按钮） */}
      <InviterChainDialog
        open={inviterChainOpen}
        onOpenChange={setInviterChainOpen}
        rebateTraderId={inviterChainRuleId}
        userId={userId}
        inviterId={inviterId}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// RebateSettingPage (main)
// ---------------------------------------------------------------------------

export const RebateSettingPage = ({ userId }: { userId: string }) => {
  const { t } = useTranslation();

  // 返佣类型状态（model=1 时作为 tab 切换，model=2 时固定展示三种）
  const [rebateType, setRebateType] = useState<number>(1);

  /**
   * 初始页面数据组合查询（CAP-32160 对齐）：原 oneUserTemplateInfo/{rebateType}/{userId}
   * 是 Thymeleaf 视图端点（返回 HTML，无 JSON），改为等价 JSON 拼装——
   * model/rebateLevelSetting 走 sys_config getConfig，commissionType/paramFillType
   * 走全局偏好 getCommissionSetting（同源 sys.rebate.* key），用户维度走 getUserInfo。
   * 旧 hook useGetRebateSettingPageData 保留（allowlist 立案项），页面不再消费。
   */
  const { data: modelConfig, refetch: refetchModel } = useGetSysConfig(REBATE_MODEL_SETTING);
  const { data: levelSettingConfig, refetch: refetchLevelSetting } =
    useGetSysConfig(REBATE_LEVEL_SETTING);
  const { data: commissionSetting, refetch: refetchCommissionSetting } = useGetCommissionSetting({
    enabled: true,
  });
  const { data: userInfoRes, refetch: refetchUserInfo } = useGeCrmUserInfo(userId);
  const crmUser = userInfoRes?.data?.crmUser;

  const model = Number(modelConfig ?? 1);
  const commissionType = Number(commissionSetting?.data?.commissionType ?? 1);
  const paramFillType = Number(commissionSetting?.data?.paramFillType ?? 0);
  // 旧版口径：model=1 固定 '0'（隐藏平/越级），model=2 取 sys_config 层级设置
  const rebateLevelSetting = model === 1 ? '0' : String(levelSettingConfig ?? '0');

  const [editable, setEditable] = useState(false);

  // 归属与来源
  const [inviterId, setInviterId] = useState('');
  const [inviterName, setInviterName] = useState('');
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [sourceOptions, setSourceOptions] = useState<SpreadLinkItem[]>([]);

  // model=2 层级
  const [selectedLevelId, setSelectedLevelId] = useState('');

  // 从 getUserInfo 初始化归属/层级状态
  useEffect(() => {
    if (!crmUser) return;
    setInviterId(crmUser.inviter ?? '');
    setInviterName(userInfoRes?.data?.userInviter ?? '');
    setSelectedLevelId(crmUser.rebateLevelId ?? '');
    // 推荐来源回显用原始值（crmUser.source 是展示文案、sourceText 才是 code）
    setSelectedSourceId(crmUser.sourceText ?? '');
  }, [crmUser, userInfoRes]);

  const { data: levelListData } = useGetRebateLevelList(model);
  const levelList = levelListData ?? [];

  const { mutate: checkNotInviteBoss } = useCheckNotInviteBoss();
  const { mutate: checkSubUserGroupSetting } = useCheckSubUserGroupSetting();
  const { mutate: saveModel1, isPending: savingModel1 } = useSaveRebateSettingModel1();
  const { mutate: saveModel2, isPending: savingModel2 } = useSaveRebateSettingModel2();
  const { mutateAsync: getSpreadLinks } = useGetSpreadLinks();
  const { mutateAsync: getUserInviterLevel } = useGetUserInviterLevel();
  const { mutate: getUpperUserRebateTwo } = useGetUpperUserRebateTwo();

  // 上级选择 / 完整上级链 / model2 保存二次确认弹窗
  const [upperSelectOpen, setUpperSelectOpen] = useState(false);
  const [upperChainOpen, setUpperChainOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<SaveRebateSettingModel2Params | null>(null);

  // 子组件上报的配置状态（保存 payload 构建来源）
  const [model1Config, setModel1Config] = useState<{
    templateReferId: string;
    rebateLevel: string;
    ruleString: string;
  }>({ templateReferId: '', rebateLevel: '', ruleString: '' });
  // 各返佣类型区块上报的规则状态（按 rebateType 分桶，保存时合并为 upper[]/userTwo[]）
  const [model2RulesByType, setModel2RulesByType] = useState<
    Record<number, { userTwo: UserTwoRuleParam[]; upper: UpperRuleParam[] }>
  >({});

  const isSaving = savingModel1 || savingModel2;

  // 加载推荐来源列表（accountType=1 直客时 linkType=1，旧版 initSourceList 同口径）。
  // 快速连续切换上级时并发，须 then 链式 + 代际守卫（同上：并发 mutate 吞 per-call onSuccess）
  const sourceSeqRef = useRef(0);
  useEffect(() => {
    const seq = ++sourceSeqRef.current;
    getSpreadLinks({
      userId: inviterId || undefined,
      linkType: crmUser?.accountType === 1 ? 1 : undefined,
    })
      .then(res => {
        if (seq !== sourceSeqRef.current) return;
        if (res?.code === 0) setSourceOptions(res.rows ?? []);
      })
      .catch(console.error);
  }, [inviterId, crmUser?.accountType, getSpreadLinks]);

  const refetchAll = () => {
    refetchModel();
    refetchLevelSetting();
    refetchCommissionSetting();
    refetchUserInfo();
  };

  const handleCancel = () => {
    setEditable(false);
    refetchAll();
  };

  const doSave = () => {
    if (model === 1) {
      saveModel1(
        {
          // id 空：后端按 userId+rebateType 查已有记录 insert/update
          id: undefined,
          userId,
          rebateType,
          inviter: inviterId || undefined,
          source: selectedSourceId || undefined,
          rebateLevel: model1Config.rebateLevel || undefined,
          templateReferId: model1Config.templateReferId || undefined,
          rebateTraderCommissionRule: model1Config.ruleString || undefined,
        },
        {
          onSuccess: res => {
            if (res.code === 0) {
              toast.success(t('common.modifySuccess'));
              setEditable(false);
              refetchAll();
            } else {
              toast.error(res.msg || t('common.modifyFailed'));
            }
          },
        },
      );
    } else {
      // 合并三个返佣类型区块的规则状态（交易/手续费/入金）
      const mergedUpper = [1, 2, 3].flatMap(type => model2RulesByType[type]?.upper ?? []);
      const mergedUserTwo = [1, 2, 3].flatMap(type => model2RulesByType[type]?.userTwo ?? []);
      // 勾选启用的上级规则必须填佣金参数（后端 error11 同口径前置校验）
      const invalidUpper = mergedUpper.find(
        r => r.traderIsChecked && (r.commissionValue === null || r.commissionValue === undefined),
      );
      if (invalidUpper) {
        toast.error(t('user.rebate.setting.error11'));
        return;
      }
      const payload: SaveRebateSettingModel2Params = {
        userId,
        rebateLevel: selectedLevelId || undefined,
        inviter: inviterId || undefined,
        source: selectedSourceId || undefined,
        upper: mergedUpper,
        userTwo: mergedUserTwo,
      };
      // code=0 表示存在未被新佣金组覆盖的下级孤儿设置，需二次确认后才提交
      checkSubUserGroupSetting(payload, {
        onSuccess: checkRes => {
          if (checkRes.code === 0) {
            setPendingPayload(payload);
            setConfirmOpen(true);
            return;
          }
          saveModel2(payload, {
            onSuccess: saveRes => {
              if (saveRes.code === 0) {
                toast.success(t('common.modifySuccess'));
                setEditable(false);
                refetchAll();
              } else {
                toast.error(saveRes.msg || t('common.modifyFailed'));
              }
            },
          });
        },
      });
    }
  };

  const savePending = () => {
    if (!pendingPayload) return;
    saveModel2(pendingPayload, {
      onSuccess: saveRes => {
        if (saveRes.code === 0) {
          toast.success(t('common.modifySuccess'));
          setEditable(false);
          refetchAll();
        } else {
          toast.error(saveRes.msg || t('common.modifyFailed'));
        }
      },
    });
    setConfirmOpen(false);
    setPendingPayload(null);
  };

  const handleConfirm = () => {
    if (inviterId && inviterId === userId) {
      toast.error(t('role.source.i'));
      return;
    }
    if (inviterId) {
      checkNotInviteBoss(
        { userId, inviterId },
        {
          onSuccess: valid => {
            if (!valid) {
              toast.error(t('role.source.j'));
              return;
            }
            doSave();
          },
        },
      );
    } else {
      doSave();
    }
  };

  // 切换上级后：展示「姓名 (showId) - 层级名(N级)」并重载上级规则（model=2）
  const handleInviterChange = async (id: string, name: string) => {
    setInviterId(id);
    setInviterName(name);
    if (id) {
      try {
        const levelRes = await getUserInviterLevel({ userId: id });
        if (levelRes?.code === 0 && levelRes.data) {
          const d = levelRes.data;
          const base = `${d.lastName ?? ''}${d.name ? ` ${d.name}` : ''} (${d.showId ?? ''})`;
          setInviterName(
            d.crmRebateLevel
              ? `${base} - ${d.crmRebateLevel.levelName}(${d.crmRebateLevel.level}${t('sys.common.level')})`
              : base,
          );
        }
      } catch (error) {
        console.error(error);
      }
    }
    if (model === 2 && selectedLevelId && id) {
      getUpperUserRebateTwo(
        { upperUserId: id, levelId: selectedLevelId },
        {
          onSuccess: () => {
            /* Model2RebateSection 内部通过 useEffect([inviterId]) 自动刷新 */
          },
        },
      );
    }
  };

  // 上级选择弹窗（原代码打开 /system/crmUser/dialog?route=1&userId=... Thymeleaf 弹窗页）
  const handleSelectInviter = () => {
    setUpperSelectOpen(true);
  };

  const handleUpperSelected = (user: CrmUserItem) => {
    const displayName = `${user.lastName ?? ''}${user.name ? ` ${user.name}` : ''} (${user.showId ?? ''})`;
    void handleInviterChange(user.id, displayName);
  };

  const handleClearInviter = () => {
    setInviterId('');
    setInviterName('');
    setSelectedSourceId('');
  };

  const levelOptions = useMemo(
    () => levelList.map(l => ({ label: l.levelName, value: l.id })),
    [levelList],
  );

  // 初始数据就绪门槛：model/commissionType/paramFillType 等来自多路异步（getConfig×2 +
  // getCommissionSetting + getUserInfo），未就绪前渲染默认值会导致 model=1 短暂闪现
  // （误挂载模板模式并触发模板列表请求），就绪前统一显示 loading
  const dataReady =
    modelConfig !== undefined &&
    levelSettingConfig !== undefined &&
    commissionSetting !== undefined &&
    userInfoRes !== undefined;

  if (!dataReady) {
    return <div className="text-muted-foreground py-2 text-sm">{t('common.loading')}...</div>;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* 操作按钮栏 */}
      <div className="flex justify-end gap-2">
        {!editable ? (
          <RrhButton Icon={<PenLine />} onClick={() => setEditable(true)}>
            {t('common.Edit')}
          </RrhButton>
        ) : (
          <>
            <RrhButton variant="outline" onClick={handleCancel} disabled={isSaving}>
              {t('common.Cancel')}
            </RrhButton>
            <RrhButton onClick={handleConfirm} loading={isSaving}>
              {t('common.Confirm')}
            </RrhButton>
          </>
        )}
      </div>

      {/* 归属与来源 */}
      <AttributionSection
        inviterId={inviterId}
        inviterName={inviterName}
        registerSourceText={crmUser?.registerSourceText ?? ''}
        sourceOptions={sourceOptions}
        selectedSourceId={selectedSourceId}
        sourceDisplayText={crmUser?.source ?? ''}
        editable={editable}
        onSourceChange={setSelectedSourceId}
        onClearInviter={handleClearInviter}
        onSelectInviter={handleSelectInviter}
        onViewUpperChain={inviterId ? () => setUpperChainOpen(true) : undefined}
      />

      {/* 返佣配置主区块 */}
      <RrhCard title={t('front.crm.user.info.i')}>
        {model === 1 ? (
          // model=1：模板模式（crmUserRebateTemplate 回显暂无 JSON 端点，
          // 空记录时 id 空提交，后端按 userId+rebateType 查已有记录 insert/update）
          <Model1Config
            rebateType={rebateType}
            editable={editable}
            template={{
              id: null,
              userId: null,
              rebateType: 1,
              templateReferId: null,
              rebateLevel: null,
              rebateTraderCommissionRule: null,
            }}
            commissionType={commissionType}
            onRebateTypeChange={setRebateType}
            onConfigChange={setModel1Config}
          />
        ) : (
          // model=2：直接配置模式
          <div className="flex flex-col gap-6">
            {/* 返佣层级选择 */}
            <div className="flex items-center text-sm">
              <Label className="text-muted-foreground shrink-0 basis-3/12">
                {t('front.promote.link.r')}
              </Label>
              <div className="basis-9/12">
                {editable ? (
                  <RrhSelect
                    className="max-w-72"
                    options={levelOptions}
                    value={selectedLevelId}
                    onValueChange={setSelectedLevelId}
                    placeholder={t('user.reabte.setting.template14')}
                    showRowValue={false}
                  />
                ) : (
                  <span>{levelList.find(l => l.id === selectedLevelId)?.levelName || '—'}</span>
                )}
              </div>
            </div>

            {/* 三种返佣类型区块 */}
            {[
              { rebateType: 1, title: t('front.promote.link.o') },
              { rebateType: 2, title: t('front.promote.link.p') },
              { rebateType: 3, title: t('front.promote.link.q') },
            ].map(section => {
              // 灵活独立定佣模式标签（旧版交易返佣 ibox 标题旁 mode tag）
              const showModeTag =
                section.rebateType === 1 && commissionType === 2 && paramFillType === 3;
              return (
                <RrhCard
                  key={section.rebateType}
                  title={showModeTag ? undefined : section.title}
                  TitleDom={
                    showModeTag ? (
                      <h2 className="text-normal flex items-center gap-2 py-1.5 text-base font-bold md:py-3 md:text-lg">
                        {section.title}
                        <Badge variant="secondary" className="font-normal">
                          {t('commissionRebateSettings.chain.modeTag')}
                        </Badge>
                      </h2>
                    ) : undefined
                  }
                  className="border"
                >
                  <Model2RebateSection
                    userId={userId}
                    inviterId={inviterId}
                    levelId={selectedLevelId}
                    rebateType={section.rebateType}
                    commissionType={commissionType}
                    paramFillType={paramFillType}
                    rebateLevelSetting={rebateLevelSetting}
                    editable={editable}
                    ready={!!crmUser && !!commissionSetting}
                    onPayloadChange={p =>
                      setModel2RulesByType(prev => ({ ...prev, [section.rebateType]: p }))
                    }
                  />
                </RrhCard>
              );
            })}
          </div>
        )}
      </RrhCard>

      {/* 上级选择弹窗（model=2 已选层级时按层级过滤候选） */}
      <UpperSelectDialog
        open={upperSelectOpen}
        onOpenChange={setUpperSelectOpen}
        userId={userId}
        levelId={model === 2 ? selectedLevelId : undefined}
        onSelect={handleUpperSelected}
      />

      {/* 查看完整上级链弹窗（CAP-32291） */}
      <UpperChainDialog
        open={upperChainOpen}
        onOpenChange={setUpperChainOpen}
        inviterId={inviterId}
        showLevel={model === 2}
      />

      {/* model2 保存二次确认：存在未被新佣金组覆盖的下级孤儿设置 */}
      <RrhDialog
        title={t('common.Confirm')}
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        variant="small"
        type="view"
        onConfirm={savePending}
      >
        <div className="text-center text-sm">{t('crm.user.setting.rebate.tip.title')}</div>
        <div className="text-muted-foreground mt-2 text-center text-xs">
          {t('crm.user.setting.rebate.tip.desc')}
        </div>
      </RrhDialog>
    </div>
  );
};
