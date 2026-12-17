import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { ImageUp, Plus, Trash2, ZoomIn } from 'lucide-react';
import { RrhDialog } from '@/components/common/RrhDialog';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhSelect } from '@/components/common/RrhSelect';
import { RrhForm } from '@/components/form/RrhForm';
import { FormInput } from '@/components/form/FormInput';
import { FormSelect } from '@/components/form/FormSelect';
import { FormTextarea } from '@/components/form/FormTextarea';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { useUploadFile } from '@/api/hooks/system/system';
import {
  promotionalMaterialQueryKeys,
  useAddPromotionalMaterial,
  useEditPromotionalMaterial,
} from '@/api/hooks/setting/promotionalMaterial';
import type {
  MaterialImageFormRow,
  MaterialImageItem,
  MaterialImgType,
  MaterialItem,
  MaterialSaveParams,
} from '@/api/hooks/setting/promotionalMaterial';
import {
  getPresetSize,
  materialItemToImageRows,
  normalizeMaterialDimensionInput,
  normalizeMaterialSortInput,
  resolveImageRowSize,
  toMaterialImageItem,
} from '../materialUtils';

type MaterialFormValues = {
  name: string;
  englishName: string;
  sort: string;
  category: string;
  status: string;
  describe: string;
  tag: string;
};

const EMPTY_FORM_VALUES: MaterialFormValues = {
  name: '',
  englishName: '',
  sort: '',
  category: '',
  status: '',
  describe: '',
  tag: '',
};

let imageRowSeed = 0;
function createEmptyImageRow(): MaterialImageFormRow {
  imageRowSeed += 1;
  return {
    key: `row-${imageRowSeed}`,
    type: 1,
    width: '1080',
    height: '1080',
    imgUrl: '',
    fileName: '',
  };
}

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png'];
const IMAGE_MAX_SIZE = 10 * 1024 * 1024;

/** 旧页 add.html 的 5 个尺寸类型选项 */
const SIZE_TYPE_OPTIONS: Array<{ value: string; labelKey: string }> = [
  { value: '1', labelKey: 'size1' },
  { value: '2', labelKey: 'size2' },
  { value: '3', labelKey: 'size3' },
  { value: '4', labelKey: 'size4' },
  { value: '5', labelKey: 'size5' },
];

