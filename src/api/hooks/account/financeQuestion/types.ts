/**
 * 财务安全问题 · 类型定义
 *
 * 后端事实来源：`CrmUserFinanceQuestion`（crm-common .../system/domain/CrmUserFinanceQuestion.java）
 * 与 `CrmUserFinanceQuestionController`（prefix = /system/crmUserFinanceQuestion），
 * 老页面模板 system/crmUserFinanceQuestion/{crmUserFinanceQuestion,add,edit}.html。
 * 实体 5 个字段全部为 String（含 id），三个「是否」问题在老页面是自由文本输入框，
 * 后端 Mapper 也是等值/包含原始字符串，未绑定字典枚举，故前端不做 0/1 归一化。
 *
 * ⚠️ 契约纪律：list / add / edit / remove / export 五个业务端点均在 atlas 快照登记，
 * 无【无接口-需后端补接口】项，不使用 Mock。
 * 老页面 GET /edit/{id} 返回 Thymeleaf HTML（后端直出对象），SPA 无此 JSON 端点，
 * 编辑回显直接取列表行数据（列表已返回全部 5 个字段），无需后端补详情接口。
 */

/** 财务安全问题条目（对齐 CrmUserFinanceQuestion 实体） */
export interface FinanceQuestionItem {
  /** id */
  id: string;
  /** 用户 ID */
  userId: string;
  /** 是否有两个月交易经验 */
  monthsDealExp: string;
  /** 过去 12 月是否交易超过 20 次 */
  lastDealCounts: string;
  /** 过去 3 年是否通过类似机构交易过 OTC 保证金外汇或 CFD */
  lastOtc: string;
}

/** 列表/导出筛选条件（对齐老页四个筛选项） */
export interface FinanceQuestionQuery {
  userId?: string;
  monthsDealExp?: string;
  lastDealCounts?: string;
  lastOtc?: string;
}

/** POST /system/crmUserFinanceQuestion/export 入参（筛选条件，与列表一致但不含分页） */
export type FinanceQuestionExportParams = FinanceQuestionQuery;

/** POST /system/crmUserFinanceQuestion/list 入参 */
export interface FinanceQuestionListParams extends FinanceQuestionQuery {
  pageNum: number;
  pageSize: number;
}

/** POST /system/crmUserFinanceQuestion/list 返回（TableDataInfo） */
export interface FinanceQuestionListResult {
  rows: FinanceQuestionItem[];
  total: number;
  code?: number;
  msg?: string;
}

/**
 * 新增/编辑表单值。
 * 三个问题保持字符串原样提交，不做真假值转换（与后端 String 字段一致）。
 */
export interface FinanceQuestionFormValues {
  id: string;
  userId: string;
  monthsDealExp: string;
  lastDealCounts: string;
  lastOtc: string;
}

/** POST /system/crmUserFinanceQuestion/add、/edit 入参 */
export type FinanceQuestionSaveParams = FinanceQuestionFormValues;

/** POST /system/crmUserFinanceQuestion/remove 入参（ids 逗号分隔） */
export interface FinanceQuestionRemoveParams {
  ids: string;
}
