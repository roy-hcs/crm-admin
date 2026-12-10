import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import {
  LOGIN_PASSWORD_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@/lib/validators';
import { addUserSchema, resetPasswordSchema } from './passwordSchemas';

/** t stub 只回 key（带插值时附 min-max），不断文案 */
const t = ((key: string, opts?: { min?: number; max?: number }) =>
  opts?.min != null && opts?.max != null
    ? `${key}:${opts.min}-${opts.max}`
    : key) as unknown as TFunction;

/** 生成含大小写字母+数字的指定长度密码 */
const pwdOf = (length: number) => 'Abcdefg1'.repeat(Math.ceil(length / 8)).slice(0, length);

describe('drift-09 / CAP-31830 CRM 登录密码 8-30 位', () => {
  it('常量口径：登录密码上限 30，通用（资金密码）上限仍为 20', () => {
    // assert: 密码长度常量口径：下限 8、通用上限 20、登录密码上限 30
    expect(PASSWORD_MIN_LENGTH).toBe(8);
    expect(LOGIN_PASSWORD_MAX_LENGTH).toBe(30);
    expect(PASSWORD_MAX_LENGTH).toBe(20);
  });

  it('共享 placeholder 文案参数化：不得写死数字，避免跨页口径漂移', () => {
    for (const locale of ['zh', 'en'] as const) {
      const content = readFileSync(resolve(process.cwd(), `src/locales/${locale}.json`), 'utf-8');
      const found = /"pwdPlaceholder"\s*:\s*"([^"]+)"/.exec(content)?.[1];
      // assert: placeholder 文案参数化，不得写死 8-20 / 8-30 造成跨页漂移
      expect(found, `${locale}.json 缺少 pwdPlaceholder`).toBeDefined();
      expect(found).toContain('{{min}}');
      expect(found).toContain('{{max}}');
      expect(found).not.toMatch(/\b8-20\b|\b8-30\b/);
    }
  });

  it('创建账户表单：30 位通过、31 位拒绝、留空通过（选填）', () => {
    const pwdSchema = addUserSchema(t).pwd;
    // assert: 创建账户密码 30 位通过、31 位拒绝、留空通过（选填）
    expect(pwdSchema.safeParse(pwdOf(30)).success).toBe(true);
    expect(pwdSchema.safeParse(pwdOf(31)).success).toBe(false);
    expect(pwdSchema.safeParse('').success).toBe(true);
  });

  it('重置登录密码：30 位通过、31 位拒绝', () => {
    const schema = resetPasswordSchema(t, LOGIN_PASSWORD_MAX_LENGTH);
    const build = (pwd: string) => ({ newPassword: pwd, againPassword: pwd });
    // assert: 重置登录密码 30 位通过、31 位拒绝
    expect(schema.safeParse(build(pwdOf(30))).success).toBe(true);
    expect(schema.safeParse(build(pwdOf(31))).success).toBe(false);
  });

  it('重置资金密码：仍按 20 位上限，21 位拒绝', () => {
    const schema = resetPasswordSchema(t, PASSWORD_MAX_LENGTH);
    const build = (pwd: string) => ({ newPassword: pwd, againPassword: pwd });
    // assert: 重置资金密码仍按通用 20 位上限，21 位拒绝
    expect(schema.safeParse(build(pwdOf(20))).success).toBe(true);
    expect(schema.safeParse(build(pwdOf(21))).success).toBe(false);
  });
});
