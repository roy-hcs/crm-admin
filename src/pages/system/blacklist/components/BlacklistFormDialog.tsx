import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import { RrhDialog } from '@/components/common/RrhDialog';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhForm } from '@/components/form/RrhForm';
import { FormInput } from '@/components/form/FormInput';
import { FormTextarea } from '@/components/form/FormTextarea';
import { FormSelect } from '@/components/form/FormSelect';
import { FormSearchMultiSelect } from '@/components/form/FormSearchMultiSelect';
import { FormCountrySelect } from '@/components/form/FormCountrySelect';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCountryList, useDictType } from '@/api/hooks/system/system';
import {
  useAddBlacklist,
  useCurrencyNetworks,
  useEditBlacklist,
} from '@/api/hooks/system/blacklist';
import type { BlacklistItem } from '@/api/hooks/system/blacklist';
import {
  BLACKLIST_ALL_NETWORKS,
  BLACKLIST_TYPE_CODES,
  BLACKLIST_TYPE_METHODS,
  getInvalidPhones,
  getInvalidWalletAddresses,
  getPhoneFormatError,
  isWalletAddressValid,
  splitBlacklistContent,
  standardizeBlacklistValue,
} from '../blacklistUtils';

type FormValues = {
  btype: string;
  matchMethod: string;
  currency: string;
  network: string;
  content: string;
  countryIds: string[];
  bvalue: string;
  standardValue: string;
  reason: string;
};

const createEmptyForm = (): FormValues => ({
  btype: '',
  matchMethod: '',
  currency: 'all',
  network: '',
  content: '',
  countryIds: [],
  bvalue: '',
  standardValue: '',
  reason: '',
});

/**
 * 新增 / 编辑黑名单弹窗。
 * - 新增：内置「手动添加 / Excel 批量导入」两个页签；手动添加支持多值批量录入。
 * - 编辑：复用列表行回显（后端无 JSON 详情接口），标准化值实时预览、以后端为准。
 * - 名单类型限制可选匹配方式；钱包地址需选择网络并按网络校验地址格式；手机号按匹配方式校验格式。
 */
