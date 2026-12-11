/** 个性化汇率筛选表单的形状与空值（与旧页 7 个筛选项一一对应） */
export interface PersonalizedRateFilterValues {
  exchangeRateId: string;
  userId: string;
  agentSubId: string;
  userSubId: string;
  roleId: string;
  /** 后端 `params[tagId]` 用 `REPLACE(..., ',', '|')` 拼正则，天生支持多选逗号串 */
  tagIds: string[];
  countryId: string;
}

export const EMPTY_RATE_FILTERS: PersonalizedRateFilterValues = {
  exchangeRateId: '',
  userId: '',
  agentSubId: '',
  userSubId: '',
  roleId: '',
  tagIds: [],
  countryId: '',
};
