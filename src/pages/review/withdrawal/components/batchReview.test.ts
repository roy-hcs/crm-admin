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
    expect(classifyBatchResults([ok, ok, ok])).toEqual({ success: 3, hit: 0, otherFail: 0 });
  });

  it('成功 + 命中黑名单 + 其他失败混合，命中计入失败合计', () => {
    const summary = classifyBatchResults([ok, warn, warn, fail]);
    expect(summary).toEqual({ success: 1, hit: 2, otherFail: 1 });
    // 失败合计 = 命中 + 其他（供汇总弹窗"失败 N 条"行）
    expect(summary.hit + summary.otherFail).toBe(3);
  });

  it('网络异常（rejected）计入其他失败而非命中', () => {
    expect(classifyBatchResults([rejected, rejected])).toEqual({
      success: 0,
      hit: 0,
      otherFail: 2,
    });
  });

  it('全部命中黑名单', () => {
    expect(classifyBatchResults([warn, warn])).toEqual({ success: 0, hit: 2, otherFail: 0 });
  });

  it('code 缺失的 fulfilled 响应计入其他失败', () => {
    expect(classifyBatchResults([{ status: 'fulfilled', value: {} } as never])).toEqual({
      success: 0,
      hit: 0,
      otherFail: 1,
    });
  });

  it('空列表全部为零', () => {
    expect(classifyBatchResults([])).toEqual({ success: 0, hit: 0, otherFail: 0 });
  });
});
