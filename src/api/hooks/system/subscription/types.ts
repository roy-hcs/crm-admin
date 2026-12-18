/**
 * 订阅管理 · 类型定义
 *
 * 事实来源：
 *   - `CRM/crm-admin/src/main/java/com/ruoyi/web/controller/system/SysSubscriptionController.java`
 *     （prefix = `/system/subscription`）
 *   - `CRM/crm-common/src/main/java/com/ruoyi/system/domain/vo/SysSubscriptionVO.java`
 *   - `CRM/crm-common/src/main/java/com/ruoyi/system/domain/vo/UserActivityStatsVO.java`
 *   - 旧模板 `system/subscription/subscription.html`
 */

/** 订阅状态（`SysSubscriptionVO.subStatus`） */
export type SubscriptionStatus = 'active' | 'pending' | 'expired' | 'canceled';

/** 配额项（`SysSubscriptionVO.QuotaItem`） */
export interface SubscriptionQuotaItem {
  /** 配额展示名 */
  displayName: string;
  /** 已用量（后端 BigDecimal，可能带小数，如 GB） */
  used?: number | string | null;
  /** 总量；null 或 0 表示按需购买型（仅展示已用量，无进度条） */
  total?: number | null;
  /** 单位（如"个"、"GB"） */
  unit?: string | null;
}

/** 已订阅功能项（`SysSubscriptionVO.CapabilityItem`，树形结构） */
export interface SubscriptionCapabilityItem {
  /** 功能展示名 */
  displayName: string;
  /** `plan` = 套餐内含；`capability` = 加购（独立计费，有独立到期日） */
  source?: string | null;
  /** 到期日 `yyyy-MM-dd`，仅 `source=capability` 时有值 */
  expiry?: string | null;
  /** 剩余天数，仅 `source=capability` 时有值 */
  daysLeft?: number | null;
  /** 子功能列表 */
  children?: SubscriptionCapabilityItem[] | null;
}

/** 用户活跃统计（`UserActivityStatsVO`） */
export interface SubscriptionUserActivityStats {
  /** 统计日期（平台时区），如 "2026-11-22" */
  statDate?: string | null;
  /** 活跃窗口期天数 */
  activeWindowDays?: number | null;
  /** 总人数 */
  totalUsers?: number | null;
  /** 活跃人数（最近 activeWindowDays 天内有活跃） */
  activeUsers?: number | null;
  /** 非活跃人数 */
  inactiveUsers?: number | null;
  /** 活跃占比，百分比保留两位小数，如 "45.68" */
  activeRate?: string | null;
  /** 完整 366 个桶的数量分布，key="0"~"365"，value=该桶用户数 */
  bucketCounts?: Record<string, number> | null;
}

/** 订阅管理信息（`SysSubscriptionVO`） */
export interface SubscriptionInfo {
  /** 套餐显示名，如"旗舰版套餐" */
  planDisplayName?: string | null;
  /** 订阅状态 active/pending/expired/canceled */
  subStatus?: string | null;
  /** 套餐到期日，格式 `yyyy-MM-dd`，无套餐时为 null */
  planExpiresAt?: string | null;
  /** 距套餐到期的剩余天数 */
  daysRemaining?: number | null;
  /** 配额列表 */
  quotas?: SubscriptionQuotaItem[] | null;
  /** 已订阅功能列表 */
  capabilities?: SubscriptionCapabilityItem[] | null;
  /** 用户活跃统计显示开关 */
  userActivityEnabled?: boolean | null;
  /** 用户活跃统计（开关为 true 时返回，false 时为 null） */
  userActivityStats?: SubscriptionUserActivityStats | null;
}
