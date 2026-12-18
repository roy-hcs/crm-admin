/**
 * Onboarding 流程配置 · API hooks
 *
 * 端点对照 `CrmOnboardingFlowController.java`（prefix = /system/onboarding）：
 *   - POST /system/onboarding/list                列表（form，分页 + flowName）
 *   - GET  /system/onboarding/detail/{id}         详情（含 steps / statements）
 *   - POST /system/onboarding/save                新增（JSON body）
 *   - POST /system/onboarding/update              编辑（JSON body）
 *   - POST /system/onboarding/changeStatus        启停（form：id / status）
 *   - POST /system/onboarding/remove              删除（form：ids 逗号串）
 *   - GET  /system/onboarding/step/columns        步骤可配字段（query：stepType）
 *
 * 复用既有端点（非本页新增）：
 *   - POST /system/country/list                   适用国家/地区下拉（status=1）
 *   - POST /system/mtService/servers              账户配置：服务器下拉
 *   - POST /system/mtServerTypeAssociation/allListByServerIds 账户配置：服务器 -> 类型 -> 杠杆
 *
 * 全部为真实后端接口，无需 Mock。`/save` 与 `/step/saveColumns` 虽在 Controller 已存在，
 * 但 atlas 快照此前未收录；本次调用 `/save` 并同步补进契约快照（见交付说明）。
 * `/step/saveColumns` 旧页未调用（字段随主流程 save/update 一并保存），本页同样不调用。
 *
 * URL 写成字面量全路径，供契约扫描识别。
 */
import { apiFormPost, apiFormPostCustom, apiGet, apiPost } from '@/api/client';
import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  MtServerTypeMap,
  MtServiceServer,
  OnboardingCountryListResult,
  OnboardingFlowChangeStatusParams,
  OnboardingFlowDetail,
  OnboardingFlowListParams,
  OnboardingFlowListResult,
  OnboardingFlowSavePayload,
  OnboardingStepColumnOption,
} from './types';

export const onboardingFlowQueryKeys = {
  all: ['onboardingFlow'] as const,
  list: (params: OnboardingFlowListParams) => ['onboardingFlow', 'list', params] as const,
  detail: (id: string) => ['onboardingFlow', 'detail', id] as const,
  stepColumns: (stepType: string) => ['onboardingFlow', 'stepColumns', stepType] as const,
  countries: ['onboardingFlow', 'countries'] as const,
  servers: ['onboardingFlow', 'servers'] as const,
  serverTypes: (serverIds: string) => ['onboardingFlow', 'serverTypes', serverIds] as const,
};

/** 列表 */
export function useOnboardingFlowList(params: OnboardingFlowListParams) {
  return useQuery({
    queryKey: onboardingFlowQueryKeys.list(params),
    queryFn: () =>
      apiFormPostCustom<OnboardingFlowListResult>('/system/onboarding/list', {
        pageNum: params.pageNum,
        pageSize: params.pageSize,
        flowName: params.flowName ?? '',
      }),
  });
}

/** 详情（新增页不启用） */
export function useOnboardingFlowDetail(id?: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: onboardingFlowQueryKeys.detail(id ?? ''),
    queryFn: async () => {
      const res = await apiGet<OnboardingFlowDetail>(`/system/onboarding/detail/${id}`);
      if (res.code !== 0) {
        throw new Error(res.msg || 'load onboarding flow detail failed');
      }
      return res.data;
    },
    enabled: (options?.enabled ?? true) && !!id,
  });
}

/** 步骤可配字段 */
export function useOnboardingStepColumns(stepType?: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: onboardingFlowQueryKeys.stepColumns(stepType ?? ''),
    queryFn: async () => {
      const res = await apiGet<OnboardingStepColumnOption[]>(
        `/system/onboarding/step/columns?stepType=${stepType ?? ''}`,
      );
      if (res.code !== 0) {
        throw new Error(res.msg || 'load step columns failed');
      }
      return res.data ?? [];
    },
    enabled: (options?.enabled ?? true) && !!stepType,
  });
}

/** 新增流程 */
export function useSaveOnboardingFlow() {
  return useMutation({
    mutationFn: (payload: OnboardingFlowSavePayload) =>
      apiPost<null>('/system/onboarding/save', payload),
  });
}

/** 编辑流程 */
export function useUpdateOnboardingFlow() {
  return useMutation({
    mutationFn: (payload: OnboardingFlowSavePayload) =>
      apiPost<null>('/system/onboarding/update', payload),
  });
}

/** 启停流程（form 参数 id / status） */
export function useChangeOnboardingFlowStatus() {
  return useMutation({
    mutationFn: (params: OnboardingFlowChangeStatusParams) =>
      apiFormPost('/system/onboarding/changeStatus', {
        id: params.id,
        status: params.status,
      }),
  });
}

/** 删除流程（form 参数 ids，单个 id 也走逗号串） */
export function useRemoveOnboardingFlow() {
  return useMutation({
    mutationFn: (id: number) =>
      apiFormPost('/system/onboarding/remove', {
        ids: String(id),
      }),
  });
}

/** 适用国家/地区下拉（旧页 select2 请求 status=1） */
export function useOnboardingCountryOptions(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: onboardingFlowQueryKeys.countries,
    queryFn: () =>
      apiFormPostCustom<OnboardingCountryListResult>('/system/country/list', {
        pageNum: 1,
        pageSize: 1000,
        status: 1,
      }),
    enabled: options?.enabled ?? true,
  });
}

/** 账户配置：服务器候选（旧页请求 status=1） */
export function useMtServiceServers(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: onboardingFlowQueryKeys.servers,
    queryFn: () => apiFormPostCustom<MtServiceServer[]>('/system/mtService/servers', { status: 1 }),
    enabled: options?.enabled ?? true,
  });
}

/** 账户配置：按服务器批量拉账号类型与杠杆 */
export function useServerTypeMap(serverIds: string[], options?: { enabled?: boolean }) {
  const key = [...serverIds].sort().join(',');
  return useQuery({
    queryKey: onboardingFlowQueryKeys.serverTypes(key),
    queryFn: () =>
      apiFormPostCustom<MtServerTypeMap>('/system/mtServerTypeAssociation/allListByServerIds', {
        serverIds: key,
      }),
    enabled: (options?.enabled ?? true) && !!key,
  });
}
