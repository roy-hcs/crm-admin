import { useUserStore } from '@/store/userStore';

/**
 * 按钮权限判定（shiro hasPermission 语义）：
 * - permissions 含 `*:*:*`（RuoYi 超管通配）或命中任一给定标识 → true；
 * - permissions 为 null（REQ-4 未落地 / 未登录 / 未加载）→ 一律放行，
 *   门控不改变现有行为；REQ-4 落地并写入 store 后自动生效。
 *
 * UI 处理与 RuoYi 模板的 editFlag/removeFlag 一致：无权限 = 隐藏（见 HasPerm 组件）。
 */
export function useHasPerm(perms: string | string[]): boolean {
  const permissions = useUserStore(state => state.permissions);
  if (!permissions) return true;
  const required = Array.isArray(perms) ? perms : [perms];
  return permissions.includes('*:*:*') || required.some(perm => permissions.includes(perm));
}