export const MaterialDialog = ({
  open: openProp,
  setOpen: onOpenChange,
  mode,
  item,
  trigger,
}: {
  open?: boolean;
  setOpen?: (open: boolean) => void;
  mode: 'add' | 'edit';
  item?: MaterialItem;
  trigger?: boolean;
}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [openLocal, setOpenLocal] = useState(false);
  const open = openProp ?? openLocal;
  const setOpen = onOpenChange ?? setOpenLocal;

  const { mutateAsync: addMaterial, isPending: isAddPending } = useAddPromotionalMaterial();
  const { mutateAsync: editMaterial, isPending: isEditPending } = useEditPromotionalMaterial();
  const { mutateAsync: uploadFile, isPending: isUploadPending } = useUploadFile();
  const isPending = isAddPending || isEditPending || isUploadPending;

  const [images, setImages] = useState<MaterialImageFormRow[]>([]);
  const [imageError, setImageError] = useState('');
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const schema = useMemo(
    () =>
      z.object({
        name: z
          .string()
          .trim()
          .min(1, t('rules.required', { field: t('promotionalMaterialPage.name') }))
          .max(64, t('promotionalMaterialPage.nameMax')),
        englishName: z.string().trim().max(128, t('promotionalMaterialPage.englishNameMax')),
        sort: z
          .string()
          .trim()
          .min(1, t('promotionalMaterialPage.sortRequired'))
          .refine(value => /^\d+$/.test(value), {
            message: t('promotionalMaterialPage.sortInteger'),
          })
          .refine(value => Number(value) >= 0 && Number(value) <= 9999, {
            message: t('promotionalMaterialPage.sortRange'),
          }),
        category: z.string(),
        status: z.string(),
        describe: z.string().trim().max(100, t('promotionalMaterialPage.describeMax')),
        tag: z.string().trim().max(200, t('promotionalMaterialPage.tagMax')),
      }),
    [t],
  );

  const form = useForm<MaterialFormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_FORM_VALUES,
  });

  const revokePreview = useCallback((row: MaterialImageFormRow) => {
    if (row.previewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(row.previewUrl);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setImageError('');
    if (mode === 'edit' && item) {
      form.reset({
        name: item.name ?? '',
        englishName: item.englishName ?? '',
        sort: item.sort == null ? '' : String(item.sort),
        category: item.category == null ? '' : String(item.category),
        status: item.status == null ? '' : String(item.status),
        describe: item.describe ?? '',
        tag: item.tag ?? '',
      });
      const rows = materialItemToImageRows(item);
      setImages(rows.length > 0 ? rows : [createEmptyImageRow()]);
    } else {
      form.reset(EMPTY_FORM_VALUES);
      setImages([createEmptyImageRow()]);
    }
  }, [open, mode, item, form]);

  const onClose = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      form.reset(EMPTY_FORM_VALUES);
      setImages(prev => {
        prev.forEach(revokePreview);
        return [];
      });
      setImageError('');
    }
  };

  const updateRow = useCallback((key: string, patch: Partial<MaterialImageFormRow>) => {
    setImages(prev => prev.map(row => (row.key === key ? { ...row, ...patch } : row)));
  }, []);

  const onTypeChange = useCallback((key: string, value: string) => {
    const type = Number(value) as MaterialImgType;
    const preset = getPresetSize(type);
    setImages(prev =>
      prev.map(row => {
        if (row.key !== key) return row;
        if (preset) {
          return { ...row, type, width: String(preset.width), height: String(preset.height) };
        }
        return { ...row, type };
      }),
    );
  }, []);

  const onFileChange = useCallback(
    (key: string, file: File | undefined) => {
      if (!file) return;
      const lastDot = file.name.lastIndexOf('.');
      const ext = lastDot >= 0 ? file.name.slice(lastDot + 1).toLowerCase() : '';
      if (!IMAGE_EXTENSIONS.includes(ext)) {
        toast.error(t('promotionalMaterialPage.imageTypeLimit'));
        return;
      }
      if (file.size > IMAGE_MAX_SIZE) {
        toast.error(t('promotionalMaterialPage.imageSizeLimit'));
        return;
      }
      setImages(prev =>
        prev.map(row => {
          if (row.key !== key) return row;
          if (row.previewUrl?.startsWith('blob:')) {
            URL.revokeObjectURL(row.previewUrl);
          }
          return {
            ...row,
            file,
            fileName: file.name,
            previewUrl: URL.createObjectURL(file),
          };
        }),
      );
    },
    [t],
  );

  const removeSelectedFile = useCallback((key: string) => {
    setImages(prev =>
      prev.map(row => {
        if (row.key !== key) return row;
        if (row.previewUrl?.startsWith('blob:')) {
          URL.revokeObjectURL(row.previewUrl);
        }
        return {
          ...row,
          file: undefined,
          imgUrl: '',
          fileName: '',
          previewUrl: undefined,
        };
      }),
    );
  }, []);

  const removeRow = useCallback(
    (key: string) => {
      setImages(prev => {
        const target = prev.find(row => row.key === key);
        if (target) revokePreview(target);
        return prev.filter(row => row.key !== key);
      });
    },
    [revokePreview],
  );

  const addRow = useCallback(() => {
    setImages(prev => [...prev, createEmptyImageRow()]);
  }, []);

  const onSubmit = async (data: MaterialFormValues) => {
    setImageError('');
    if (images.length === 0) {
      setImageError(t('promotionalMaterialPage.imgListRequired'));
      toast.error(t('promotionalMaterialPage.imgListRequired'));
      return;
    }

    // 校验图片行：宽高、图片、重复尺寸（对齐旧页 submitHandler）
    const seenSizes = new Set<string>();
    for (const row of images) {
      const { width, height } = resolveImageRowSize(row);
      if (row.type === 5) {
        if (!width || !height || width < 1 || height < 1 || width > 10000 || height > 10000) {
          setImageError(t('promotionalMaterialPage.imgSizeRequired'));
          toast.error(t('promotionalMaterialPage.imgSizeRequired'));
          return;
        }
      } else if (!width || !height) {
        setImageError(t('promotionalMaterialPage.imgSizeRequired'));
        toast.error(t('promotionalMaterialPage.imgSizeRequired'));
        return;
      }
      if (!row.file && !row.imgUrl) {
        setImageError(t('promotionalMaterialPage.uploadImageRequired'));
        toast.error(t('promotionalMaterialPage.uploadImageRequired'));
        return;
      }
      const sizeKey = `${width}x${height}`;
      if (seenSizes.has(sizeKey)) {
        const message = t('promotionalMaterialPage.imgSizeDuplicate', { size: sizeKey });
        setImageError(message);
        toast.error(message);
        return;
      }
      seenSizes.add(sizeKey);
    }

    try {
      const imgList: MaterialImageItem[] = [];
      for (const row of images) {
        let imgUrl = row.imgUrl;
        if (row.file) {
          const uploadRes = await uploadFile(row.file);
          if (uploadRes.code !== 0 || !uploadRes.url) {
            toast.error(t('promotionalMaterialPage.imageUploadFail'));
            return;
          }
          imgUrl = uploadRes.url;
        }
        imgList.push(toMaterialImageItem(row, imgUrl));
      }

      const params: MaterialSaveParams = {
        ...(mode === 'edit' && item ? { id: item.id } : {}),
        name: data.name.trim(),
        englishName: data.englishName.trim(),
        sort: Number(data.sort),
        category: data.category ? Number(data.category) : undefined,
        status: data.status ? Number(data.status) : undefined,
        describe: data.describe.trim(),
        tag: data.tag.trim(),
        imgList,
      };

      const res = mode === 'add' ? await addMaterial(params) : await editMaterial(params);
      if (res.code === 0) {
        toast.success(t('common.success'));
        await queryClient.invalidateQueries({ queryKey: promotionalMaterialQueryKeys.all });
        onClose(false);
      } else {
        toast.error(res.msg || t('common.AnErrorOccurred'));
      }
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  const categoryOptions = useMemo(
    () => [
      { value: '1', label: t('promotionalMaterialPage.category1') },
      { value: '2', label: t('promotionalMaterialPage.category2') },
      { value: '3', label: t('promotionalMaterialPage.category3') },
      { value: '4', label: t('promotionalMaterialPage.category4') },
      { value: '5', label: t('promotionalMaterialPage.category5') },
    ],
    [t],
  );

  const statusOptions = useMemo(
    () => [
      { value: '1', label: t('promotionalMaterialPage.status1') },
      { value: '2', label: t('promotionalMaterialPage.status2') },
      { value: '3', label: t('promotionalMaterialPage.status3') },
    ],
    [t],
  );

  const sizeTypeOptions = useMemo(
    () =>
      SIZE_TYPE_OPTIONS.map(option => ({
        value: option.value,
        label: t(`promotionalMaterialPage.${option.labelKey}`),
      })),
    [t],
  );

  return (
    <RrhDialog
      title={
        mode === 'add'
          ? t('promotionalMaterialPage.addTitle')
          : t('promotionalMaterialPage.editTitle')
      }
      trigger={
        mode === 'add' && trigger ? (
          <RrhButton type="button" Icon={<Plus className="size-3.5" />}>
            {t('promotionalMaterialPage.upload')}
          </RrhButton>
        ) : null
      }
      open={open}
      onOpenChange={onClose}
      onCancel={() => onClose(false)}
      onConfirm={form.handleSubmit(onSubmit)}
      confirmText={t('promotionalMaterialPage.save')}
      variant="large"
      type="submit"
      formLoading={isPending}
      isConfirmDisabled={isPending}
    >
      <div data-testid="promotional-material-dialog" className="flex flex-col gap-4">
        <p className="text-muted-foreground text-sm">{t('promotionalMaterialPage.subtitle')}</p>
        <RrhForm form={form} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FormInput
            name="name"
            label={t('promotionalMaterialPage.name')}
            placeholder={t('promotionalMaterialPage.namePlaceholder')}
            maxLength={64}
            data-testid="promotional-material-name-field"
          />
          <FormInput
            name="englishName"
            label={t('promotionalMaterialPage.englishName')}
            placeholder={t('promotionalMaterialPage.englishNamePlaceholder')}
            maxLength={128}
          />
          <FormInput
            name="sort"
            label={t('promotionalMaterialPage.sort')}
            placeholder={t('promotionalMaterialPage.sortPlaceholder')}
            maxLength={4}
            inputMode="numeric"
            data-testid="promotional-material-sort-field"
            onInput={event => {
              const input = event.currentTarget;
              const next = normalizeMaterialSortInput(input.value);
              if (next !== input.value) {
                input.value = next;
                form.setValue('sort', next, { shouldValidate: true, shouldDirty: true });
              }
            }}
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormSelect
              name="category"
              label={t('promotionalMaterialPage.category')}
              options={categoryOptions}
              placeholder={t('common.pleaseSelect')}
              showRowValue={false}
            />
            <FormSelect
              name="status"
              label={t('promotionalMaterialPage.status')}
              options={statusOptions}
              placeholder={t('common.pleaseSelect')}
              showRowValue={false}
            />
          </div>
          <FormTextarea
            name="describe"
            label={t('promotionalMaterialPage.describe')}
            placeholder={t('promotionalMaterialPage.describePlaceholder')}
            maxLength={100}
          />
          <FormInput
            name="tag"
            label={t('promotionalMaterialPage.tag')}
            placeholder={t('promotionalMaterialPage.tagPlaceholder')}
            maxLength={200}
          />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">
                {t('promotionalMaterialPage.sizeVersion')}
              </span>
              <RrhButton
                type="button"
                variant="outline"
                size="sm"
                data-testid="promotional-material-add-size-button"
                onClick={addRow}
                Icon={<Plus className="size-3.5" />}
              >
                {t('promotionalMaterialPage.addSize')}
              </RrhButton>
            </div>

            {images.map((row, index) => {
              const isCustom = row.type === 5;
              const preview = row.previewUrl || row.imgUrl;
              return (
                <div
                  key={row.key}
                  data-testid={`promotional-material-size-row-${index}`}
                  className="flex flex-wrap items-center gap-3 rounded-md border p-3"
                >
                  <RrhSelect
                    options={sizeTypeOptions}
                    value={String(row.type)}
                    onValueChange={value => onTypeChange(row.key, value)}
                    showRowValue={false}
                    className="w-56"
                    aria-label={t('promotionalMaterialPage.sizeType')}
                  />
                  {isCustom && (
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground text-sm">
                        {t('promotionalMaterialPage.width')}
                      </span>
                      <Input
                        className="w-20"
                        value={row.width}
                        aria-label={t('promotionalMaterialPage.width')}
                        onChange={event =>
                          updateRow(row.key, {
                            width: normalizeMaterialDimensionInput(event.target.value),
                          })
                        }
                      />
                      <span className="text-muted-foreground text-sm">px ×</span>
                      <span className="text-muted-foreground text-sm">
                        {t('promotionalMaterialPage.height')}
                      </span>
                      <Input
                        className="w-20"
                        value={row.height}
                        aria-label={t('promotionalMaterialPage.height')}
                        onChange={event =>
                          updateRow(row.key, {
                            height: normalizeMaterialDimensionInput(event.target.value),
                          })
                        }
                      />
                      <span className="text-muted-foreground text-sm">px</span>
                    </div>
                  )}

                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <input
                      ref={el => {
                        fileInputRefs.current[row.key] = el;
                      }}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      data-testid={`promotional-material-image-input-${index}`}
                      onChange={event => {
                        const file = event.target.files?.[0];
                        onFileChange(row.key, file);
                        event.target.value = '';
                      }}
                    />
                    {preview ? (
                      <div className="group relative size-14 shrink-0">
                        <img
                          src={preview}
                          alt={row.fileName || t('promotionalMaterialPage.imagePreview')}
                          className="size-14 rounded-md border object-cover"
                        />
                        <div className="absolute inset-0 flex items-center justify-center gap-1 rounded-md bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
                          <button
                            type="button"
                            aria-label={t('promotionalMaterialPage.removeImage')}
                            className="flex size-5 items-center justify-center rounded-sm bg-white/20 text-white hover:bg-white/30"
                            onClick={() => removeSelectedFile(row.key)}
                          >
                            <Trash2 className="size-3" />
                          </button>
                          <Dialog>
                            <DialogTrigger asChild>
                              <button
                                type="button"
                                aria-label={t('promotionalMaterialPage.imagePreview')}
                                className="flex size-5 items-center justify-center rounded-sm bg-white/20 text-white hover:bg-white/30"
                              >
                                <ZoomIn className="size-3" />
                              </button>
                            </DialogTrigger>
                            <DialogContent className="border-0 bg-transparent p-0 shadow-none sm:max-w-[90vw]">
                              <div className="flex max-h-[90vh] items-center justify-center">
                                <img
                                  src={preview}
                                  alt={t('promotionalMaterialPage.imagePreview')}
                                  className="max-h-[90vh] max-w-[90vw] object-contain"
                                />
                              </div>
                            </DialogContent>
                          </Dialog>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="bg-muted hover:bg-muted/80 flex size-14 shrink-0 cursor-pointer items-center justify-center rounded-md border border-dashed"
                        aria-label={t('promotionalMaterialPage.uploadImage')}
                        onClick={() => fileInputRefs.current[row.key]?.click()}
                      >
                        <ImageUp className="size-4" />
                      </button>
                    )}
                    <span className="text-muted-foreground truncate text-xs">
                      {row.fileName || t('promotionalMaterialPage.fileNotSelected')}
                    </span>
                  </div>

                  <RrhButton
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-destructive border-destructive hover:text-destructive"
                    onClick={() => removeRow(row.key)}
                  >
                    {t('promotionalMaterialPage.delete')}
                  </RrhButton>
                </div>
              );
            })}
            {imageError && (
              <p
                className="text-destructive text-sm"
                data-testid="promotional-material-image-error"
              >
                {imageError}
              </p>
            )}
          </div>
        </RrhForm>
      </div>
    </RrhDialog>
  );
};
