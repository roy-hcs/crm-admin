/**
 * 交易账号快照接口层
 *
 * 已核实后端端点（xbroker-crm-service / CrmDealAccountLogController）：
 * - POST /system/crmDealAccountLog/list                分页列表
 * - POST /system/crmDealAccountLog/export              导出
 * - POST /system/crmDealAccountLog/saveLogGeneratedTime 每日快照时间 + 生成方式
 * - GET  /system/crmDealAccountLog/getPreferenceSetting 偏好设置（含触发事件字典）
 * - POST /system/crmDealAccountLog/savePreferenceSetting 保存偏好设置
 * - POST /system/crmDealAccountLog/saveMeritIndexSetting 保存价值指标配置
 * - GET  /system/config/getConfig                      读取快照时间/生成方式配置
 */
import {
  API_BASE_URL,
  apiFormPost,
  apiFormPostCustom,
  apiGet,
  type FormParams,
} from '@/api/client';
import {
  DEFAULT_SNAPSHOT_GENERATED_MODE,
  SNAPSHOT_GENERATED_MODE_KEY,
  SNAPSHOT_GENERATED_TIME_KEY,
  type PreferenceSetting,
  type SaveLogGeneratedTimeParams,
  type SaveMeritIndexSettingParams,
  type SavePreferenceSettingParams,
  type SnapshotGeneratedMode,
  type TradingAccountSnapshotParams,
  type TradingAccountSnapshotRes,
} from './types';

/**
 * getConfig 返回的是纯文本（如 00:00），不能用 response.json() 解析，
 * 否则非数字配置会解析失败并被兜底成空值。
 */
async function getConfigValue(key: string, fallback: string): Promise<string> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/system/config/getConfig?key=${encodeURIComponent(key)}`,
      { credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' } },
    );
    if (response.redirected) {
      window.location.href = response.url;
      return fallback;
    }
    if (!response.ok) return fallback;
    return (await response.text()).trim() || fallback;
  } catch {
    return fallback;
  }
}

/**
 * 后端 mapper 对 params 里的字段只判断 != null，空串会被当作有效条件，
 * 生成 server in ('') / create_time < '' 这类把结果全部过滤掉的条件。
 * 提交前把空值字段整个去掉。
 */
function toRequestParams(params: TradingAccountSnapshotParams): FormParams {
  const filtered = Object.fromEntries(
    Object.entries(params.params).filter(([, value]) => value !== undefined && value !== ''),
  );
  return {
    ...params,
    account: params.account || undefined,
    params: filtered,
  };
}

export async function fetchSnapshotList(
  params: TradingAccountSnapshotParams,
): Promise<TradingAccountSnapshotRes> {
  return apiFormPostCustom<TradingAccountSnapshotRes>(
    '/system/crmDealAccountLog/list',
    toRequestParams(params),
  );
}

export async function exportSnapshot(params: TradingAccountSnapshotParams) {
  return apiFormPost('/system/crmDealAccountLog/export', toRequestParams(params));
}

export async function getSnapshotGeneratedTime(): Promise<string> {
  return getConfigValue(SNAPSHOT_GENERATED_TIME_KEY, '');
}

export async function getSnapshotGeneratedMode(): Promise<SnapshotGeneratedMode> {
  const value = await getConfigValue(SNAPSHOT_GENERATED_MODE_KEY, DEFAULT_SNAPSHOT_GENERATED_MODE);
  return value === '2' ? '2' : '1';
}

export async function saveLogGeneratedTime(params: SaveLogGeneratedTimeParams) {
  return apiFormPost(
    '/system/crmDealAccountLog/saveLogGeneratedTime',
    params as unknown as FormParams,
  );
}

export async function getPreferenceSetting(): Promise<PreferenceSetting> {
  const res = await apiGet<PreferenceSetting>('/system/crmDealAccountLog/getPreferenceSetting');
  if (res.code !== 0) throw new Error(res.msg || 'getPreferenceSetting failed');
  return {
    accountType: res.data?.accountType ?? '',
    triggeringEvent: res.data?.triggeringEvent ?? '',
    crmTriggeringEvents: res.data?.crmTriggeringEvents ?? [],
  };
}

export async function savePreferenceSetting(params: SavePreferenceSettingParams) {
  return apiFormPost(
    '/system/crmDealAccountLog/savePreferenceSetting',
    params as unknown as FormParams,
  );
}

export async function saveMeritIndexSetting(params: SaveMeritIndexSettingParams) {
  return apiFormPost(
    '/system/crmDealAccountLog/saveMeritIndexSetting',
    params as unknown as FormParams,
  );
}
