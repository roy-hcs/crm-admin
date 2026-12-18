// Base API configuration with fetch
import { toast } from 'sonner';

// 测试环境使用的baseUrl是基于http的，部署到vercel后，前端是https的，会有混合内容的问题
// 现在的解决方法是通过vite的proxy把请求代理到后端，后端再请求真正的API
// 生产环境需要确认一下API地址
export const API_BASE_URL = '/api';
// export const API_BASE_URL =
//   process.env.NODE_ENV === 'production' ? import.meta.env.VITE_API_URL : '/api';

/** 带 HTTP 状态的请求错误：调用方据此区分 404（会话已回收）等语义，文案仍沿用后端 msg */
export class ApiRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

export async function fetchWithAuth<T>(
  url: string,
  options: RequestInit = {},
  showErrorToast = true,
  responseType: 'json' | 'text' = 'json',
) {
  const isFormData = options.body instanceof FormData;

  const headers = {
    // For JSON and x-www-form-urlencoded we set content-type explicitly;
    // for FormData we let the browser set the correct multipart boundary.
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...options.headers,
  };

  // eslint-disable-next-line no-restricted-syntax -- 请求封装自身是唯一允许直接调用全局 fetch 的位置
  const response = await fetch(`${API_BASE_URL}${url}`, {
    ...options,
    headers,
    credentials: 'include',
    // stop default redirect behavior
    // redirect: 'manual',
  });

  // only handle the redirect which happen in the same domain, if there are some cross-domain redirect later, need to handle it differently
  if (response.redirected) {
    const redirectUrl = new URL(response.url).pathname;
    if (redirectUrl) {
      window.location.href = redirectUrl;
      return {} as Promise<T>; // Return empty object as we're redirecting
    }
  }

  if (!response.ok) {
    // Parse error message if available
    let errorMessage = response.statusText;
    try {
      const errorData = await response.json();
      // RuoYi AjaxResult 错误文案在 msg（如网关 502 的「无法连接 CRM 智能助手服务」）；
      // 部分网关直出错误体用 message。两者都没有才回退到 statusText。
      errorMessage = errorData.msg || errorData.message || response.statusText;
    } catch {
      // 非 JSON 错误体保留 HTTP statusText
    }

    // Show error toast notification using Sonner
    if (showErrorToast) {
      toast.error('Request Failed', {
        description: errorMessage || 'An error occurred while processing your request.',
      });
    }

    throw new ApiRequestError(errorMessage, response.status);
  }

  return (responseType === 'text' ? await response.text() : await response.json()) as Promise<T>;
}

/** 登录重定向信号（非用户文案）：调用方捕获后转各自 i18n 提示，避免封装层硬编码英文 */
export class AuthRedirectError extends Error {
  constructor() {
    super('auth redirect');
    this.name = 'AuthRedirectError';
  }
}

/**
 * SSE 流式请求：返回原始 Response，交由调用方用 getReader 逐块解析。
 * 与 fetchWithAuth 同源（/api 前缀、cookie、重定向检测）；额外带 X-Requested-With，
 * 满足后端 AiChatController#checkRequest 的防跨站表单校验。不消费 body 以便边到边渲染。
 */
export async function fetchWithAuthStream(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  const headers = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...options.headers,
  };
  // eslint-disable-next-line no-restricted-syntax -- 请求封装自身是唯一允许直接调用全局 fetch 的位置
  const response = await fetch(`${API_BASE_URL}${url}`, {
    ...options,
    headers,
    credentials: 'include',
  });
  if (response.redirected) {
    const redirectUrl = new URL(response.url).pathname;
    if (redirectUrl) {
      window.location.href = redirectUrl;
      throw new AuthRedirectError();
    }
  }
  return response;
}

export interface ApiResponse<T = null> {
  code: number;
  msg: string;
  data: T;
}

/** 旧后端 AjaxResult.Type.WARN(301)：软提示（如审核黑名单命中），不视为成功也不视为错误 */
export const API_CODE_WARN = 301;

export type ApiPostData = Record<string, unknown> | unknown[] | string | number | boolean | null;

