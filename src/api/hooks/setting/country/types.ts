/**
 * 国家管理 · 类型定义
 *
 * 后端事实来源：`CrmCountry`（crm-common .../system/domain/CrmCountry.java）
 * 与 `CrmCountryController`（/system/country）。字段 1:1 对齐实体，
 * 老页面模板 system/crmCountry/{crmCountry,edit,batchDialog,chooseCountryDialog}.html。
 *
 * ⚠️ 契约纪律：本页 5 个业务端点在 atlas 快照均已登记
 * （list / edit / changeStatus / batchSetting / chooseCountries），
 * 无需 Mock。status 为 Boolean（后端 `Boolean status`），不是 '0'/'1' 字符串。
 */

/** 国家条目（对齐 CrmCountry 实体） */
export interface CountryItem {
  /** id */
  id: number;
  /** 状态：true 启用 / false 停用（后端 Boolean） */
  status: boolean;
  /** 排序，越大越靠前 */
  sort: number;
  /** 国家名称（后端按 locale 返回对应语言） */
  countryName: string;
  /** 所属洲编码（分组 key） */
  continent: string;
  /** 所属洲名称（后端按 locale 翻译后返回） */
  continentName: string;
  /** 语言标签 */
  language?: string;
  /** 国家编码 */
  countryCode?: string;
}

/** POST /system/country/list 入参 */
export interface CountryListParams {
  pageNum: number;
  pageSize: number;
  /** 国家名称模糊搜索 */
  countryName?: string;
}

/** POST /system/country/list 返回（TableDataInfo） */
export interface CountryListResult {
  rows: CountryItem[];
  total: number;
  code?: number;
  msg?: string;
}

/** GET /system/country/chooseCountries 里按洲分组的结构 */
export interface CountryGroup {
  /** 洲名称 */
  continent: string;
  /** 该洲下的国家，status 已被后端改写为「是否选中」 */
  country: CountryItem[];
}

/** GET /system/country/chooseCountries 的 data */
export interface CountryChooseData {
  dataList: CountryGroup[];
  /** 回显的选中国家 id 串（逗号分隔） */
  country: string;
}

/**
 * 编辑弹窗表单值。
 * FormSwitch 用 '1'/'0' 字符串承载，提交时归一为 Boolean。
 */
export interface CountryFormValues {
  id: number;
  /** 国家名（只读展示） */
  countryName: string;
  /** 状态开关：'1' 启用 / '0' 停用 */
  status: '1' | '0';
  /** 排序，正整数字符串 */
  sort: string;
}

/** POST /system/country/edit 入参 */
export interface CountryEditParams {
  id: number;
  status: boolean;
  sort: number;
}

/** POST /system/country/changeStatus 入参 */
export interface CountryChangeStatusParams {
  id: number;
  status: boolean;
}
