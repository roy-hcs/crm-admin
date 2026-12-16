/**
 * 快捷支付设置 · 类型定义
 *
 * 后端事实来源：
 * - `CrmQuickPaymentSettingController`（`/system/quickPaySet`）
 * - `CrmQuickPaymentSetting.java` / `CrmQuickPaymentSettingMapper.xml`（表 `crm_quick_payment_setting`）
 *
 * 字段口径：
 * - `status` 后端实体为 Boolean（0 停用 / 1 启用），列表 JSON 为 true/false；
 *   新增/修改按旧页提交 1/0，Spring 表单绑定会转成 Boolean。
 * - 各限额、次数、手续费字段在库中均可空；旧页「不填或填 0 视为不限制」，
 *   空值提交时不带该字段（见 QuickPaySaveParams 可选字段）。
 * - `platformId` 由后端新增时随机生成 8 位字符串，表单不提交、仅列表展示。
 */
import type { BasicRes } from '@/api/types';

export type QuickPaySettingItem = {
  id: number;
  /** 平台名称 */
  platformName: string;
  /** 平台ID（后端生成，只读） */
  platformId: string;
  /** 平台key */
  platformKey: string;
  /** 订单更新接口 */
  updateUrl: string;
  /** 排序，越大越靠前 */
  sort: number | null;
  /** 状态：true 启用 / false 停用 */
  status: boolean;
  /** 单笔最低入金金额 */
  singleMinDeposit: number | null;
  /** 单笔最高入金金额 */
  singleMaxDeposit: number | null;
  /** 用户每日累计最大入金金额 */
  userDailyDepositAmount: number | null;
  /** 用户每日累计最大入金次数 */
  userDailyDepositCount: number | null;
  /** 平台每日累计最大入金金额 */
  platformDailyDepositAmount: number | null;
  /** 平台每日累计最大入金次数 */
  platformDailyDepositCount: number | null;
  /** 单笔最低出金金额 */
  singleMinWithdraw: number | null;
  /** 单笔最高出金金额 */
  singleMaxWithdraw: number | null;
  /** 用户每日累计最大出金金额 */
  userDailyWithdrawAmount: number | null;
  /** 用户每日累计最大出金次数 */
  userDailyWithdrawCount: number | null;
  /** 平台每日累计最大出金金额 */
  platformDailyWithdrawAmount: number | null;
  /** 平台每日累计最大出金次数 */
  platformDailyWithdrawCount: number | null;
  /** 手续费模式：1 比例 / 2 固定 */
  commissionMod: number | null;
  /** 手续费比例 */
  commissionRate: number | null;
  /** 最低手续费 */
  minCommission: number | null;
  /** 最高手续费 */
  maxCommission: number | null;
  /** 固定手续费 */
  fixCommission: number | null;
  /** 支付金额小数位精度（0-8） */
  amountDigits: number | null;
  /** 删除标志：0 存在 / 1 删除 */
  delFlag?: boolean | null;
  createBy?: string | null;
  createTime?: string | null;
  updateBy?: string | null;
  updateTime?: string | null;
};

export type QuickPayListParams = {
  pageNum: number;
  pageSize: number;
  orderByColumn?: string;
  isAsc?: string;
  platformName?: string;
  platformKey?: string;
};

export type QuickPayListRes = BasicRes<QuickPaySettingItem>;

/** 弹窗表单值：所有输入统一用字符串承载，提交前再转数字/省略空值 */
export type QuickPayFormValues = {
  platformName: string;
  platformKey: string;
  updateUrl: string;
  sort: string;
  status: '0' | '1';
  singleMinDeposit: string;
  singleMaxDeposit: string;
  userDailyDepositAmount: string;
  userDailyDepositCount: string;
  platformDailyDepositAmount: string;
  platformDailyDepositCount: string;
  singleMinWithdraw: string;
  singleMaxWithdraw: string;
  userDailyWithdrawAmount: string;
  userDailyWithdrawCount: string;
  platformDailyWithdrawAmount: string;
  platformDailyWithdrawCount: string;
  commissionMod: '1' | '2';
  commissionRate: string;
  minCommission: string;
  maxCommission: string;
  fixCommission: string;
  amountDigits: string;
};

/** 新增 / 修改保存入参（后端无 @RequestBody，按 application/x-www-form-urlencoded 绑定实体） */
export type QuickPaySaveParams = {
  id?: number;
  platformName: string;
  platformKey: string;
  updateUrl: string;
  sort?: number;
  /** 1 启用 / 0 停用 */
  status: number;
  singleMinDeposit?: number;
  singleMaxDeposit?: number;
  userDailyDepositAmount?: number;
  userDailyDepositCount?: number;
  platformDailyDepositAmount?: number;
  platformDailyDepositCount?: number;
  singleMinWithdraw?: number;
  singleMaxWithdraw?: number;
  userDailyWithdrawAmount?: number;
  userDailyWithdrawCount?: number;
  platformDailyWithdrawAmount?: number;
  platformDailyWithdrawCount?: number;
  /** 1 比例 / 2 固定 */
  commissionMod: number;
  commissionRate?: number;
  minCommission?: number;
  maxCommission?: number;
  fixCommission?: number;
  amountDigits?: number;
};

/** PUT /system/quickPaySet/change-status 查询参数 */
export type QuickPayStatusParams = {
  id: number;
  /** 1 启用 / 0 停用 */
  status: number;
};

/** 唯一性预校验入参（platformName / platformKey 均不可重复） */
export type QuickPayDuplicateCheckParams = {
  platformName: string;
  platformKey: string;
  /** 编辑时排除自身记录 */
  excludeId?: number;
};

export type QuickPayDuplicateCheckResult = {
  nameDuplicate: boolean;
  keyDuplicate: boolean;
};
