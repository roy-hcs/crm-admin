import { describe, expect, it } from 'vitest';
import { classifyBatchResults } from './batchReview';

/**
 * 批量审核三分类（CAP-32154，drift-04 缺口① CAP-17682 口径）：
 * code=0 成功；code=301（黑名单软提示）计命中——服务端未改审核状态，不自动重试；
 * 其余（含网络异常 rejected）计其他失败。旧版口径：命中计入失败合计。
 */

const ok = { status: 'fulfilled', value: { code: 0 } } as const;
const warn = { status: 'fulfilled', value: { code: 301 } } as const;
const fail = { status: 'fulfilled', value: { code: 500 } } as const;
const rejected = { status: 'rejected', reason: new Error('network') } as const;

describe('classifyBatchResults（批量审核分类计数）', () => {
  it('全部成功', () => {
    // assert: 3 个 code=0 → success=3 / hit=0 / otherFail=0（batchReview.ts:19-21 成功筛、:25 差值）
    expect(classifyBatchResults([ok, ok, ok])).toEqual({ success: 3, hit: 0, otherFail: 0 });
  });

  it('成功 + 命中黑名单 + 其他失败混合，命中计入失败合计', () => {
    const summary = classifyBatchResults([ok, warn, warn, fail]);
    // assert: [ok,warn,warn,fail] → 1/2/1 且 hit+otherFail=3（batchReview.ts:19-25 三分类：code=0 / API_CODE_WARN / 差值兜底）
    expect(summary).toEqual({ success: 1, hit: 2, otherFail: 1 });
    // 失败合计 = 命中 + 其他（供汇总弹窗"失败 N 条"行）
    expect(summary.hit + summary.otherFail).toBe(3);
  });

  it('网络异常（rejected）计入其他失败而非命中', () => {
    // assert: 2 个 rejected → otherFail=2 / hit=0（batchReview.ts:19-24 只筛 fulfilled、:25 差值兜底）
    expect(classifyBatchResults([rejected, rejected])).toEqual({
      success: 0,
      hit: 0,
      otherFail: 2,
    });
  });

  it('全部命中黑名单', () => {
    // assert: 2 个 code=301 → success=0 / hit=2 / otherFail=0（batchReview.ts:22-24 与 API_CODE_WARN 比较）
    expect(classifyBatchResults([warn, warn])).toEqual({ success: 0, hit: 2, otherFail: 0 });
  });

  it('code 缺失的 fulfilled 响应计入其他失败', () => {
    // assert: fulfilled 但 value={} 缺 code → 既不计成功也不计命中，落 otherFail（batchReview.ts:20/:23 可选链短路、:25 差值）
    expect(classifyBatchResults([{ status: 'fulfilled', value: {} } as never])).toEqual({
      success: 0,
      hit: 0,
      otherFail: 1,
    });
  });

  it('空列表全部为零', () => {
    // assert: 空数组 → 三项全 0（batchReview.ts:25 settled.length - success - hit）
    expect(classifyBatchResults([])).toEqual({ success: 0, hit: 0, otherFail: 0 });
  });
});
