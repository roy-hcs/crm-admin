import { describe, expect, it } from 'vitest';
import type { MaterialItem } from '@/api/hooks/setting/promotionalMaterial';
import {
  inferMaterialImgType,
  materialItemToImageRows,
  normalizeMaterialDimensionInput,
  normalizeMaterialSortInput,
  parseMaterialSize,
  resolveImageRowSize,
  toMaterialImageItem,
} from './materialUtils';

/**
 * 推广素材纯函数用例（fe-a-11）。
 * oracle = 旧页 `add.html` 的排序归一化（`\D` 去前导 0、slice 4、0-9999）与
 * `presetSizeMap` 预设宽高映射、`CrmPromotionalMaterialServiceImpl` 的 sizeList 拼接口径。
 */

describe('normalizeMaterialSortInput（旧页 add.html oninput 口径）', () => {
  it('过滤非数字、去前导 0、截断 4 位', () => {
    // assert: 非数字被移除（旧页 replace(/\D/g,'')）
    expect(normalizeMaterialSortInput('12a3')).toBe('123');
    // assert: 前导 0 去掉但保留单独的 0（replace(/^0+(?=\d)/,'')）
    expect(normalizeMaterialSortInput('007')).toBe('7');
    expect(normalizeMaterialSortInput('0')).toBe('0');
    // assert: 超过 4 位截断（旧页 .slice(0,4) 对应排序上限 9999）
    expect(normalizeMaterialSortInput('123456')).toBe('1234');
  });
});

describe('normalizeMaterialDimensionInput（旧页 min=1 max=10000）', () => {
  it('仅保留正整数并封顶 10000', () => {
    // assert: 非法字符剔除、前导 0 归一
    expect(normalizeMaterialDimensionInput('01a08')).toBe('108');
    // assert: 超过 10000 封顶（旧页 max=10000）
    expect(normalizeMaterialDimensionInput('99999')).toBe('10000');
    // assert: 空串保持空串，交由提交校验拦截
    expect(normalizeMaterialDimensionInput('')).toBe('');
  });
});

describe('尺寸映射与回显', () => {
  it('inferMaterialImgType 按预设宽高反推类型，未知宽高回落自定义 5', () => {
    // assert: 1080x1080 命中预设 1（社媒方图）
    expect(inferMaterialImgType(1080, 1080)).toBe(1);
    // assert: 1200x628 命中预设 3（横版横幅）
    expect(inferMaterialImgType(1200, 628)).toBe(3);
    // assert: 非预设宽高按自定义类型 5 处理
    expect(inferMaterialImgType(800, 600)).toBe(5);
  });

  it('parseMaterialSize 解析 "宽x高" 字符串', () => {
    // assert: 常规 "宽x高" 解析出数值宽高
    expect(parseMaterialSize('1080x1920')).toEqual({ width: 1080, height: 1920 });
    // assert: 非法/空串返回空对象，不抛错
    expect(parseMaterialSize('')).toEqual({});
    expect(parseMaterialSize('abc')).toEqual({});
  });

  it('resolveImageRowSize：预设类型取固定值，自定义类型取输入框', () => {
    // assert: 预设类型忽略输入框中的宽高，取 presetSizeMap
    expect(
      resolveImageRowSize({
        key: 'k1',
        type: 2,
        width: '10',
        height: '20',
        imgUrl: '',
        fileName: '',
      }),
    ).toEqual({ width: 1080, height: 1920 });
    // assert: 自定义类型读取输入框数值
    expect(
      resolveImageRowSize({
        key: 'k2',
        type: 5,
        width: '800',
        height: '600',
        imgUrl: '',
        fileName: '',
      }),
    ).toEqual({ width: 800, height: 600 });
  });

  it('materialItemToImageRows 按同序 zip imgList/sizeList 重建图片行', () => {
    const item: MaterialItem = {
      id: 1,
      name: '素材A',
      imgList: ['https://cdn.example.com/a.png', 'https://cdn.example.com/b.png'],
      sizeList: ['1080x1080', '800x600'],
    };
    const rows = materialItemToImageRows(item);
    // assert: 每个图片 URL 生成一行，顺序与 imgList/sizeList 对齐
    expect(rows).toHaveLength(2);
    // assert: 预设尺寸行反推 type=1 且回填预设宽高
    expect(rows[0].type).toBe(1);
    expect(rows[0].width).toBe('1080');
    // assert: 非预设尺寸行按自定义 type=5 回填原始宽高与文件名
    expect(rows[1].type).toBe(5);
    expect(rows[1].width).toBe('800');
    expect(rows[1].fileName).toBe('b.png');
  });

  it('toMaterialImageItem 组装保存接口 imgList 项', () => {
    const payload = toMaterialImageItem(
      {
        key: 'k3',
        type: 3,
        width: '1200',
        height: '628',
        imgUrl: 'https://cdn.example.com/c.png',
        fileName: 'c.png',
      },
      'https://cdn.example.com/c.png',
    );
    // assert: 预设类型按预设宽高写入保存载荷（CrmMaterialImg）
    expect(payload).toEqual({
      type: 3,
      width: 1200,
      height: 628,
      imgUrl: 'https://cdn.example.com/c.png',
    });
  });
});
