/**
 * 个性化汇率 · 本地 Mock（仅在显式开启时生效）
 *
 * 用途：后端已在 CAP-32170 补上 `applicableUserSettings` 回显（`/list` 每行带回聚合配置），
 * 但本地连不上测试环境时仍需一份数据把「列表 → 编辑 → 回显 → 提交」整条链路跑通，
 * 这里给一份只读样例（含三种适用类型组合，覆盖回显分支）。
 *
 * 安全闸门（三条，缺一不可）：
 *   ① 开关默认关闭，只有 `VITE_PERSONALIZED_RATE_MOCK=1` 时 `isPersonalizedRateMockEnabled` 为真；
 *   ② 只替换**列表读取**，写接口（add / edit / remove / updateStatus）永远走真实后端；
 *   ③ 开启时在控制台打印一次醒目警告，避免误以为是线上数据。
 *
 * Mock 行里的 id 是负数占位值，对它们做编辑/删除/启停会直接被后端拒绝 —— 这是刻意的：
 * 宁可报错，也不要让 Mock 数据被当成真实配置写进后端。
 */
import type { ApplicableUserSettingsPayload, PersonalizedRateItem } from './types';

export const isPersonalizedRateMockEnabled: boolean =
  import.meta.env.VITE_PERSONALIZED_RATE_MOCK === '1';

let warned = false;

/** 开启 Mock 时的单次告警（避免每帧刷屏） */
export function warnPersonalizedRateMock(): void {
  if (!isPersonalizedRateMockEnabled || warned) return;
  warned = true;
  console.warn(
    '[personalized-rate] 已启用本地 Mock 列表（VITE_PERSONALIZED_RATE_MOCK=1）：' +
      '数据为只读样例，写操作仍会打到真实后端并失败，请勿据此判断线上配置。',
  );
}

const MOCK_SETTINGS_BY_ID: Record<string, ApplicableUserSettingsPayload> = {
  '-1': { applicableMode: 1, applicableTypes: [2], roles: ['1'] },
  '-2': { applicableMode: 1, applicableTypes: [6], countryId: '1' },
  '-3': {
    applicableMode: 1,
    applicableTypes: [3, 7],
    userIds: ['10001'],
    tags: ['3'],
  },
};

/** 只读样例列表（3 行，覆盖角色 / 国家 / 用户+标签三种适用类型组合） */
export const MOCK_PERSONALIZED_RATE_ROWS: PersonalizedRateItem[] = [
  {
    id: -1,
    exchangeRateId: 101,
    sCurrency: 'USD',
    tCurrency: 'EUR',
    sort: 30,
    inRate: 0.92135,
    outRate: 0.93135,
    status: 2,
    applicableUserCount: 12,
    updateTime: '2026-12-10 10:00:00',
    applicableUserSettings: MOCK_SETTINGS_BY_ID['-1'],
  },
  {
    id: -2,
    exchangeRateId: 102,
    sCurrency: 'USD',
    tCurrency: 'JPY',
    sort: 20,
    inRate: 148.12345,
    outRate: 149.12345,
    status: 1,
    applicableUserCount: 5,
    updateTime: '2026-12-09 16:30:00',
    applicableUserSettings: MOCK_SETTINGS_BY_ID['-2'],
  },
  {
    id: -3,
    exchangeRateId: 103,
    sCurrency: 'EUR',
    tCurrency: 'GBP',
    sort: 10,
    inRate: 0.85123,
    outRate: 0.86123,
    status: 2,
    applicableUserCount: 0,
    updateTime: '2026-12-08 09:15:00',
    applicableUserSettings: MOCK_SETTINGS_BY_ID['-3'],
  },
];
