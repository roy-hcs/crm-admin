/**
 * 个性化汇率 · API 层
 *
 * 端点：/list、/remove、/updateStatus（form）、/add、/edit（JSON body）；
 * 适用用户清单走通用端点 POST /system/crmApplicableUserSettings/applicableUserList。
 * GET /add、GET /edit/{id} 是 Thymeleaf 视图页，SPA 用弹窗替代，不迁移。
 *
 * 与旧页的两处差异（已核对后端源码）：
 *   ① 货币对下拉用 /system/exchangeRate/list 而非旧页 /exchangeRate/currencyPairList：
 *      返回体同为 ExchangeRate 子集，前者 SQL 同样支持双币种模糊匹配，功能等价。
 *   ② applicableUserSettings 提交为 JSON 字符串：后端 addSave(@RequestBody) 用
 *      JSONUtil.toBean(str, ...) 解析，传对象会失败（旧页也是 JSON.stringify）。
 *
 * 契约：oracle = src/test/contract/admin-paths.json（atlas 生成物），断言 = src/test/contract/endpoints.test.ts。
 */
import { apiFormPost, apiFormPostCustom, apiPost } from '@/api/client';
import type { FormParams } from '@/api/client';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toOptionalNumber } from '@/pages/marketing/shared/formValueUtils';
import {
  PERSONALIZED_RATE_BUSINESS_CODE,
  PERSONALIZED_RATE_STATUS,
  type ApplicableType,
  type ApplicableUserListResult,
  type ApplicableUserSettingsForm,
  type ApplicableUserSettingsPayload,
  type CurrencyPairItem,
  type CurrencyPairListResult,
  type PersonalizedRateFormValues,
  type PersonalizedRateListParams,
  type PersonalizedRateListResult,
} from './types';
/**
 * 表单态 → 后端 `CrmApplicableUserSettings` 线格式（数组保持数组，id 保持字符串）。
 *
 * 只提交**勾选类型**对应的值：用户勾了某类又取消（或编辑回显后改主意），表单里可能残留
 * 旧值，原样提交会让 `applicable_user_count` / 适用用户清单里出现不该有的人。
 */
export function toApplicableUserSettingsPayload(
  settings: ApplicableUserSettingsForm,
): ApplicableUserSettingsPayload {
  const has = (type: ApplicableType) => settings.applicableTypes.includes(type);

  return {
    // 个性化汇率的名单模式固定白名单：旧 add.html 传 `applicableMode=1&allowedModes=false`
    applicableMode: 1,
    applicableTypes: settings.applicableTypes,
    roles: has('2') ? settings.roles : [],
    userIds: has('3') ? settings.userIds : [],
    userSubIds: has('4') ? settings.userSubIds : [],
    agentSubIds: has('5') ? settings.agentSubIds : [],
    countryId: has('6') ? settings.countryId : '',
    tags: has('7') ? settings.tags : [],
  };
}

/**
 * 表单值 → 新增/编辑请求体。
 * `applicableUserSettings` 必须序列化成字符串（见文件头差异 ②）。
 */
export function toPersonalizedRateRequestBody(values: PersonalizedRateFormValues) {
  const body: Record<string, unknown> = {
    exchangeRateId: values.exchangeRateId,
    sCurrency: values.sCurrency,
    tCurrency: values.tCurrency,
    sort: toOptionalNumber(values.sort),
    inRate: toOptionalNumber(values.inRate),
    outRate: toOptionalNumber(values.outRate),
    applicableUserSettings: JSON.stringify(
      toApplicableUserSettingsPayload(values.applicableUserSettings),
    ),
  };
  if (values.id) body.id = values.id;
  return body;
}

/**
 * 列表筛选 → 请求参数。
 *
 * ⚠️ 只提交**非空**筛选项：后端 `PersonalizedExchangeRateServiceImpl` 用
 * `params.get("userId") != null` 判断是否追加 `applicable_type IN (...)`，
 * 而 SQL 侧的 OR 条件要求 `!= ''`。空串会被算成「勾了该类型」，导致 INNER JOIN 把
 * 没有该类型配置的行全部过滤掉。旧页 select2 空值也会提交空串，是同一处隐患。
 */
