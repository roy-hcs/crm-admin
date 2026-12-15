/**
 * 钱包设置 · API hooks
 *
 * 读取走 `GET /system/config/getConfig?key=...`（纯文本响应，使用 apiGetText），
 * 保存走 `POST /system/platFormSetting/edit`（JSON，按非空字段部分落库）。
 * 两个端点均已在 atlas 契约快照登记，无 Mock、无待补接口。
 */
import { apiGetText, apiPost } from '@/api/client';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  WALLET_SETTING_CONFIG_KEYS,
  type SaveWalletSettingParams,
  type WalletSettingSwitchValue,
} from './types';

export const walletSettingQueryKeys = {
  account: ['walletSetting', 'account'] as const,
  allowCreate: ['walletSetting', 'allowCreate'] as const,
};

/** 将 getConfig 返回的任意值归一为表单用 '1' / '0'（仅 '1' 视为开启，其余按关闭兜底） */
export function normalizeWalletSettingSwitchValue(value: unknown): WalletSettingSwitchValue {
  return String(value ?? '').trim() === '1' ? '1' : '0';
}

/** 读取钱包账户显示开关（sys.crmConfig.walletSetting.account） */
export function useWalletAccountSetting() {
  return useQuery({
    queryKey: walletSettingQueryKeys.account,
    queryFn: () =>
      apiGetText<string>(`/system/config/getConfig?key=${WALLET_SETTING_CONFIG_KEYS.account}`).then(
        normalizeWalletSettingSwitchValue,
      ),
  });
}

/** 读取是否允许用户创建钱包（sys.crmConfig.walletSetting.allow.create） */
export function useAllowCreateWalletSetting() {
  return useQuery({
    queryKey: walletSettingQueryKeys.allowCreate,
    queryFn: () =>
      apiGetText<string>(
        `/system/config/getConfig?key=${WALLET_SETTING_CONFIG_KEYS.allowCreate}`,
      ).then(normalizeWalletSettingSwitchValue),
  });
}

/** 保存钱包设置（只提交本页两个字段，不覆盖其它 platFormSetting 配置） */
export function useSaveWalletSettings() {
  return useMutation({
    mutationFn: (data: SaveWalletSettingParams) => apiPost('/system/platFormSetting/edit', data),
  });
}
