import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './msw/server';

/**
 * 全局 setup（P0 复议后结构，P0-REWORK-ORDER-v2.md §2.1 / 清单 §11.2）：
 * 1. jest-dom 匹配器；
 * 2. 浏览器 API 桩（缺失时才打桩）与 i18n 固定中文——仅 DOM 环境执行
 *    （i18n.ts 顶层引用 document，node 环境导入会报错，故用动态导入包在 DOM 分支内）；
 * 3. MSW 三段生命周期——**无条件执行，node / dom 双 project 均生效**
 *    （M1 必修：曾包在 DOM 分支里，node project 下 window 未定义导致 MSW 从未启动，
 *    未声明请求会真的发出去还可能显示绿，R-5 破防）。
 * MSW 拦 fetch（而非直接 vi.mock('fetch')），保留 client.ts 的 flatten / 401 / redirect 逻辑；
 * `onUnhandledRequest: 'error'` 是刻意的：任何未声明的请求都让用例失败，
 * 避免「打了真接口还以为绿了」。
 */
if (typeof window !== 'undefined') {
  /* 运行时判断而非 `in` 窄化：lib.dom 认为以下属性恒存在（`in` 的 false 分支
   * 会把 window 收窄成 never），但 jsdom 实际缺失它们。 */
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: (query: string): MediaQueryList => {
        /* 真实解析 min/max-width（jsdom 默认视口 1024px）：
         * 永远 false 会让 RrhDialog 等组件走移动 Drawer 分支（vaul），其指针手势
         * 依赖 jsdom 缺失的 API（setPointerCapture/computed transform）抛 Uncaught */
        const width = window.innerWidth || 1024;
        const minWidth = /min-width:\s*([\d.]+)px/.exec(query);
        const maxWidth = /max-width:\s*([\d.]+)px/.exec(query);
        const matches = minWidth
          ? width >= parseFloat(minWidth[1])
          : maxWidth
            ? width <= parseFloat(maxWidth[1])
            : false;
        return {
          matches,
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        } as MediaQueryList;
      },
    });
  }

  if (typeof window.ResizeObserver === 'undefined') {
    class ResizeObserverStub {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    window.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }

  if (typeof window.IntersectionObserver === 'undefined') {
    class IntersectionObserverStub {
      root: Element | Document | null = null;
      rootMargin: string = '';
      thresholds: readonly number[] = [];
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }
    window.IntersectionObserver =
      IntersectionObserverStub as unknown as typeof IntersectionObserver;
  }

  if (!window.scrollTo) {
    window.scrollTo = () => {};
  }

  /* vaul Drawer 的 onPointerDown 调用 setPointerCapture，jsdom 未实现该方法，
   * 点击 Drawer 内容会抛 Uncaught Exception（用例仍可绿但 vitest 记 4 errors） */
  /* 兜底：若某用例显式走 Drawer 分支，指针手势依赖 jsdom 缺失的 API，桩住防 Uncaught */
  if (typeof Element !== 'undefined' && !Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = () => {};
    Element.prototype.releasePointerCapture = () => {};
    Element.prototype.hasPointerCapture = () => false;
  }

  /* Node ≥22 的实验性 localStorage 全局会以空壳对象遮蔽 Storage 实现（原型上无
   * getItem/clear 等方法，afterEach 的 clear 直接抛 TypeError，曾致 9 个 DOM 用例
   * 文件全挂）。运行时检测缺方法时补内存版方法：优先就地修补现有全局对象
   * （bare 与 window.localStorage 可能是同一对象），不是同一对象时再补 window 侧。 */
  const memoryStore = new Map<string, string>();
  const storageMethods = {
    getItem: (key: string): string | null => (memoryStore.has(key) ? memoryStore.get(key)! : null),
    setItem: (key: string, value: string): void => void memoryStore.set(key, String(value)),
    removeItem: (key: string): void => void memoryStore.delete(key),
    clear: (): void => void memoryStore.clear(),
    key: (index: number): string | null => Array.from(memoryStore.keys())[index] ?? null,
    get length(): number {
      return memoryStore.size;
    },
  };
  const storageIsUsable = (s: Storage | undefined): boolean =>
    !!s && typeof s.clear === 'function' && typeof s.getItem === 'function';
  if (!storageIsUsable(typeof localStorage === 'undefined' ? undefined : localStorage)) {
    /* Node ≥22 的 Web Storage 全局是防伪属性（不可 assign），defineProperty 整体替换；
     * bare 与 window 两处指向同一方法集（共享同一内存 Map），afterEach 清理与组件读写保持一致。 */
    try {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        writable: true,
        value: storageMethods as unknown as Storage,
      });
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        writable: true,
        value: storageMethods as unknown as Storage,
      });
    } catch {
      /* 极端环境放弃修补：afterEach 用 clear?.() 容错，不让 setup 反向炸掉用例 */
    }
  }

  const { default: i18n } = await import('@/i18n/i18n');
  await i18n.changeLanguage('zh');
}

/* M1 必修（清单 §11.2 / v2 执行单 §2.1 #2）：MSW 三段生命周期无条件执行；
 * localStorage 仅存在于 DOM 环境，清理用 DOM 判断单独包住。 */
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});
afterEach(() => {
  server.resetHandlers();
  if (typeof window !== 'undefined') {
    localStorage.clear?.();
  }
  /* vitest 未开 globals，RTL 自动 cleanup 不注册——不显式清，上一用例 DOM 会泄入下一用例
   * （多测试同文件时 queryBy* 会命中残留节点，现有单用例文件恰好未暴露） */
  cleanup();
});
afterAll(() => {
  server.close();
});
