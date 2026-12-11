/**
 * 菜单管理页类型定义
 *
 * 只放「菜单表单」这一层的前端类型与常量，接口出入参类型仍沿用
 * `@/api/hooks/system`（MenuListItem / AddManagementMenu / EditManagementMenu），
 * 避免与既有接口层重复定义。
 */

/** 菜单类型，与 sys_menu.menu_type 一致：M-目录，C-菜单，F-按钮 */
type MenuTypeValue = 'M' | 'C' | 'F';

/** 会随菜单类型联动显隐的字段（其余字段任何类型下都展示） */
type MenuConditionalField = 'url' | 'target' | 'perms' | 'icon';

/**
 * 字段显隐规则，逐条对齐旧版
 * `crm-admin/src/main/resources/templates/system/menu/{add,edit}.html` 的 `menuVisible()`：
 * - M（目录）：显示图标，隐藏请求地址 / 打开方式 / 权限标识
 * - C（菜单）：显示请求地址 / 打开方式 / 权限标识，隐藏图标
 * - F（按钮）：只显示权限标识，隐藏请求地址 / 打开方式 / 图标
 *
 * 注意：隐藏只是不渲染输入框，字段值仍留在表单里随提交一起发送——与旧版
 * 「CSS 隐藏 form-group、serialize 时照常带上」的行为一致，不做值清空。
 */
const MENU_FIELD_VISIBILITY: Record<MenuTypeValue, Record<MenuConditionalField, boolean>> = {
  M: { url: false, target: false, perms: false, icon: true },
  C: { url: true, target: true, perms: true, icon: false },
  F: { url: false, target: false, perms: true, icon: false },
};

/** 菜单类型未选择时（新增弹窗初始态）全部字段可见，与旧版「未选中任何 radio 时不执行 menuVisible」一致 */
const MENU_FIELD_VISIBILITY_FALLBACK: Record<MenuConditionalField, boolean> = {
  url: true,
  target: true,
  perms: true,
  icon: true,
};

/** 按菜单类型取字段显隐；类型为空或历史脏数据时退回全可见 */
export function getMenuFieldVisibility(menuType: string): Record<MenuConditionalField, boolean> {
  return MENU_FIELD_VISIBILITY[menuType as MenuTypeValue] ?? MENU_FIELD_VISIBILITY_FALLBACK;
}