export function BlacklistFormDialog({
  open,
  onOpenChange,
  mode,
  item,
  onSuccess,
  onOpenImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'add' | 'edit';
  item?: BlacklistItem;
  onSuccess?: () => void;
  onOpenImport?: () => void;
}) {
  const { t } = useTranslation();
  const { mutateAsync: addBlacklist, isPending: isAddPending } = useAddBlacklist();
  const { mutateAsync: editBlacklist, isPending: isEditPending } = useEditBlacklist();
  const { mutateAsync: getCountryList } = useCountryList();
  const [countryNames, setCountryNames] = useState<Record<string, string>>({});
  const isPending = isAddPending || isEditPending;

  const schema = useMemo(
    () =>
      z
        .object({
          btype: z.string().min(1, t('rules.required', { field: t('blacklistPage.form.btype') })),
          matchMethod: z
            .string()
            .min(1, t('rules.required', { field: t('blacklistPage.form.matchMethod') })),
          currency: z.string(),
          network: z.string(),
          content: z.string(),
          countryIds: z.array(z.string()),
          bvalue: z.string(),
          standardValue: z.string(),
          reason: z
            .string()
            .trim()
            .max(512, t('rules.limitLength', { field: 512 })),
        })
        .superRefine((data, ctx) => {
          const btype = Number(data.btype);
          const matchMethod = Number(data.matchMethod);
          if (btype === 8 && !data.network) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['network'],
              message: t('blacklistPage.form.err.walletNeedNetwork'),
            });
          }
          if (mode === 'add') {
            if (btype === 2) {
              if (!data.countryIds.length) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: ['countryIds'],
                  message: t('blacklistPage.form.err.emptyContent'),
                });
              }
              return;
            }
            const values = splitBlacklistContent(data.content);
            if (!values.length) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['content'],
                message: t('blacklistPage.form.err.emptyContent'),
              });
              return;
            }
            if (btype === 8 && data.network) {
              if (getInvalidWalletAddresses(data.network, values).length) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: ['content'],
                  message: t('blacklistPage.form.err.walletBadSubmit'),
                });
              }
            }
            if (btype === 3) {
              const badPhones = getInvalidPhones(matchMethod, values);
              if (badPhones.length) {
                const firstError = getPhoneFormatError(matchMethod, badPhones[0]);
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: ['content'],
                  message: firstError
                    ? t(`blacklistPage.form.err.${firstError}`)
                    : t('blacklistPage.form.err.phoneBadSubmit'),
                });
              }
            }
            return;
          }
          const value = data.bvalue.trim();
          if (!value) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['bvalue'],
              message: t('blacklistPage.valuePlaceholder'),
            });
            return;
          }
          if (btype === 8 && data.network && !isWalletAddressValid(data.network, value)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['bvalue'],
              message: t('blacklistPage.form.err.walletBadSubmitEdit'),
            });
          }
          if (btype === 3) {
            const phoneError = getPhoneFormatError(matchMethod, value);
            if (phoneError) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['bvalue'],
                message: t(`blacklistPage.form.err.${phoneError}`),
              });
            }
          }
        }),
    [mode, t],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: createEmptyForm(),
  });

  const btype = form.watch('btype');
  const matchMethod = form.watch('matchMethod');
  const currency = form.watch('currency');
  const network = form.watch('network');
  const content = form.watch('content');
  const bvalue = form.watch('bvalue');
  const countryIds = form.watch('countryIds');

  // 打开弹窗时回显 / 重置
  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && item) {
      form.reset({
        btype: String(item.btype),
        matchMethod: String(item.matchMethod),
        currency: item.currency || 'all',
        network: item.network || '',
        content: '',
        countryIds: [],
        bvalue: item.bvalue || '',
        standardValue: item.standardValue || standardizeBlacklistValue(item.btype, item.bvalue),
        reason: item.reason || '',
      });
    } else {
      form.reset(createEmptyForm());
    }
  }, [open, mode, item, form]);

  // 名单类型变化时，匹配方式收敛为该类型允许项（默认首项）
  // 新增态对齐旧页 onTypeChange：切到国家/地区清空文本内容，切走清空已选国家
  useEffect(() => {
    if (!open) return;
    const methods = BLACKLIST_TYPE_METHODS[Number(btype)] ?? [];
    const current = Number(form.getValues('matchMethod'));
    if (!methods.includes(current)) {
      form.setValue('matchMethod', methods[0] ? String(methods[0]) : '');
    }
    if (mode === 'add') {
      if (btype === '2') {
        form.setValue('content', '');
      } else {
        form.setValue('countryIds', []);
      }
    }
  }, [btype, open, mode, form]);

  const isWallet = btype === '8';
  const { data: currencyDict, isPending: currencyDictLoading } = useDictType(
    'sys_crypto_currency',
    { enabled: open && isWallet },
  );
  const networksCurrency = open && isWallet && currency && currency !== 'all' ? currency : '';
  const { data: networksRes } = useCurrencyNetworks(networksCurrency);

  // 币种 / 网络联动后，已选网络不在候选内时清空
  useEffect(() => {
    if (!open || !isWallet) return;
    const current = form.getValues('network');
    if (!current) return;
    if (!currency || currency === 'all') {
      if (!BLACKLIST_ALL_NETWORKS.includes(current)) {
        form.setValue('network', '');
      }
      return;
    }
    if (networksRes) {
      const list = networksRes.data ?? [];
      if (!list.includes(current)) {
        form.setValue('network', '');
      }
    }
  }, [open, isWallet, currency, networksRes, form]);

  // 编辑国家/地区类型：加载国家名称映射，供标准化值预览展示国家名称
  useEffect(() => {
    if (!open || mode !== 'edit' || btype !== '2') return;
    let cancelled = false;
    getCountryList({ pageNum: 1, pageSize: 1000 })
      .then(res => {
        if (cancelled) return;
        const map: Record<string, string> = {};
        (res.rows || []).forEach(country => {
          map[String(country.id)] = country.countryName;
        });
        setCountryNames(map);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, mode, btype, getCountryList]);

  // 编辑时标准化值实时预览（后端为准）；国家/地区类型展示国家名称（提交值仍按后端规则）
  useEffect(() => {
    if (!open || mode !== 'edit') return;
    if (btype === '2') {
      const id = String(bvalue || '').trim();
      const name =
        id && id === item?.bvalue && item?.bvalueName
          ? item.bvalueName
          : id
            ? countryNames[id]
            : '';
      form.setValue('standardValue', name || (id ? id.toUpperCase() : ''));
      return;
    }
    form.setValue('standardValue', standardizeBlacklistValue(btype, bvalue || ''));
  }, [open, mode, btype, bvalue, item, countryNames, form]);

  const typeOptions = useMemo(
    () =>
      BLACKLIST_TYPE_CODES.map(code => ({
        value: String(code),
        label: t(`blacklistPage.type.${code}`),
      })),
    [t],
  );

  const matchOptions = useMemo(() => {
    const methods = BLACKLIST_TYPE_METHODS[Number(btype)] ?? [];
    return methods.map(code => ({
      value: String(code),
      label: t(`blacklistPage.match.${code}`),
    }));
  }, [btype, t]);

  const currencyOptions = useMemo(
    () => [
      { value: 'all', label: t('blacklistPage.currencyAll') },
      ...(currencyDict ?? []).map(dict => ({
        value: String(dict.dictValue),
        label: dict.dictLabel,
      })),
    ],
    [currencyDict, t],
  );

  const networkOptions = useMemo(() => {
    const list =
      !currency || currency === 'all' ? BLACKLIST_ALL_NETWORKS : (networksRes?.data ?? []);
    return list.map(name => ({ value: name, label: name }));
  }, [currency, networksRes]);

  const countryInitialOptions = useMemo(() => {
    if (mode === 'edit' && item && item.btype === 2 && item.bvalue) {
      return [{ value: item.bvalue, label: item.bvalueName || item.bvalue }];
    }
    return [];
  }, [mode, item]);

  const fetchCountryOptions = useCallback(
    async ({
      pageNum,
      pageSize,
      keyword,
    }: {
      pageNum: number;
      pageSize: number;
      keyword: string;
    }) => {
      const res = await getCountryList({
        countryName: keyword || undefined,
        status: 1,
        pageNum,
        pageSize,
      });
      const rows = res.rows || [];
      const total = Number(res.total || 0);
      return {
        list: rows.map(country => ({
          value: String(country.id),
          label: country.countryName,
        })),
        total,
        hasMore: pageNum * pageSize < total,
      };
    },
    [getCountryList],
  );

  const parsedContent = useMemo(() => splitBlacklistContent(content), [content]);
  const walletBad =
    btype === '8' && network ? getInvalidWalletAddresses(network, parsedContent) : [];
  const phoneBad = btype === '3' ? getInvalidPhones(matchMethod, parsedContent) : [];
  const recognizedCount = btype === '2' ? (countryIds?.length ?? 0) : parsedContent.length;

  const editWalletInvalid =
    mode === 'edit' && btype === '8' && Boolean(network) && Boolean(bvalue)
      ? !isWalletAddressValid(network, bvalue)
      : false;
  const editPhoneError =
    mode === 'edit' && btype === '3' ? getPhoneFormatError(matchMethod, bvalue) : null;

  const methodNames = matchOptions
    .map(option => option.label)
    .join(t('blacklistPage.form.listSeparator'));

  const onSubmit = async (data: FormValues) => {
    try {
      const typeCode = Number(data.btype);
      const methodCode = Number(data.matchMethod);
      const reason = data.reason.trim() || undefined;
      const currencyParam = typeCode === 8 && data.currency !== 'all' ? data.currency : undefined;
      const networkParam = typeCode === 8 ? data.network : undefined;
      if (mode === 'add') {
        const contentValue = typeCode === 2 ? data.countryIds.join(',') : data.content;
        const res = await addBlacklist({
          btype: typeCode,
          matchMethod: methodCode,
          content: contentValue,
          reason,
          currency: currencyParam,
          network: networkParam,
        });
        if (res.code === 0) {
          toast.success(res.msg || t('common.success'));
          onOpenChange(false);
          onSuccess?.();
        } else {
          toast.error(res.msg || t('common.AnErrorOccurred'));
        }
        return;
      }
      if (!item) return;
      const bvalueTrimmed = data.bvalue.trim();
      const res = await editBlacklist({
        id: item.id,
        btype: typeCode,
        matchMethod: methodCode,
        bvalue: bvalueTrimmed,
        standardValue: standardizeBlacklistValue(typeCode, bvalueTrimmed),
        reason,
        currency: currencyParam,
        network: networkParam,
      });
      if (res.code === 0) {
        toast.success(t('common.success'));
        onOpenChange(false);
        onSuccess?.();
      } else {
        toast.error(res.msg || t('common.AnErrorOccurred'));
      }
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  const renderFormBody = () => (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <FormSelect
            name="btype"
            label={t('blacklistPage.form.btype')}
            options={typeOptions}
            placeholder={t('blacklistPage.form.selectBtype')}
            showRowValue={false}
          />
          {btype && (
            <div className="text-muted-foreground mt-1 text-xs">
              {t(`blacklistPage.form.typeTip.${btype}`)}
            </div>
          )}
        </div>
        <div>
          <FormSelect
            name="matchMethod"
            label={t('blacklistPage.form.matchMethod')}
            options={matchOptions}
            placeholder={t('blacklistPage.form.methodDisabled')}
            disabled={!btype}
            showRowValue={false}
          />
          {btype && (
            <div className="text-muted-foreground mt-1 text-xs">
              {t('blacklistPage.form.methodTip', { methods: methodNames })}
            </div>
          )}
        </div>
      </div>

      {isWallet && (
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <FormSelect
              name="currency"
              label={t('blacklistPage.form.currency')}
              options={currencyOptions}
              showRowValue={false}
              loading={currencyDictLoading}
            />
            <div className="text-muted-foreground mt-1 text-xs">
              {t('blacklistPage.form.tipCurrency')}
            </div>
          </div>
          <div>
            <FormSelect
              name="network"
              label={t('blacklistPage.form.network')}
              options={networkOptions}
              placeholder={t('blacklistPage.form.selectNetwork')}
              showRowValue={false}
            />
            <div className="text-muted-foreground mt-1 text-xs">
              {t('blacklistPage.form.tipNetwork')}
            </div>
          </div>
        </div>
      )}

      {mode === 'add' ? (
        btype === '2' ? (
          <div>
            <FormSearchMultiSelect
              name="countryIds"
              label={t('blacklistPage.form.countryContent')}
              placeholder={t('blacklistPage.form.selectCountry')}
              verticalLabel
              showRowValue
              fetchOptions={fetchCountryOptions}
            />
            <div className="text-muted-foreground mt-1 text-xs">
              {t('blacklistPage.form.tipCountry')}
            </div>
          </div>
        ) : (
          <div>
            <FormTextarea
              name="content"
              label={t('blacklistPage.form.content')}
              placeholder={
                btype
                  ? t(`blacklistPage.form.contentPh.${btype}`)
                  : t('blacklistPage.form.contentPlaceholderDefault')
              }
              rows={5}
            />
            <div className="text-muted-foreground mt-1 text-xs">
              {t('blacklistPage.form.tipContent')}
            </div>
            {walletBad.length > 0 && (
              <div className="text-destructive mt-1 text-xs">
                {t('blacklistPage.form.walletBad', { values: walletBad.slice(0, 5).join(', ') })}
                {walletBad.length > 5 &&
                  t('blacklistPage.form.walletBadMore', { count: walletBad.length })}
              </div>
            )}
            {phoneBad.length > 0 && (
              <div className="text-destructive mt-1 text-xs">
                {t('blacklistPage.form.phoneBad', { values: phoneBad.slice(0, 5).join(', ') })}
                {phoneBad.length > 5 &&
                  t('blacklistPage.form.walletBadMore', { count: phoneBad.length })}
              </div>
            )}
          </div>
        )
      ) : (
        <>
          <div>
            {btype === '2' ? (
              <FormCountrySelect
                name="bvalue"
                label={t('blacklistPage.form.value')}
                placeholder={t('blacklistPage.form.selectCountry')}
                verticalLabel
                initialOptions={countryInitialOptions}
              />
            ) : (
              <FormInput
                name="bvalue"
                label={t('blacklistPage.form.value')}
                placeholder={t('blacklistPage.valuePlaceholder')}
                maxLength={512}
              />
            )}
            {editWalletInvalid && (
              <div className="text-destructive mt-1 text-xs">
                {t('blacklistPage.form.walletBadOne')}
              </div>
            )}
            {editPhoneError && (
              <div className="text-destructive mt-1 text-xs">
                {t(`blacklistPage.form.err.${editPhoneError}`)}
              </div>
            )}
          </div>
          <FormInput
            name="standardValue"
            label={t('blacklistPage.form.standard')}
            placeholder={t('blacklistPage.form.standardPlaceholder')}
            readOnly
            inputCls="bg-muted text-muted-foreground"
          />
        </>
      )}

      <FormTextarea
        name="reason"
        label={mode === 'add' ? t('blacklistPage.form.reason') : t('blacklistPage.col.reason')}
        placeholder={t('blacklistPage.form.reasonPlaceholder')}
        maxLength={512}
        rows={3}
      />

      <div className="bg-muted/50 text-muted-foreground rounded-md p-3 text-xs leading-5">
        {mode === 'add' && (
          <div>{t('blacklistPage.form.recognized', { count: recognizedCount })}</div>
        )}
        <div>{t('blacklistPage.form.footerTip')}</div>
      </div>
    </>
  );

  const renderFooter = () => (
    <div className="flex justify-end gap-4 pt-2">
      <RrhButton type="button" variant="outline" onClick={() => onOpenChange(false)}>
        {t('common.Cancel')}
      </RrhButton>
      <RrhButton type="submit" loading={isPending}>
        {t('common.Confirm')}
      </RrhButton>
    </div>
  );

  return (
    <RrhDialog
      title={mode === 'add' ? t('blacklistPage.form.addTitle') : t('blacklistPage.form.editTitle')}
      open={open}
      onOpenChange={onOpenChange}
      footerShow={false}
      variant="large"
      formLoading={isPending}
    >
      <div className="pb-2" data-testid="blacklist-form-dialog">
        {mode === 'add' ? (
          <Tabs defaultValue="manual">
            <TabsList className="dark:bg-accent bg-slate-100">
              <TabsTrigger value="manual">{t('blacklistPage.form.tabManual')}</TabsTrigger>
              <TabsTrigger value="excel">{t('blacklistPage.form.tabExcel')}</TabsTrigger>
            </TabsList>
            <TabsContent value="manual">
              <RrhForm
                form={form}
                onSubmit={form.handleSubmit(onSubmit)}
                className="flex flex-col gap-4 pt-2"
              >
                <div className="text-muted-foreground text-xs">
                  {t('blacklistPage.form.introAdd')}
                </div>
                {renderFormBody()}
                {renderFooter()}
              </RrhForm>
            </TabsContent>
            <TabsContent value="excel">
              <div className="flex flex-col items-center gap-3 py-10 text-center text-sm">
                <FileSpreadsheet className="text-primary size-8" />
                <p>{t('blacklistPage.form.excelTip1')}</p>
                <p className="text-muted-foreground text-xs">{t('blacklistPage.form.excelTip2')}</p>
                <RrhButton type="button" onClick={onOpenImport}>
                  {t('blacklistPage.form.excelImport')}
                </RrhButton>
              </div>
            </TabsContent>
          </Tabs>
        ) : (
          <RrhForm
            form={form}
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4 pt-2"
          >
            <div className="text-muted-foreground text-xs">{t('blacklistPage.form.introEdit')}</div>
            {renderFormBody()}
            {renderFooter()}
          </RrhForm>
        )}
      </div>
    </RrhDialog>
  );
}
