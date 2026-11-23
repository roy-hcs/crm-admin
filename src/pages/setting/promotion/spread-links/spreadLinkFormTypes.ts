/**
 * 推广链接表单载荷类型（P3c 批 4）。
 * 事实来源 = 旧模板 submitHandler 的 JSON 组装逻辑：
 * - addPersonalLink.html:802-849（个人新增）
 * - editPersonalLink.html:860-935（个人编辑：无 currencies 字段、含 id）
 * - addDirect.html:737-877 / addAgent.html（平台直客/代理，批 4b）
 * POST /system/spreadLink/{add,edit} 均为 @RequestBody SpreadLink（JSON 体）。
 */

/** 个人链接资源选择：服务器 → 账号类型 → 杠杆（selectedAccountTypeKeys） */
export interface SpreadLinkAccountTypeSelection {
  serverId: string;
  serverName: string;
  typeId: string;
  typeName: string;
  associationId: string;
  /** 该账号类型的预设杠杆候选（getServerAccountTypes typeList[].lever） */
  levers: string[];
  /** 已勾选杠杆；有预设杠杆时至少一项（提交校验） */
  selectedLever: string[];
}

/** leverListStr 数组元素：按服务器分组的账号类型+杠杆 */
export interface SpreadLinkLeverListEntry {
  serverId: string;
  accountTypes: { accountType: string; leverages: string }[];
}

/** 个人链接新增载荷（addPersonalLink.html:829-847 一比一）。type 而非 interface：可赋给 Record<string, unknown> 供 apiPost */
export type PersonalLinkAddPayload = {
  linkName: string;
  spreadCode: string;
  /** 域名配置 id（SpreadLinkConfig.id） */
  platformWeb: string;
  channel: string;
  userId: string;
  sort: number;
  belongType: '1';
  /** 个人链接仅开放直客邀请 */
  linkType: string;
  /** 固定 3 = 指定用户（同归属人） */
  visibleRange: number;
  /** 可见用户 = 归属人 */
  userIds: string;
  /** 固定 1 = 所有用户 */
  useableRange: number;
  accountGroup: string;
  defaultRole: string;
  currencies: string;
  /** JSON 字符串字段 */
  leverListStr: string;
  /** JSON 字符串字段 */
  currencyListStr: string;
};

/** 个人链接编辑载荷（editPersonalLink.html doSave：+id，无 currencies 字段） */
export type PersonalLinkEditPayload = PersonalLinkAddPayload & { id: string };

/** 由已选资源状态组装 leverListStr（旧页 :810-827 同款：按服务器分组、过滤空账号类型） */
export function buildLeverListStr(
  selectedServerIds: string[],
  selections: Record<string, SpreadLinkAccountTypeSelection>,
): string {
  const leverList: SpreadLinkLeverListEntry[] = selectedServerIds
    .map(serverId => ({
      serverId,
      accountTypes: Object.values(selections)
        .filter(info => String(info.serverId) === serverId)
        .map(info => ({
          accountType: info.typeId,
          leverages: (info.selectedLever ?? []).join(','),
        })),
    }))
    .filter(entry => entry.accountTypes.length > 0);
  return JSON.stringify(leverList);
}
