import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { RrhDialog } from '@/components/common/RrhDialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  ChainNodeItem,
  useChainDetail,
  useGetRebateTraderDealDetail,
  useSaveChain,
} from '@/api/hooks/rebate';

type ChainUnitTraderInfo = {
  rebateType: number;
  settleType: number;
  settleUnit: string;
  settleValue: number;
};

/**
 * 单位口径与账户详情卡片 getUnit 同口径（旧版 chainEdit.html chainUnitPre/Full）：
 * 非交易返佣为百分比；交易返佣按结算方式取 数额/点，结算单位为 每手/每订单/每合约
 */
function chainUnitPre(trader: ChainUnitTraderInfo, t: (key: string) => string): string {
  if (String(trader.rebateType) !== '1') return '%';
  return String(trader.settleType) === '1'
    ? t('commissionRebateSettings.chain.unitAmount')
    : t('commissionRebateSettings.chain.unitPoints');
}

function chainUnitFull(trader: ChainUnitTraderInfo, t: (key: string) => string): string {
  if (String(trader.rebateType) !== '1') return '%';
  const sval = trader.settleValue > 1 ? String(trader.settleValue) : '';
  const suffixMap: Record<string, string> = {
    '0': `${sval}${t('commissionRebateSettings.chain.unitPerLot')}`,
    '1': t('commissionRebateSettings.chain.unitPerOrder'),
    '2': `${sval}${t('commissionRebateSettings.chain.unitPerContract')}`,
  };
  const suffix = suffixMap[trader.settleUnit] ?? t('commissionRebateSettings.chain.unitPerLot');
  return `${chainUnitPre(trader, t)}/${suffix}`;
}

/** 输入限制最多 2 位小数（与旧版 limitDecimal2 同口径） */
function limitDecimal2(value: string): string {
  if (value === '') return '';
  const fixed = value.match(/\d*\.?\d{0,2}/);
  return fixed ? fixed[0] : '';
}

/** 节点显示名：姓 + 名（旧版 fullName 口径） */
function nodeDisplayName(node: ChainNodeItem): string {
  return `${node.lastName ?? ''}${node.name ? ` ${node.name}` : ''}`.trim();
}

type ChainEditDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  traderId: string;
  userId: string;
  /** 保存成功后回调（宿主刷新列表/卡片） */
  onSuccess?: () => void;
};

/**
 * 链式返佣编辑弹窗（灵活独立定佣 paramFillType=3）。
 * 规格基线：旧后台 chainEdit.html（CAP-31887）——返佣上限 + 逐级实得参数时间轴 + 合计校验，
 * 提交 POST /saveChain（载荷字段 commissionValue；operator/paramFillType 由后端注入）。
 * 交易返佣设置 tab（账户详情卡片视图）与灵活独立定佣列表页共用本组件。
 */