export function toPersonalizedRateListParams(params: PersonalizedRateListParams): FormParams {
  const form: FormParams = {
    pageNum: params.pageNum,
    pageSize: params.pageSize,
    orderByColumn: params.orderByColumn ?? '',
    isAsc: params.isAsc ?? 'asc',
  };
  if (params.exchangeRateId) form.exchangeRateId = params.exchangeRateId;

  const nested: Record<string, string> = {};
  if (params.userId) nested.userId = params.userId;
  if (params.agentSubId) nested.agentSubId = params.agentSubId;
  if (params.userSubId) nested.userSubType = params.userSubId;
  if (params.roleId) nested.roleId = params.roleId;
  if (params.tagId) nested.tagId = params.tagId;
  if (params.countryId) nested.countryId = params.countryId;
  if (Object.keys(nested).length > 0) form.params = nested;

  return form;
}

/** 1. 列表 */
export function usePersonalizedRateList(
  params: PersonalizedRateListParams,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ['personalizedRateList', params],
    queryFn: (): Promise<PersonalizedRateListResult> =>
      apiFormPostCustom<PersonalizedRateListResult>(
        '/system/personalizedExchangeRate/list',
        toPersonalizedRateListParams(params),
      ),
    enabled: options?.enabled ?? true,
  });
}

/**
 * 2. 货币对候选（供 `CurrencyPairSelect` 的分页拉取函数使用）。
 * 关键词支持 `USD/EUR` 形式：按 `/` 拆成两个币种分别模糊匹配（与旧页一致）。
 */
export async function fetchCurrencyPairRows(params: {
  pageNum: number;
  pageSize: number;
  sCurrency: string;
  tCurrency: string;
}): Promise<{ rows: CurrencyPairItem[]; total: string | number }> {
  const res = await apiFormPostCustom<CurrencyPairListResult>('/system/exchangeRate/list', {
    pageNum: params.pageNum,
    pageSize: params.pageSize,
    sCurrency: params.sCurrency,
    tCurrency: params.tCurrency,
  });
  return { rows: res?.rows ?? [], total: res?.total ?? 0 };
}

/** 3. 新增（JSON body） */
export function useAddPersonalizedRate() {
  return useMutation({
    mutationFn: (values: PersonalizedRateFormValues) =>
      apiPost('/system/personalizedExchangeRate/add', toPersonalizedRateRequestBody(values)),
  });
}

/** 4. 编辑（JSON body） */
export function useEditPersonalizedRate() {
  return useMutation({
    mutationFn: (values: PersonalizedRateFormValues) =>
      apiPost('/system/personalizedExchangeRate/edit', toPersonalizedRateRequestBody(values)),
  });
}

/** 5. 删除（旧页 `remove(id)`，form 提交单个 id） */
export function useRemovePersonalizedRate() {
  return useMutation({
    mutationFn: (params: { ids: string }) =>
      apiFormPost('/system/personalizedExchangeRate/remove', { id: params.ids }),
  });
}

/** 6. 启停：targetStatus 1-关闭 / 2-开启 */
export function useUpdatePersonalizedRateStatus() {
  return useMutation({
    mutationFn: (params: { id: string | number; targetStatus: number }) =>
      apiFormPost('/system/personalizedExchangeRate/updateStatus', {
        id: params.id,
        targetStatus: params.targetStatus,
      }),
  });
}

/** 7. 适用用户清单（统一端点，按 businessCode 区分业务；分页在 service 内部贴着用户查询做） */
export function usePersonalizedRateApplicableUsers(
  params: { id: string; pageNum: number; pageSize: number },
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ['personalizedRateApplicableUsers', params],
    queryFn: () =>
      apiFormPostCustom<ApplicableUserListResult>(
        '/system/crmApplicableUserSettings/applicableUserList',
        {
          id: params.id,
          businessCode: PERSONALIZED_RATE_BUSINESS_CODE,
          pageNum: params.pageNum,
          pageSize: params.pageSize,
        },
      ),
    enabled: (options?.enabled ?? true) && params.id.length > 0,
  });
}

/** 状态归一：只有明确的 2 才算开启（后端 1-关闭 / 2-开启） */
export function isRateOpen(status?: number | string | null): boolean {
  return String(status) === String(PERSONALIZED_RATE_STATUS.OPEN);
}
