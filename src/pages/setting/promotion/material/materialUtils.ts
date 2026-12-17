/**
 * 推广素材管理 · 纯函数工具
 *
 * 收敛旧页 `add.html` / `promotional_materials.html` 中的尺寸映射、图片回显、
 * 排序输入归一化等逻辑，便于弹窗与列表共用及单测覆盖。
 */
import {
  MATERIAL_PRESET_SIZES,
  type MaterialImageFormRow,
  type MaterialImageItem,
  type MaterialImgType,
  type MaterialItem,
} from '@/api/hooks/setting/promotionalMaterial';

/** 推广素材列表筛选条件（与 CrmMaterialDTO 查询字段一致） */
export type MaterialFilterValues = {
  name: string;
  category: string;
  status: string;
  type: string;
};

export const EMPTY_MATERIAL_FILTER: MaterialFilterValues = {
  name: '',
  category: '',
  status: '',
  type: '',
};

/** 按宽高反推尺寸类型：命中预设尺寸返回对应类型，否则按自定义尺寸（5） */
export function inferMaterialImgType(
  width?: number | null,
  height?: number | null,
): MaterialImgType {
  if (!width || !height) return 1;
  for (const key of [1, 2, 3, 4] as const) {
    const preset = MATERIAL_PRESET_SIZES[key];
    if (preset.width === width && preset.height === height) return key;
  }
  return 5;
}

/** 解析列表接口 sizeList 的 `"宽x高"` 字符串 */
export function parseMaterialSize(size?: string | null): {
  width?: number;
  height?: number;
} {
  if (!size) return {};
  const match = /^(\d+)\s*[xX×]\s*(\d+)$/.exec(size.trim());
  if (!match) return {};
  return { width: Number(match[1]), height: Number(match[2]) };
}

/** 尺寸类型预设宽高（自定义尺寸返回 null，需读取输入框） */
export function getPresetSize(type: MaterialImgType): { width: number; height: number } | null {
  if (type === 5) return null;
  return MATERIAL_PRESET_SIZES[type];
}

/** 解析表单行的最终宽高：预设类型取固定值，自定义类型取输入框数字 */
export function resolveImageRowSize(row: MaterialImageFormRow): {
  width?: number;
  height?: number;
} {
  const preset = getPresetSize(row.type);
  if (preset) return preset;
  const width = row.width.trim() === '' ? undefined : Number(row.width);
  const height = row.height.trim() === '' ? undefined : Number(row.height);
  return {
    width: width !== undefined && Number.isFinite(width) ? width : undefined,
    height: height !== undefined && Number.isFinite(height) ? height : undefined,
  };
}

/**
 * 列表行 → 弹窗图片行（编辑回显）。
 *
 * 后端列表只返回 `imgList`（URL 数组）与 `sizeList`（`"宽x高"` 数组），没有图片 `type`；
 * 旧页由服务端渲染 `imgList` 对象补出。这里按同序 zip 两个数组并反推 `type`，
 * 若后端后续补齐详情接口，只需替换本函数的数据源（已列入待后端确认清单）。
 */
export function materialItemToImageRows(item: MaterialItem): MaterialImageFormRow[] {
  const urls = item.imgList ?? [];
  const sizes = item.sizeList ?? [];
  return urls.map((imgUrl, index) => {
    const { width, height } = parseMaterialSize(sizes[index]);
    const type = inferMaterialImgType(width, height);
    const resolved = getPresetSize(type) ?? { width: width ?? 1080, height: height ?? 1080 };
    const fileName = imgUrl.substring(imgUrl.lastIndexOf('/') + 1);
    return {
      key: `existing-${index}-${imgUrl}`,
      type,
      width: String(resolved.width),
      height: String(resolved.height),
      imgUrl,
      fileName,
      previewUrl: imgUrl,
    };
  });
}

/** 图片行 → 保存接口 imgList 项（提交前校验已通过时调用） */
export function toMaterialImageItem(row: MaterialImageFormRow, imgUrl: string): MaterialImageItem {
  const { width, height } = resolveImageRowSize(row);
  return {
    type: row.type,
    width,
    height,
    imgUrl,
  };
}

/**
 * 排序输入归一化：仅数字、去前导 0、最多 4 位（旧页 add.html oninput 口径，范围 0-9999）。
 */
export function normalizeMaterialSortInput(value: string): string {
  return value
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, 4);
}

/** 宽高输入归一化：仅正整数且不超过 10000（旧页 min=1 max=10000） */
export function normalizeMaterialDimensionInput(value: string): string {
  const digits = value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (digits === '') return '';
  return String(Math.min(10000, Number(digits)));
}
