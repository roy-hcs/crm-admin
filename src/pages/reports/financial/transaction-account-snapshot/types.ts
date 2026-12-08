import type { BasicParams, BasicRes } from '@/api/types';

/** 快照生成方式：1-系统定时快照，2-MT 历史报告 */
export type SnapshotGeneratedMode = '1' | '2';

/** 快照类型：1-定时/历史报告快照，2-事件触发快照 */
export type SnapshotType = 1 | 2;

export const SNAPSHOT_GENERATED_TIME_KEY = 'crm.deal.account.log.generated.time';
export const SNAPSHOT_GENERATED_MODE_KEY = 'crm.deal.account.log.generated.mode';

/** 历史数据未配置 mode 时后端默认按系统定时快照处理 */
export const DEFAULT_SNAPSHOT_GENERATED_MODE: SnapshotGeneratedMode = '1';

/** 偏好设置里入金/出金为强制快照事件 */
export const MANDATORY_TRIGGERING_EVENTS = ['2', '3'] as const;

export const ACCOUNT_TYPE_OPTIONS = [
  { value: '1', labelKey: 'common.live' },
  { value: '2', labelKey: 'common.demo' },
] as const;

/** 字典接口未就绪时的兜底选项，labelKey 由前端 i18n 解析，不使用英文兜底 */
export const FALLBACK_TRIGGERING_EVENTS = [
  {
    dictValue: '1',
    dictLabel: '每日快照',
    labelKey: 'transactionAccountSnapshotPage.triggeringEventOptions.1',
  },
  {
    dictValue: '2',
    dictLabel: '入金成功',
    labelKey: 'transactionAccountSnapshotPage.triggeringEventOptions.2',
  },
  {
    dictValue: '3',
    dictLabel: '出金成功',
    labelKey: 'transactionAccountSnapshotPage.triggeringEventOptions.3',
  },
  {
    dictValue: '4',
    dictLabel: '信用金发放',
    labelKey: 'transactionAccountSnapshotPage.triggeringEventOptions.4',
  },
  {
    dictValue: '5',
    dictLabel: '信用金回收',
    labelKey: 'transactionAccountSnapshotPage.triggeringEventOptions.5',
  },
  {
    dictValue: '6',
    dictLabel: 'CopyTrading创建信号源',
    labelKey: 'transactionAccountSnapshotPage.triggeringEventOptions.6',
  },
  {
    dictValue: '7',
    dictLabel: 'CopyTrading关闭信号源',
    labelKey: 'transactionAccountSnapshotPage.triggeringEventOptions.7',
  },
  {
    dictValue: '8',
    dictLabel: 'CopyTrading订阅成功',
    labelKey: 'transactionAccountSnapshotPage.triggeringEventOptions.8',
  },
  {
    dictValue: '9',
    dictLabel: 'CopyTrading取消订阅',
    labelKey: 'transactionAccountSnapshotPage.triggeringEventOptions.9',
  },
] as const;

export interface TriggeringEventOption {
  dictValue: string;
  dictLabel: string;
  labelKey?: string;
}

export interface TradingAccountSnapshotParams extends BasicParams {
  account?: string;
  params: {
    /** 后端读取 params[servers]，逗号分隔的服务器 ID */
    servers?: string;
    /** 后端读取 params[triggeringEvent]，逗号分隔的事件字典值 */
    triggeringEvent?: string;
    createTimeStart?: string;
    createTimeEnd?: string;
    /** 后端已声明的 MT 时间范围参数，见后端待确认清单 */
    mtTimeStart?: string;
    mtTimeEnd?: string;
  };
}

export interface TradingAccountSnapshotItem {
  id: string | number;
  serverName: string | null;
  account: string | null;
  currency: string | null;
  triggeringEvent: string | number | null;
  createTime: string | null;
  balance: number | string | null;
  changeAmount: number | string | null;
  equity: number | string | null;
  credit: number | string | null;
  usedMargin: number | string | null;
  freeMargin: number | string | null;
  marginLevel: number | string | null;
  lever: number | string | null;
  positionOrders: number | string | null;
  positionLots: number | string | null;
  floatingPl: number | string | null;
  /** 以下为后端新增字段，历史数据可能为空 */
  mtTime?: string | null;
  snapshotType?: number | string | null;
  tradingVolume?: number | string | null;
  profit?: number | string | null;
  commission?: number | string | null;
  swaps?: number | string | null;
}

export type TradingAccountSnapshotRes = BasicRes<TradingAccountSnapshotItem>;

export interface PreferenceSetting {
  accountType: string;
  triggeringEvent: string;
  crmTriggeringEvents?: TriggeringEventOption[];
}

export interface SaveLogGeneratedTimeParams {
  time: string;
  mode: SnapshotGeneratedMode;
}

export interface SavePreferenceSettingParams {
  accountType: string;
  triggeringEvent: string;
}

export interface SaveMeritIndexSettingParams {
  dealAccountStatistic: string;
  ibDataOverview: string;
  ibPerformanceOverview: string;
  formula: string;
}
