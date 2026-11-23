import { UserInfoRes } from '@/api/hooks/system/types';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type UserStore = {
  user: UserInfoRes['user'] | null;
  /**
   * 按钮权限标识集（shiro hasPermission 语义，如 'system:spreadLink:add'）。
   * null = 未加载（REQ-4 /system/user/getInfo 未落地或未登录）——此时门控一律放行，
   * 不改变现有行为；非 null 时 HasPerm 按标识隐藏无权限按钮。
   */
  permissions: string[] | null;
  setUser: (user: UserInfoRes['user'] | null) => void;
  setPermissions: (permissions: string[]) => void;
  clearUser: () => void;
};

export const useUserStore = create<UserStore>()(
  persist(
    set => ({
      user: null,
      permissions: null,
      setUser: user => set({ user }),
      setPermissions: permissions => set({ permissions }),
      clearUser: () => set({ user: null, permissions: null }),
    }),
    {
      name: 'user-store',
      partialize: state => ({ user: state.user, permissions: state.permissions }),
    },
  ),
);
