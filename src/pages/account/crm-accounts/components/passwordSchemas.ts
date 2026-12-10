import type { TFunction } from 'i18next';
import * as z from 'zod';
import { LOGIN_PASSWORD_MAX_LENGTH, passwordSchema } from '@/lib/validators';

/**
 * 创建 CRM 账户表单字段校验。
 * CAP-31830：登录密码选填，填写时按 8-30 位（大小写字母 + 数字）校验。
 */
export const addUserSchema = (t: TFunction<'translation', undefined>) => {
  return {
    lastName: z.string().min(1, t('rules.required', { field: t('rules.lastName') })),
    name: z
      .string()
      .min(1, t('rules.required', { field: t('rules.firstName') }))
      .max(32, t('rules.limitLength', { field: 32 })),
    mzone: z.string(),
    mobile: z
      .string()
      .min(1, t('rules.required', { field: t('rules.mobile') }))
      .regex(/^\d{11}$/, t('rules.pattern', { field: t('rules.mobile') }))
      .or(z.literal('')),
    email: z
      .string()
      .min(1, t('rules.required', { field: t('rules.email') }))
      .email(t('rules.pattern', { field: t('rules.email') })),
    inviter: z.string().optional(),
    pwd: passwordSchema(t, { optional: true, max: LOGIN_PASSWORD_MAX_LENGTH }),
    preferenceLanguage: z
      .string()
      .min(1, t('rules.required', { field: t('rules.preferenceLanguage') })),
    accountType: z.string().min(1, t('rules.required', { field: t('rules.accountType') })),
    roleId: z.string().min(1, t('rules.required', { field: t('rules.roleId') })),
    colorPreference: z.string().min(1, t('rules.required', { field: t('rules.colorPreference') })),
    status: z.string().min(1, t('rules.required', { field: t('table.status') })),
    country: z.string().optional(),
  };
};

/**
 * 重置密码校验：登录密码按 CAP-31830 放宽到 8-30 位，资金密码仍按 8-20 位。
 * max 由调用方按 type 场景传入，避免资金密码被一起放宽。
 */
export const resetPasswordSchema = (t: TFunction<'translation', undefined>, max: number) => {
  return z
    .object({
      newPassword: passwordSchema(t, { field: t('common.newPassword'), max }),
      againPassword: z.string().min(1, t('rules.required', { field: t('common.confirmPassword') })),
    })
    .refine(data => data.newPassword === data.againPassword, {
      message: t('common.passwordsNotMatch') || 'Passwords do not match',
      path: ['againPassword'],
    });
};
