/**
 * 钱包设置 · 类型定义
 *
 * 后端事实来源：
 * - 读取：`GET /system/config/getConfig?key=...`（SysConfigController#getConfig）
 *   - `sys.crmConfig.walletSetting.account`：钱包账户显示开关
 *   - `sys.crmConfig.walletSetting.allow.create`：是否允许用户创建钱包
 * - 保存：`POST /system/platFormSetting/edit`（PlatFormSettingController#editPlatFormSetting）
 *   后端按 `!= null` 逐字段落库，只提交本页两个字段不会覆盖其他配置。
 *
 * 旧页面 `templates/system/config/wallet_setting.html` 用 '1' / '0' 表示开关与是否。
 */

/** 本页消费的 sys_config key（与旧模板 / 后端 handleConfig 一致） */
export const WALLET_SETTING_CONFIG_KEYS = {
  account: 'sys.crmConfig.walletSetting.account',
  allowCreate: 'sys.crmConfig.walletSetting.allow.create',
} as const;

/** 开关 / 是否统一用字符串 '1' | '0' 承载（FormSwitch / FormRadio 约定） */
export type WalletSettingSwitchValue = '1' | '0';

/** 钱包设置表单值 */
export type WalletSettingFormValues = {
  /** 钱包账户：'1' 显示 / '0' 隐藏 */
  walletAccountSetting: WalletSettingSwitchValue;
  /** 是否允许用户创建钱包：'1' 是 / '0' 否 */
  allowCreateWallet: WalletSettingSwitchValue;
};

/** POST /system/platFormSetting/edit 入参（仅本页字段，部分提交） */
export type SaveWalletSettingParams = WalletSettingFormValues;
