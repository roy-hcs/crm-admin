import { apiGetCustom } from '@/api/client';

/**
 * P3c REQ-4（crm-admin/docs/P3c-BACKEND-REQUESTS.md）：当前登录用户权限。
 * 该定制版 RuoYi 没有标准 /getInfo，此端点由后端按需求包新增；
 * 响应形状对齐 RuoYi 标准 /getInfo。
 */
export type AdminInfoRes = {
  user: Record<string, unknown>;
  roles: string[];
  /** shiro 按钮权限标识集，超管为 ['*:*:*'] */
  permissions: string[];
};

/**
 * REQ-4 落地开关。后端提供 GET /system/user/getInfo 后置 true，
 * 登录链路（LoginForm）自动接线拉取并写入 userStore.permissions；
 * 置 false 期间不发起该请求，门控保持关闭态（useHasPerm 一律放行）。
 */
export const REQ4_READY = false;

export function fetchAdminInfo() {
  return apiGetCustom<AdminInfoRes>('/system/user/getInfo');
}