export async function apiGet<T = null>(url: string, options?: RequestInit) {
  return fetchWithAuth<ApiResponse<T>>(url, { ...options, method: 'GET' });
}
export async function apiGetCustom<T = null>(
  url: string,
  options?: RequestInit,
  /** 传 false 时静默失败（不弹全局错误 toast），用于「失败即回退默认值」的可选数据源 */
  showErrorToast = true,
) {
  return fetchWithAuth<T>(url, { ...options, method: 'GET' }, showErrorToast);
}
/** 后端返回纯文本（如 /system/config/getConfig）时使用，保留统一的鉴权/重定向/错误提示行为 */
export async function apiGetText<T = string>(url: string, options?: RequestInit) {
  return fetchWithAuth<T>(url, { ...options, method: 'GET' }, true, 'text');
}

export async function apiPost<T = null, D extends ApiPostData = Record<string, unknown>>(
  url: string,
  data: D,
  options?: RequestInit,
  /** 传 false 时静默失败：调用方自行在页面内展示错误（如 AI 对话气泡），避免重复提示 */
  showErrorToast = true,
) {
  return fetchWithAuth<ApiResponse<T>>(
    url,
    {
      ...options,
      method: 'POST',
      body: JSON.stringify(data),
    },
    showErrorToast,
  );
}

export async function apiDelete<T = null>(
  url: string,
  options?: RequestInit,
  showErrorToast = true,
) {
  return fetchWithAuth<ApiResponse<T>>(url, { ...options, method: 'DELETE' }, showErrorToast);
}

// 部分旧接口（如收款账户 change-status）使用 PUT + 查询参数
export async function apiPut<T = null>(url: string, options?: RequestInit) {
  return fetchWithAuth<ApiResponse<T>>(url, { ...options, method: 'PUT' });
}

// Type for form parameters supporting nested objects and arrays
export type FormParams = {
  [key: string]:
    | string
    | number
    | boolean
    | undefined
    | null
    | FormParams
    | FormParams[]
    | string[]
    | number[]
    | boolean[]
    | Array<{ [key: string]: unknown }>;
};

// Alias for backward compatibility
export type FormValue = FormParams[string];

function flattenParams(
  obj: FormParams,
  parentKey = '',
  result: URLSearchParams = new URLSearchParams(),
  isArray?: boolean,
) {
  Object.entries(obj).forEach(([key, value]) => {
    // Use dot notation for nested properties, no prefix for top-level
    const newKey = parentKey ? (isArray ? `${parentKey}.${key}` : `${parentKey}[${key}]`) : key;
    if (value === undefined) return;
    if (Array.isArray(value)) {
      // Handle arrays
      value.forEach((item, index) => {
        if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
          // Array element is an object, recursively flatten it with dot notation
          // Use format: arrayName[index].property
          const arrayKey = `${newKey}[${index}]`;
          flattenParams(item as FormParams, arrayKey, result, true);
        } else {
          // Array element is a primitive value - append without index for simple arrays
          // Use format: key=value1&key=value2 (repeated keys)
          result.append(newKey, `${item ?? ''}`);
        }
      });
    } else if (value !== null && typeof value === 'object') {
      // Handle nested objects
      flattenParams(value as FormParams, newKey, result);
    } else {
      // Handle primitive values
      result.append(newKey, `${value ?? ''}`);
    }
  });

  return result;
}

function apiFormPostBase<T>(url: string, params?: FormParams, options?: RequestInit): Promise<T> {
  // const urlSearchParams = new URLSearchParams();
  // Object.entries(params).forEach(([key, value]) => {
  //   urlSearchParams.append(key, String(value));
  // });
  const urlSearchParams = flattenParams(params || {});

  return fetchWithAuth<T>(url, {
    ...options,
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      ...(options?.headers || {}),
    },
    body: urlSearchParams.toString(),
  });
}
export function apiFormPost<T>(
  url: string,
  params?: FormParams,
  options?: RequestInit,
): Promise<ApiResponse<T>> {
  return apiFormPostBase<ApiResponse<T>>(url, params, options);
}

export function apiFormPostCustom<T>(
  url: string,
  params?: FormParams,
  options?: RequestInit,
): Promise<T> {
  return apiFormPostBase<T>(url, params, options);
}

// For multipart/form-data uploads using FormData
export function apiPostFormData<T>(
  url: string,
  formData: FormData,
  options?: RequestInit,
): Promise<T> {
  return fetchWithAuth<T>(url, {
    ...options,
    method: 'POST',
    body: formData,
  });
}
