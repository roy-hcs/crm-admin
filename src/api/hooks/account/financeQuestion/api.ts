/**
 * 财务安全问题 · API hooks
 *
 * 端点对照 `CrmUserFinanceQuestionController.java`（prefix = /system/crmUserFinanceQuestion）
 * 的 5 个业务端点，全部为真实后端接口且已在 atlas 快照登记，无需 Mock、无需后端补接口：
 *   - POST /system/crmUserFinanceQuestion/list    列表（分页 + 四个筛选项）
 *   - POST /system/crmUserFinanceQuestion/export  导出（同筛选条件）
 *   - POST /system/crmUserFinanceQuestion/add     新增保存
 *   - POST /system/crmUserFinanceQuestion/edit    修改保存
 *   - POST /system/crmUserFinanceQuestion/remove  删除（ids 逗号串）
 *
 * 不迁移的视图端点（返回 Thymeleaf HTML，SPA 用弹窗替代）：
 *   GET /system/crmUserFinanceQuestion、GET /add、GET /edit/{id}。
 * 编辑回显取列表行数据（实体 5 字段列表已全量返回），因此没有 JSON 详情接口也不影响功能。
 *
 * URL 写成字面量全路径，供契约扫描识别。
 * ⚠️ 注释里不要写「API 函数名 + 左括号」形态，否则会被 FN_RE 当作调用点计数。
 */
import { apiFormPost, apiFormPostCustom } from '@/api/client';
import type { FormParams } from '@/api/client';
import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  FinanceQuestionExportParams,
  FinanceQuestionListParams,
  FinanceQuestionListResult,
  FinanceQuestionRemoveParams,
  FinanceQuestionSaveParams,
} from './types';

/** 1. 分页列表 */
export function useFinanceQuestionList(params: FinanceQuestionListParams) {
  return useQuery({
    queryKey: ['financeQuestionList', params],
    queryFn: () =>
      apiFormPostCustom<FinanceQuestionListResult>('/system/crmUserFinanceQuestion/list', {
        pageNum: params.pageNum,
        pageSize: params.pageSize,
        userId: params.userId ?? '',
        monthsDealExp: params.monthsDealExp ?? '',
        lastDealCounts: params.lastDealCounts ?? '',
        lastOtc: params.lastOtc ?? '',
      }),
  });
}

/** 2. 导出（返回 AjaxResult，msg 为下载文件名/URL，由 ExportButton 统一处理） */
export function useExportFinanceQuestion() {
  return useMutation({
    mutationFn: (params: FinanceQuestionExportParams) =>
      apiFormPost('/system/crmUserFinanceQuestion/export', {
        userId: params.userId ?? '',
        monthsDealExp: params.monthsDealExp ?? '',
        lastDealCounts: params.lastDealCounts ?? '',
        lastOtc: params.lastOtc ?? '',
      } as FormParams),
  });
}

/** 3. 新增保存 */
export function useAddFinanceQuestion() {
  return useMutation({
    mutationFn: (params: FinanceQuestionSaveParams) =>
      apiFormPost('/system/crmUserFinanceQuestion/add', params as unknown as FormParams),
  });
}

/** 4. 修改保存 */
export function useEditFinanceQuestion() {
  return useMutation({
    mutationFn: (params: FinanceQuestionSaveParams) =>
      apiFormPost('/system/crmUserFinanceQuestion/edit', params as unknown as FormParams),
  });
}

/** 5. 删除（ids 逗号分隔，支持批量） */
export function useRemoveFinanceQuestion() {
  return useMutation({
    mutationFn: (params: FinanceQuestionRemoveParams) =>
      apiFormPost('/system/crmUserFinanceQuestion/remove', params as unknown as FormParams),
  });
}
