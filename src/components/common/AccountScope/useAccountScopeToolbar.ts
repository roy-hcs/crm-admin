import { useCallback, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

import { EMPTY_ACCOUNT_SCOPE, toAccountScopeRequest, type AccountScopeValue } from './types';

/**
 * 列表页工具栏账户范围的状态与参数回写。
 *
 * 各列表页普遍把查询条件拆成 `params`（params[...] 形式提交）和 `otherParams`（顶层字段），
 * 这里统一把账户范围的结果写回这两处，并在应用/清空范围时回到第一页，避免落在超出结果集的空页。
 * 页面只需把返回值挂到 <AccountScope />，并在自己的 reset 里调用 resetScope()。
 *
 * 参数类型由调用方的 setState 推断，这里只做结构合并，不引入宽松类型。
 */
export function useAccountScopeToolbar<
  TParams extends object,
  TOther extends object = Record<string, never>,
>(
  setParams: Dispatch<SetStateAction<TParams>>,
  setOtherParams?: Dispatch<SetStateAction<TOther>>,
  setPageNum?: Dispatch<SetStateAction<number>>,
) {
  const [accountScope, setAccountScope] = useState<AccountScopeValue>({
    ...EMPTY_ACCOUNT_SCOPE,
  });

  const onChange = useCallback(
    (next: AccountScopeValue) => {
      setAccountScope(next);
      const fields = toAccountScopeRequest(next);
      setParams(prev => ({ ...prev, ...fields.params }) as TParams);
      setOtherParams?.(prev => ({ ...prev, accounts: fields.accounts }) as TOther);
      setPageNum?.(0);
    },
    [setParams, setOtherParams, setPageNum],
  );

  const resetScope = useCallback(() => setAccountScope({ ...EMPTY_ACCOUNT_SCOPE }), []);

  return { accountScope, onChange, resetScope };
}