export const ChainEditDialog = ({
  open,
  onOpenChange,
  traderId,
  userId,
  onSuccess,
}: ChainEditDialogProps) => {
  const { t } = useTranslation();
  const [totalRebate, setTotalRebate] = useState('');
  const [nodeValues, setNodeValues] = useState<Record<string, string>>({});

  const { data: ruleDetail } = useGetRebateTraderDealDetail(traderId, {
    enabled: open && !!traderId,
  });
  const { data: chainRes, isLoading: chainLoading } = useChainDetail(
    { traderId, userId },
    { enabled: open && !!traderId && !!userId },
  );
  const { mutateAsync: saveChain, isPending } = useSaveChain();

  const trader = ruleDetail?.data?.crmRebateTrader;
  const nodes = useMemo(() => chainRes?.data?.nodes ?? [], [chainRes]);

  // 弹窗打开且链路数据到达时回填；关闭时清空输入状态
  useEffect(() => {
    if (!open) {
      setTotalRebate('');
      setNodeValues({});
      return;
    }
    if (chainRes?.data) {
      setTotalRebate(chainRes.data.totalRebate == null ? '' : String(chainRes.data.totalRebate));
      const values: Record<string, string> = {};
      (chainRes.data.nodes ?? []).forEach(n => {
        values[n.userId] = n.commissionValue == null ? '' : String(n.commissionValue);
      });
      setNodeValues(values);
    }
  }, [chainRes, open]);

  const currentNode = nodes.find(n => n.current);

  const sum = useMemo(() => {
    const total = Object.values(nodeValues).reduce((acc, v) => {
      const num = parseFloat(v);
      return acc + (Number.isFinite(num) ? num : 0);
    }, 0);
    return Math.round(total * 100) / 100;
  }, [nodeValues]);

  const exceedSum =
    totalRebate !== '' && Number.isFinite(parseFloat(totalRebate)) && sum > parseFloat(totalRebate);

  const unit = trader ? chainUnitPre(trader, t) : '';
  const fullUnit = trader ? chainUnitFull(trader, t) : '';

  const handleTotalBlur = () => {
    if (totalRebate !== '' && parseFloat(totalRebate) < 0) {
      toast.warning(t('commissionRebateSettings.chain.totalNegative'));
      setTotalRebate('');
    }
  };

  const handleValueBlur = (uid: string) => {
    const v = nodeValues[uid] ?? '';
    if (v === '') return;
    if (parseFloat(v) < 0) {
      toast.warning(t('commissionRebateSettings.chain.valueNegative'));
      setNodeValues(prev => ({ ...prev, [uid]: '' }));
      return;
    }
    const num = parseFloat(v);
    if (!Number.isInteger(num)) {
      setNodeValues(prev => ({ ...prev, [uid]: num.toFixed(2) }));
    }
  };

  const onClose = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setTotalRebate('');
      setNodeValues({});
    }
  };

  const onSubmit = async () => {
    // 校验链对齐旧版 chainEdit.html submitHandler
    if (nodes.length === 0) {
      toast.error(t('commissionRebateSettings.chain.empty'));
      return;
    }
    if (totalRebate === '') {
      toast.warning(t('commissionRebateSettings.chain.totalEmpty'));
      return;
    }
    if (parseFloat(totalRebate) < 0) {
      toast.warning(t('commissionRebateSettings.chain.totalNegative'));
      return;
    }
    const nodeList: { userId: string; commissionValue: number }[] = [];
    for (const node of nodes) {
      const v = nodeValues[node.userId] ?? '';
      if (v !== '' && parseFloat(v) < 0) {
        toast.warning(t('commissionRebateSettings.chain.valueNegative'));
        return;
      }
      nodeList.push({
        userId: node.userId,
        commissionValue: v === '' ? 0 : parseFloat(v),
      });
    }
    if (sum > parseFloat(totalRebate)) {
      toast.warning(t('commissionRebateSettings.chain.sumExceeds'));
      return;
    }

    try {
      const res = await saveChain({
        anchorUserId: userId,
        traderId,
        totalRebate: parseFloat(totalRebate),
        nodes: nodeList,
      });
      if (res?.code === 0) {
        toast.success(t('common.success'));
        onClose(false);
        onSuccess?.();
        return;
      }
      toast.error(res?.msg || t('common.AnErrorOccurred'));
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <RrhDialog
      title={t('commissionRebateSettings.chain.editTitle')}
      open={open}
      onOpenChange={onClose}
      onConfirm={onSubmit}
      confirmText={t('commissionRebateSettings.chain.save')}
      variant="large"
      type="submit"
      formLoading={chainLoading || isPending}
    >
      <div className="flex flex-col gap-3">
        {/* 锚点信息：姓名 · ID showId */}
        {currentNode && (
          <div className="text-muted-foreground text-sm">
            {nodeDisplayName(currentNode)}
            {currentNode.showId
              ? ` · ${t('commissionRebateSettings.chain.idLabel')} ${currentNode.showId}`
              : ''}
          </div>
        )}

        {/* 规则名 + 模式标签 + 单位提示 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-foreground font-semibold">{trader?.ruleName ?? ''}</span>
            <Badge variant="secondary" className="font-normal">
              {t('commissionRebateSettings.chain.modeTag')}
            </Badge>
          </div>
          <span className="text-muted-foreground text-sm">{fullUnit}</span>
        </div>

        {/* 返佣上限 */}
        <div className="rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <span className="font-semibold">{t('commissionRebateSettings.chain.limit')}</span>
            <div className="flex w-40 items-center gap-2">
              <Input
                type="number"
                min={0}
                value={totalRebate}
                placeholder={t('commissionRebateSettings.chain.limitPlaceholder')}
                onChange={e => setTotalRebate(limitDecimal2(e.target.value))}
                onBlur={handleTotalBlur}
              />
              <span className="text-muted-foreground shrink-0 text-xs">{unit}</span>
            </div>
          </div>
          <div className="mt-2 border-t pt-2" />
          <div className="text-muted-foreground mt-2 mb-1 text-xs">
            {t('commissionRebateSettings.chain.headTip')}
          </div>

          {/* 链路节点时间轴（顶层→本人） */}
          {nodes.length === 0 ? (
            <div className="text-muted-foreground py-6 text-center text-sm">
              {t('commissionRebateSettings.chain.empty')}
            </div>
          ) : (
            <div>
              {nodes.map((node, idx) => {
                const name = nodeDisplayName(node);
                const subParts: string[] = [];
                if (!node.current) {
                  subParts.push(
                    node.topOffset === 1
                      ? t('commissionRebateSettings.chain.nodeDirect')
                      : t('commissionRebateSettings.chain.nodeUpLevel', {
                          n: node.topOffset ?? '',
                        }),
                  );
                }
                if (node.rebateLevelName) subParts.push(node.rebateLevelName);
                if (node.showId) {
                  subParts.push(`${t('commissionRebateSettings.chain.idLabel')} ${node.showId}`);
                }
                return (
                  <div
                    key={node.userId}
                    className={cn(
                      'relative flex items-start gap-3 py-3',
                      idx < nodes.length - 1 &&
                        'after:border-border after:absolute after:top-10 after:-bottom-3 after:left-[7px] after:border-l after:border-dashed',
                    )}
                  >
                    <span
                      className={cn(
                        'border-primary z-1 mt-2 size-3.5 shrink-0 rounded-full border-2',
                        node.current ? 'bg-primary' : 'bg-background',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-foreground text-sm font-semibold">{name}</span>
                        {node.current && (
                          <Badge
                            variant="outline"
                            className="border-primary/40 text-primary font-normal"
                          >
                            {t('commissionRebateSettings.chain.nodeCurrent')}
                          </Badge>
                        )}
                      </div>
                      {subParts.length > 0 && (
                        <div className="text-muted-foreground mt-1 text-xs">
                          {subParts.join(' · ')}
                        </div>
                      )}
                    </div>
                    <div className="flex w-40 shrink-0 items-center gap-2">
                      <Input
                        type="number"
                        min={0}
                        value={nodeValues[node.userId] ?? ''}
                        placeholder={t('commissionRebateSettings.chain.valuePlaceholder')}
                        onChange={e =>
                          setNodeValues(prev => ({
                            ...prev,
                            [node.userId]: limitDecimal2(e.target.value),
                          }))
                        }
                        onBlur={() => handleValueBlur(node.userId)}
                      />
                      <span className="text-muted-foreground shrink-0 text-xs">{unit}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 链路合计条 */}
          <div
            className={cn(
              'bg-muted mt-3 flex items-center justify-between rounded-lg px-4 py-3 text-sm',
              exceedSum && 'text-red-500',
            )}
          >
            <span>{t('commissionRebateSettings.chain.sum')}</span>
            <span className={cn('font-bold', exceedSum && 'text-red-500')}>{sum.toFixed(2)}</span>
          </div>
        </div>
      </div>
    </RrhDialog>
  );
};
