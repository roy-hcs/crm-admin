import { describe, expect, it } from 'vitest';
import {
  getInvalidPhones,
  getInvalidWalletAddresses,
  getPhoneFormatError,
  isWalletAddressValid,
  splitBlacklistContent,
  standardizeBlacklistValue,
} from './blacklistUtils';

describe('blacklistUtils', () => {
  it('splitBlacklistContent 按换行/中英文逗号/分号拆分、去空并保持顺序去重', () => {
    const result = splitBlacklistContent(' a@b.com\n c@d.com, a@b.com；e@f.com;  ');
    // assert: 拆分后去空、按首次出现顺序去重（a@b.com 只保留一次）
    expect(result).toEqual(['a@b.com', 'c@d.com', 'e@f.com']);
  });

  it('standardizeBlacklistValue 对齐后端各类型清洗规则', () => {
    // assert: 邮箱去空白并转小写
    expect(standardizeBlacklistValue(1, ' A@Example.COM ')).toBe('a@example.com');
    // assert: 手机号仅保留 + 与数字
    expect(standardizeBlacklistValue(3, '+86 138-0000')).toBe('+861380000');
    // assert: 姓名生日保留结尾 8 位生日，姓名去空白转大写后拼接
    expect(standardizeBlacklistValue(6, 'zhang san 19900101')).toBe('ZHANGSAN/19900101');
    // assert: 钱包地址去空白并转小写
    expect(standardizeBlacklistValue(8, '0xABC DEF')).toBe('0xabcdef');
  });

  it('getPhoneFormatError 号段匹配允许末尾 *，精确匹配不允许 *', () => {
    // assert: 号段匹配允许以单个 * 结尾
    expect(getPhoneFormatError(4, '+861380000*')).toBeNull();
    // assert: 自动匹配按号段口径同样允许末尾 *
    expect(getPhoneFormatError(2, '138*')).toBeNull();
    // assert: 精确匹配出现 * 返回仅号段允许通配符错误
    expect(getPhoneFormatError(1, '138*')).toBe('phoneStarOnlySegment');
    // assert: * 出现在中间返回只能写末尾错误
    expect(getPhoneFormatError(4, '13*8')).toBe('phoneStarTail');
    // assert: 含非法字符返回格式错误
    expect(getPhoneFormatError(1, '138abc')).toBe('phoneFormat');
  });

  it('钱包地址校验按所选网络正则判断，未知网络不做格式校验', () => {
    const trc20 = 'T' + 'A'.repeat(33);
    // assert: 符合 TRC20 规则的地址有效
    expect(isWalletAddressValid('TRC20', trc20)).toBe(true);
    // assert: 不符合 TRC20 规则的地址无效
    expect(isWalletAddressValid('TRC20', '0x1234')).toBe(false);
    // assert: 未知网络不做格式校验，视为有效
    expect(isWalletAddressValid('UNKNOWN_NET', 'anything')).toBe(true);
    // assert: 批量返回与网络格式不符的地址列表
    expect(getInvalidWalletAddresses('TRC20', [trc20, 'bad'])).toEqual(['bad']);
  });

  it('getInvalidPhones 返回格式不正确的手机号列表', () => {
    // assert: 合法号段被过滤，仅保留格式错误值
    expect(getInvalidPhones(4, ['+861380000*', '138abc', '1395'])).toEqual(['138abc']);
  });
});
