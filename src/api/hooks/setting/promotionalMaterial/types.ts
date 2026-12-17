/**
 * 推广素材管理 · 类型定义
 *
 * 后端事实来源：`CrmPromotionalMaterialsController`（`/system/marketing/material`）、
 * `CrmMaterial` / `CrmMaterialImg` / `CrmMaterialDTO` / `CrmMaterialVo`、
 * `CrmMaterialMapper.xml`、`CrmMaterialImgMapper.xml`。
 * 旧页基线：`templates/system/crmPromotionalMaterials/{promotional_materials,add}.html`。
 *
 * 字段口径：
 * - `category`：1 活动推广 / 2 代理招募 / 3 权益说明 / 4 开户转化 / 5 品牌素材；
 * - `status`：1 上架中 / 2 已下架 / 3 草稿（以后端旧页字典 `crm_material_status_type` 与
 *   模板判断 `row.status == 1` 为准）；
 * - `imgList` 在列表接口（`CrmMaterialVo`）中是图片 URL 字符串数组，在保存接口
 *   （`CrmMaterialDTO`）中是 `CrmMaterialImg` 对象数组；
 * - `sizeList` 为列表接口按图片顺序拼出的 `"宽x高"` 字符串数组（`CrmPromotionalMaterialServiceImpl`）。
 */
import type { BasicRes } from '@/api/types';

/** 素材分类 */
export type MaterialCategory = 1 | 2 | 3 | 4 | 5;

/** 素材状态：1 上架中 / 2 已下架 / 3 草稿 */
export type MaterialStatus = 1 | 2 | 3;

/** 图片尺寸类型：1 社媒方图 / 2 竖版故事 / 3 横版横幅 / 4 长图海报 / 5 自定义尺寸 */
export type MaterialImgType = 1 | 2 | 3 | 4 | 5;

/** 保存接口中的图片对象（CrmMaterialImg） */
export type MaterialImageItem = {
  id?: number | null;
  materialId?: number | null;
  type: MaterialImgType;
  width?: number | null;
  height?: number | null;
  imgUrl: string;
};

/** 列表行（CrmMaterialVo） */
export type MaterialItem = {
  id: number;
  name: string;
  englishName?: string | null;
  sort?: number | null;
  category?: MaterialCategory | null;
  status?: MaterialStatus | null;
  downloadCount?: number | null;
  describe?: string | null;
  tag?: string | null;
  tagList?: string[] | null;
  /** 图片 URL 列表（与 sizeList 顺序对应） */
  imgList?: string[] | null;
  /** 尺寸字符串列表，格式 `"宽x高"` */
  sizeList?: string[] | null;
  createBy?: string | null;
  createTime?: string | null;
  updateBy?: string | null;
  updateTime?: string | null;
};

export type MaterialListParams = {
  pageNum: number;
  pageSize: number;
  orderByColumn?: string;
  isAsc?: string;
  name?: string;
  category?: string;
  status?: string;
  /** 尺寸筛选，对应 CrmMaterialDTO.type（按图片 type 过滤） */
  type?: string;
};

export type MaterialListRes = BasicRes<MaterialItem>;

/** 保存接口入参（CrmMaterialDTO，@RequestBody JSON） */
export type MaterialSaveParams = {
  id?: number;
  name: string;
  englishName?: string;
  sort: number;
  category?: number;
  status?: number;
  describe?: string;
  tag?: string;
  imgList: MaterialImageItem[];
};

/** 状态切换入参 */
export type MaterialToggleStatusParams = {
  id: number;
  /** 目标状态：1 上架中 / 2 已下架 */
  status: 1 | 2;
};

/** 批量状态更新入参 */
export type MaterialBatchStatusParams = {
  /** 逗号分隔的 id 串 */
  ids: string;
  /** 目标状态：1 上架中 / 2 已下架 */
  status: 1 | 2;
};

/** 尺寸类型对应的预设宽高（旧页 add.html `presetSizeMap`） */
export const MATERIAL_PRESET_SIZES: Record<
  Exclude<MaterialImgType, 5>,
  { width: number; height: number }
> = {
  1: { width: 1080, height: 1080 },
  2: { width: 1080, height: 1920 },
  3: { width: 1200, height: 628 },
  4: { width: 1240, height: 1754 },
};

/** 表单中的图片尺寸行（图片文件未上传前先本地暂存） */
export type MaterialImageFormRow = {
  key: string;
  type: MaterialImgType;
  width: string;
  height: string;
  imgUrl: string;
  fileName: string;
  /** 新选择的本地文件，提交时统一上传 */
  file?: File;
  /** 本地预览地址（blob:） */
  previewUrl?: string;
};
