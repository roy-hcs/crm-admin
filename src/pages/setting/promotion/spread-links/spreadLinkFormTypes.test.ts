import { describe, expect, it } from 'vitest';
import { buildLeverListStr } from './spreadLinkFormTypes';
import type { SpreadLinkAccountTypeSelection } from './spreadLinkFormTypes';

/**
 * P3c 批 4a 载荷组装纯函数用例（oracle = 旧 addPersonalLink.html:810-827 的
 * leverListStr JSON 组装语义：按服务器分组、过滤空账号类型、杠杆 join(',')）。
 */

const sel = (over: Partial<SpreadLinkAccountTypeSelection>): SpreadLinkAccountTypeSelection => ({
  serverId: 'srv1',
  serverName: 'S1',
  typeId: 'T1',
  typeName: 'Cent',
  associationId: 'A1',
  levers: ['100', '200'],
  selectedLever: ['100'],
  ...over,
});

describe('buildLeverListStr（P3c 批 4a）', () => {
  it('按服务器分组并序列化为 JSON 字符串', () => {
    const json = buildLeverListStr(['srv1', 'srv2'], {
      'srv1:T1': sel({ serverId: 'srv1', typeId: 'T1' }),
      'srv2:T9': sel({ serverId: 'srv2', typeId: 'T9', selectedLever: ['100', '200'] }),
    });
    const parsed = JSON.parse(json) as {
      serverId: string;
      accountTypes: { accountType: string; leverages: string }[];
    }[];
    // assert: 每服务器一条、accountTypes 含 {accountType, leverages} 且杠杆逗号串
    expect(parsed).toHaveLength(2);
    expect(parsed[0].serverId).toBe('srv1');
    expect(parsed[0].accountTypes[0].accountType).toBe('T1');
    expect(parsed[0].accountTypes[0].leverages).toBe('100');
    expect(parsed[1].accountTypes[0].leverages).toBe('100,200');
  });

  it('过滤没有账号类型选择的空服务器（旧页 filter accountTypes.length > 0）', () => {
    const json = buildLeverListStr(['srv1', 'srvEmpty'], {
      'srv1:T1': sel({ serverId: 'srv1' }),
    });
    const parsed = JSON.parse(json) as { serverId: string }[];
    // assert: srvEmpty 无任何 selection → 不出现在 leverListStr
    expect(parsed).toHaveLength(1);
    expect(parsed[0].serverId).toBe('srv1');
  });
});
