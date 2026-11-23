import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { HasPerm } from '@/components/common/HasPerm';
import { useHasPerm } from './useHasPerm';
import { useUserStore } from '@/store/userStore';

/**
 * P3c 批 1 权限最小机制用例。
 * oracle = useHasPerm 判定 + HasPerm 渲染门控（shiro hasPermission 语义）。
 */

function Probe({ perms }: { perms: string | string[] }) {
  const allowed = useHasPerm(perms);
  return <span data-testid="probe">{allowed ? 'yes' : 'no'}</span>;
}

afterEach(() => {
  cleanup();
  useUserStore.setState({ permissions: null });
});

describe('useHasPerm / HasPerm（P3c 批 1）', () => {
  it('permissions 为 null（REQ-4 未落地）时一律放行，不改变现有行为', () => {
    useUserStore.setState({ permissions: null });
    render(<Probe perms="system:spreadLink:add" />);
    // assert: null = 门控关闭态（useHasPerm.ts if (!permissions) return true）
    expect(screen.getByTestId('probe').textContent).toBe('yes');
  });

  it('持有通配 *:*:*（超管）时任意标识放行', () => {
    useUserStore.setState({ permissions: ['*:*:*'] });
    render(<Probe perms="system:spreadLink:remove" />);
    // assert: 通配命中（useHasPerm.ts includes('*:*:*') 分支）
    expect(screen.getByTestId('probe').textContent).toBe('yes');
  });

  it('精确标识命中/未命中分别放行与拦截', () => {
    useUserStore.setState({ permissions: ['system:spreadLink:add'] });
    render(
      <>
        <Probe perms="system:spreadLink:add" />
        <Probe perms="system:spreadLink:remove" />
      </>,
    );
    const probes = screen.getAllByTestId('probe');
    // assert: 命中集合内标识放行、集合外标识拦截（useHasPerm.ts required.some 分支）
    expect(probes[0].textContent).toBe('yes');
    expect(probes[1].textContent).toBe('no');
  });

  it('HasPerm 组件：无权限时隐藏 children（对齐 RuoYi editFlag/removeFlag 语义）', () => {
    useUserStore.setState({ permissions: ['system:spreadLink:add'] });
    render(
      <>
        <HasPerm perms="system:spreadLink:remove">
          <button>删除</button>
        </HasPerm>
        <HasPerm perms="system:spreadLink:add" fallback={<span>fallback</span>}>
          <button>新增</button>
        </HasPerm>
      </>,
    );
    // assert: 无权限 children 不渲染（HasPerm.tsx allowed ? children : fallback）
    expect(screen.queryByText('删除')).toBeNull();
    // assert: 有权限 children 渲染
    expect(screen.getByText('新增')).toBeInTheDocument();
    // assert: 有权限时 fallback 不渲染
    expect(screen.queryByText('fallback')).toBeNull();
  });
});
