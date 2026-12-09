import { API_CODE_WARN } from '@/api/client';

export type BatchSummary = {
  success: number;
  hit: number;
  otherFail: number;
};

type BatchVerifyOutcome = { code?: number };

/**
 * 批量审核结果三分类（对齐旧版 batchAudit.html 的计数口径）：
 * code=0 计成功；code=301（WARN，黑名单软提示）计入命中——服务端未改审核状态，
 * 记录留在待审列表由管理员单独处理，不自动重试；其余（含网络异常 rejected）计其他失败。
 */
export function classifyBatchResults(
  settled: Array<PromiseSettledResult<BatchVerifyOutcome>>,
): BatchSummary {
  const success = settled.filter(
    item => item.status === 'fulfilled' && item.value?.code === 0,
  ).length;
  const hit = settled.filter(
    item => item.status === 'fulfilled' && item.value?.code === API_CODE_WARN,
  ).length;
  return { success, hit, otherFail: settled.length - success - hit };
}
