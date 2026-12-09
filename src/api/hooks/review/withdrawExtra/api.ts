/**
 * 出金审核详情「出金记录 + 收款账户」区块接口层
 *
 * 收款账户按现有 detail 字段映射（与老页面 crmWithdrawVerify/detail.html 的
 * Thymeleaf 渲染同源，detail 即后端 selectCrmWithdrawVerifyById 的返回）。
 * 出金记录（累计统计）由页面直接消费已有接口 POST /system/crmWithdrawVerify/sumWithdrawalAmount，
 * 不经本层。
 */
import type { ReceiveAccountInfo, withdrawalDetailItem } from '../types';

/**
 * 现有 detail 字段 → 收款账户区块。
 * 不覆盖真实字段；全部为空时返回 null，由页面隐藏该区块。
 */
export function resolveReceiveAccountInfo(detail: withdrawalDetailItem): ReceiveAccountInfo | null {
  const info: ReceiveAccountInfo = {
    accountType: detail.method != null ? String(detail.method) : null,
    accountName: detail.accountName || detail.withdrawUser || null,
    accountNo: detail.cardNo || detail.withdrawAccount || null,
    bankName: detail.withdrawBank || null,
    branchName: detail.branchBank || null,
    swiftCode: detail.swift || detail.ifscCode || detail.bsbCode || null,
    currency: detail.targetCurrency || null,
    address: detail.withdrawAddress || null,
  };
  const filled = Object.values(info).some(value => value !== null && value !== '');
  return filled ? info : null;
}
