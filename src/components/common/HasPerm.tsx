import { type ReactNode } from 'react';
import { useHasPerm } from '@/hooks/useHasPerm';

type HasPermProps = {
  /** 单个 shiro 权限标识或标识数组（数组 = 任一命中即通过） */
  perms: string | string[];
  children: ReactNode;
  /** 无权限时的替代渲染，默认不渲染（与 RuoYi editFlag/removeFlag 隐藏语义一致） */
  fallback?: ReactNode;
};

/**
 * 按钮权限门控组件。数据源为 userStore.permissions（REQ-4 /system/user/getInfo，
 * 见 src/api/hooks/permissions.ts）；权限未加载时放行所有 children，不改变现有行为。
 */
export function HasPerm({ perms, children, fallback = null }: HasPermProps) {
  const allowed = useHasPerm(perms);
  return <>{allowed ? children : fallback}</>;
}
