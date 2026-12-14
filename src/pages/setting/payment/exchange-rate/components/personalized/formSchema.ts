import {
  EMPTY_APPLICABLE_USER_SETTINGS,
  type ApplicableType,
  type PersonalizedRateFormValues,
} from '@/api/hooks/setting/personalizedRate';

/**
 * 个性化汇率弹窗的 RHF 表单形状。
 *
 * 为什么与 `PersonalizedRateFormValues` 分开：
 *   - 表单里 `sort / inRate / outRate` 必须是字符串（输入框受控），提交前才转数字；
 *   - `sCurrency / tCurrency` 不是用户直接填的，而是选货币对时从 option 文本拆出来的，
 *     单独放在 `pair` 状态里，避免用户改不了却又参与校验的隐藏字段。
 */
export interface PersonalizedRateFormSchema {
  exchangeRateId: string;
  sort: string;
  inRate: string;
  outRate: string;
  applicableTypes: string[];
  roles: string[];
  tags: string[];
  countryId: string;
  userIds: string[];
  userSubIds: string[];
  agentSubIds: string[];
}

export const EMPTY_RATE_FORM: PersonalizedRateFormSchema = {
  exchangeRateId: '',
  sort: '',
  inRate: '',
  outRate: '',
  applicableTypes: [],
  roles: [],
  tags: [],
  countryId: '',
  userIds: [],
  userSubIds: [],
  agentSubIds: [],
};

/** 表单值 + 选中的货币对 → API 层入参 */
export function toRateFormValues(
  values: PersonalizedRateFormSchema,
  pair: { sCurrency: string; tCurrency: string },
  id = '',
): PersonalizedRateFormValues {
  return {
    id,
    exchangeRateId: values.exchangeRateId,
    sCurrency: pair.sCurrency,
    tCurrency: pair.tCurrency,
    sort: values.sort,
    inRate: values.inRate,
    outRate: values.outRate,
    applicableUserSettings: {
      ...EMPTY_APPLICABLE_USER_SETTINGS,
      applicableTypes: values.applicableTypes as ApplicableType[],
      roles: values.roles,
      tags: values.tags,
      countryId: values.countryId,
      userIds: values.userIds,
      userSubIds: values.userSubIds,
      agentSubIds: values.agentSubIds,
    },
  };
}
