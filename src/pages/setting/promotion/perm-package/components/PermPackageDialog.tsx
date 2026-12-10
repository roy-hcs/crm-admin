import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { RrhDialog } from '@/components/common/RrhDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import {
  useAddPermPackage,
  useCheckCodeUnique,
  useCheckNameUnique,
  useCountApplicableUsers,
  useEditPermPackage,
  useServerAccountTypes,
} from '@/api/hooks/setting/spreadPermPackage';
import {
  EMPTY_PERM_PACKAGE_FORM,
  type ApplicableMode,
  type ApplicableUserSettingsForm,
  type PermPackageDialogMode,
  type PermPackageFormValues,
  type PermPackageItem,
} from '@/api/hooks/setting/permPackageTypes';

/** 旧页 7 个适用类型 checkbox 的 value 与 i18n 键 */
const APPLICABLE_TYPES = [
  { value: '1', label: 'type1' },
  { value: '2', label: 'type2' },
  { value: '3', label: 'type3' },
  { value: '4', label: 'type4' },
  { value: '5', label: 'type5' },
  { value: '6', label: 'type6' },
  { value: '7', label: 'type7' },
] as const;

/**
 * 旧页 `applicableTypeSelectors`：除「不限」外，勾中的类型必须有对应值。
 * 校验顺序与旧页 `edit.html` 的 `each` 一致（只报第一个缺失项）。
 */
const APPLICABLE_VALUE_FIELDS = [
  { type: '2', key: 'roles', label: 'type2' },
  { type: '3', key: 'userIds', label: 'type3' },
  { type: '4', key: 'userSubIds', label: 'type4' },
  { type: '5', key: 'agentSubIds', label: 'type5' },
  { type: '6', key: 'countryId', label: 'type6' },
  { type: '7', key: 'tags', label: 'type7' },
] as const;

const csv = (value?: string): string[] =>
  value
    ? value
        .split(',')
        .map(part => part.trim())
        .filter(Boolean)
    : [];

/**
 * 名单模式归一：只有明确的 2 才是黑名单，其余（undefined/null/历史脏值）按白名单。
 * 与后端口径一致（`applicable_mode` NULL → 白名单；`getOrDefault(id, 1)`）。
 */
const toApplicableMode = (value?: number | string | null): ApplicableMode =>
  String(value) === '2' ? 2 : 1;

/**
 * 列表行 → 表单值。
 *
 * 【口径差异 ③ / docs/testids.md §3.3】旧 RuoYi 编辑页由服务端渲染补出
 * `applicableUserSettings`（适用用户配置），REST `/list` 的行原本只带主表字段。
 * 现在同时兼容后端两种补法，**后端改完前端无需再动**：
 *
 *  ① 行带完整 `applicableUserSettings`（推荐）：整份回填（模式 + 类型 + 角色/标签/
 *     国家/用户/下级），提交即原值，不会清空配置；
 *  ② 行只带 `applicableMode`：仅回填模式，其余保持空 → 保存会覆盖成空，
 *     因此 `needsWipeConfirm` 会拦一次二次确认，并显示黄色护栏提示；
 *  ③ 两者都没有（当前线上状态）：按白名单回填 + 护栏 + 二次确认。
 *
 * 判定「是否已回显」统一用 `hasEchoedSettings`，不要在各处重复写条件。
 * 排查入口：`fromListItem` → `hasEchoedSettings` → `needsWipeConfirm`。
 */
/** 后端返回的 settings 可能是数字数组（`List<Integer>`）或字符串，统一转 string[] */
const toIdList = (value?: Array<string | number> | null): string[] =>
  Array.isArray(value) ? value.map(String) : [];

function fromListItem(item: PermPackageItem): PermPackageFormValues {
  const settings = item.applicableUserSettings;
  return {
    ...EMPTY_PERM_PACKAGE_FORM,
    id: String(item.id ?? ''),
    name: item.name ?? '',
    code: item.code ?? '',
    remark: item.remark ?? '',
    purpose: item.purpose ?? '',
    purposeDisabled: item.purposeDisabled ?? '',
    status: String(item.status ?? '1'),
    serverIds: csv(item.serverIds),
    accountGroupIds: csv(item.accountGroupIds),
    lever: item.lever ?? '',
    defaultRoleIds: csv(item.defaultRoleIds),
    walletCurrency: item.walletCurrency ?? '',
    applicableUserSettings: {
      ...EMPTY_PERM_PACKAGE_FORM.applicableUserSettings,
      applicableMode: toApplicableMode(settings?.applicableMode ?? item.applicableMode),
      applicableTypes: toIdList(settings?.applicableTypes),
      roles: toIdList(settings?.roles),
      tags: toIdList(settings?.tags),
      countryId: settings?.countryId ?? '',
      userIds: toIdList(settings?.userIds),
      userSubIds: toIdList(settings?.userSubIds),
      agentSubIds: toIdList(settings?.agentSubIds),
    },
  };
}

/**
 * 列表行是否带了可用于回填的适用用户配置。
 * - 有 `applicableUserSettings`（哪怕空对象）→ 视为已回显，提交是原值，无需确认；
 * - 只有 `applicableMode` → 只回显了模式，其余字段仍会被覆盖成空，需要确认；
 * - 都没有 → 同上，且模式只能按白名单兜底。
 */
function hasEchoedSettings(item?: PermPackageItem): boolean {
  return !!item && item.applicableUserSettings != null;
}

export const PermPackageDialog = ({
  open,
  setOpen,
  mode,
  item,
  onSuccess,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  mode: PermPackageDialogMode;
  item?: PermPackageItem;
  onSuccess?: () => void;
}) => {
  const { t } = useTranslation();
  const [form, setForm] = useState<PermPackageFormValues>(EMPTY_PERM_PACKAGE_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [nameDuplicated, setNameDuplicated] = useState(false);
  const [codeDuplicated, setCodeDuplicated] = useState(false);
  const [showAccountTypes, setShowAccountTypes] = useState(false);
  const [userCount, setUserCount] = useState<number | null>(null);
  /** 二次确认：编辑态未回显已存配置时，提交会清空整份适用用户设置 */
  const [wipeConfirming, setWipeConfirming] = useState(false);
  const [wipeConfirmed, setWipeConfirmed] = useState(false);

  const { mutateAsync: add } = useAddPermPackage();
  const { mutateAsync: edit } = useEditPermPackage();
  const { mutateAsync: checkName } = useCheckNameUnique();
  const { mutateAsync: checkCode } = useCheckCodeUnique();
  const { mutateAsync: countUsers } = useCountApplicableUsers();
  const serverIdsCsv = form.serverIds.join(',');
  const { data: accountTypesRes } = useServerAccountTypes(serverIdsCsv, {
    enabled: showAccountTypes,
  });

  useEffect(() => {
    if (!open) return;
    setForm(mode === 'edit' && item ? fromListItem(item) : EMPTY_PERM_PACKAGE_FORM);
    setErrors({});
    setNameDuplicated(false);
    setCodeDuplicated(false);
    setShowAccountTypes(false);
    setUserCount(null);
    setWipeConfirming(false);
    setWipeConfirmed(false);
  }, [open, mode, item]);

  const setField = useCallback(
    <K extends keyof PermPackageFormValues>(key: K, value: PermPackageFormValues[K]) => {
      setForm(prev => ({ ...prev, [key]: value }));
    },
    [],
  );

  const setSetting = useCallback(
    <K extends keyof ApplicableUserSettingsForm>(key: K, value: ApplicableUserSettingsForm[K]) => {
      setForm(prev => ({
        ...prev,
        applicableUserSettings: { ...prev.applicableUserSettings, [key]: value },
      }));
    },
    [],
  );

  const accountTypeEntries = useMemo(() => {
    const payload = accountTypesRes?.data;
    if (!payload || typeof payload !== 'object') return [];
    return Object.entries(payload).map(([serverId, value]) => ({
      serverId,
      labels: Array.isArray(value) ? value.map(String) : [String(value)],
    }));
  }, [accountTypesRes]);

  const onNameBlur = useCallback(async () => {
    if (!form.name) return;
    try {
      const result = await checkName({ name: form.name, id: form.id });
      setNameDuplicated(String(result) === '1');
    } catch {
      setNameDuplicated(false);
    }
  }, [checkName, form.name, form.id]);

  const onCodeBlur = useCallback(async () => {
    if (!form.code) return;
    try {
      const result = await checkCode({ code: form.code, id: form.id });
      setCodeDuplicated(String(result) === '1');
    } catch {
      setCodeDuplicated(false);
    }
  }, [checkCode, form.code, form.id]);

  const onCountUsers = useCallback(async () => {
    // 旧页 CAP-31975 口径：未勾选任何适用类型时不发请求、直接显示 0
    // （白名单下命中 0 人；黑名单下没有排除规则、也不会落 applicable_mode=2 的设置行，
    //  反查权限包的 SQL 要求 exists(applicable_mode=2)，因此同样对所有人不适用）
    if (form.applicableUserSettings.applicableTypes.length === 0) {
      setUserCount(0);
      return;
    }
    try {
      const result = await countUsers(form.applicableUserSettings);
      setUserCount(typeof result?.data === 'number' ? result.data : null);
    } catch {
      setUserCount(null);
    }
  }, [countUsers, form.applicableUserSettings]);

  /**
   * 切换名单模式（1-白名单 / 2-黑名单）。
   * 旧页切换后会防抖重算适用人数；本弹窗的统计一直是手动按钮（与角色/标签等字段一致），
   * 因此这里只清空上一次结果，避免把白名单人数当作黑名单人数继续展示。
   */
  const onApplicableModeChange = useCallback(
    (mode: ApplicableMode) => {
      setSetting('applicableMode', mode);
      setUserCount(null);
    },
    [setSetting],
  );

  /**
   * 旧页约束：name 必填/32、code 64、remark 200、lang-name 50、lang-remark 200，
   * 以及两条适用类型必填校验（edit.html:1135-1162）：
   * ① 至少勾一个适用类型；② 勾了非「不限」类型必须填对应值。
   * 缺了这两条会保存出「黑名单 + 空类型」= 对所有人都不适用的包。
   */
  const validate = useCallback((): Record<string, string> => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = t('permPackagePage.nameRequired');
    else if (form.name.length > 32) next.name = t('permPackagePage.nameMax');
    else if (nameDuplicated) next.name = t('permPackagePage.nameDuplicate');
    if (form.code.length > 64) next.code = t('permPackagePage.codeMax');
    else if (codeDuplicated) next.code = t('permPackagePage.codeDuplicate');
    if (form.remark.length > 200) next.remark = t('permPackagePage.remarkMax');
    if (form.nameLanguageList.some(lang => lang.name.length > 50)) {
      next.languages = t('permPackagePage.langNameMax');
    }
    if (form.nameLanguageList.some(lang => lang.remark.length > 200)) {
      next.languages = t('permPackagePage.langRemarkMax');
    }

    const settings = form.applicableUserSettings;
    if (settings.applicableTypes.length === 0) {
      next.applicableTypes = t('permPackagePage.applicableUserRequired');
    } else {
      const missing = APPLICABLE_VALUE_FIELDS.find(
        ({ type, key }) =>
          settings.applicableTypes.includes(type) &&
          (key === 'countryId' ? !settings.countryId.trim() : settings[key].length === 0),
      );
      if (missing) {
        next.applicableTypes = t('permPackagePage.applicableTypeValueRequired', {
          type: t(`permPackagePage.${missing.label}`),
        });
      }
    }
    return next;
  }, [codeDuplicated, form, nameDuplicated, t]);

  /**
   * 编辑态且列表行没带 `applicableMode`（= 后端未回显 `applicableUserSettings`）时，
   * 提交会把整份配置覆盖成空：`saveDetails` 对空集合没有 null 守卫，
   * `deleteByBusinessCodeAndBusinessIdNotIn` 空集合时退化为「删除该业务全部行」，
   * 随后 `countApplicableUsers` 因无设置行返回 0 → 该权限包变成「谁都不适用」。
   * 前端无法根治（不传字段同样被清空），只能拦一次让操作者知情。
   * 后端补 detail 端点 / list 字段后，本条件自动不再成立。
   */
  const needsWipeConfirm = mode === 'edit' && !!item && !hasEchoedSettings(item);

  const submit = useCallback(async () => {
    try {
      if (mode === 'add') await add(form);
      else await edit(form);
      toast.success(t('common.success'));
      setOpen(false);
      onSuccess?.();
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  }, [add, edit, form, mode, onSuccess, setOpen, t]);

  const onConfirm = useCallback(async () => {
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    if (needsWipeConfirm && !wipeConfirmed) {
      setWipeConfirming(true);
      return;
    }
    await submit();
  }, [validate, needsWipeConfirm, wipeConfirmed, submit]);

  const onConfirmWipe = useCallback(async () => {
    setWipeConfirmed(true);
    setWipeConfirming(false);
    await submit();
  }, [submit]);

  const textField = (
    key: 'purpose' | 'purposeDisabled' | 'lever' | 'walletCurrency',
    label: string,
  ) => (
    <label className="flex flex-col gap-1 text-sm" key={key}>
      <span>{label}</span>
      <Input
        id={`perm-${key}`}
        value={form[key]}
        onChange={event => setField(key, event.target.value)}
      />
    </label>
  );

  const csvField = (
    key: 'serverIds' | 'accountGroupIds' | 'defaultRoleIds',
    label: string,
    testId?: string,
  ) => (
    <label className="flex flex-col gap-1 text-sm" key={key}>
      <span>{label}</span>
      <Input
        data-testid={testId}
        value={form[key].join(',')}
        placeholder={t('permPackagePage.csvHint')}
        onChange={event => setField(key, csv(event.target.value))}
      />
    </label>
  );

  const settingsCsvField = (
    key: 'roles' | 'tags' | 'userIds' | 'userSubIds' | 'agentSubIds',
    label: string,
  ) => (
    <label className="flex flex-col gap-1 text-sm" key={key}>
      <span>{label}</span>
      <Input
        value={form.applicableUserSettings[key].join(',')}
        placeholder={t('permPackagePage.csvHint')}
        onChange={event => {
          setSetting(key, csv(event.target.value));
          setUserCount(null);
        }}
      />
    </label>
  );

  return (
    <RrhDialog
      title={
        mode === 'add'
          ? t('common.addField', { field: t('permPackagePage.title') })
          : t('common.modify', { field: t('permPackagePage.title') })
      }
      open={open}
      onOpenChange={setOpen}
      onCancel={() => setOpen(false)}
      variant="large"
      footerShow={false}
      type="submit"
    >
      <div
        data-testid="spread-perm-dialog"
        className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto px-1"
      >
        <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <h3 className="text-sm font-semibold md:col-span-2">{t('permPackagePage.basicInfo')}</h3>
          <label className="flex flex-col gap-1 text-sm">
            <span>{t('permPackagePage.name')} *</span>
            <Input
              data-testid="spread-perm-name-field"
              maxLength={32}
              value={form.name}
              placeholder={t('permPackagePage.namePlaceholder')}
              onChange={event => setField('name', event.target.value)}
              onBlur={() => void onNameBlur()}
            />
            {errors.name && <span className="text-destructive text-xs">{errors.name}</span>}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>{t('permPackagePage.code')}</span>
            <Input
              data-testid="spread-perm-code-field"
              maxLength={64}
              value={form.code}
              placeholder={t('permPackagePage.codePlaceholder')}
              onChange={event => setField('code', event.target.value)}
              onBlur={() => void onCodeBlur()}
            />
            {errors.code && <span className="text-destructive text-xs">{errors.code}</span>}
          </label>
          <label className="flex flex-col gap-1 text-sm md:col-span-2">
            <span>{t('permPackagePage.remark')}</span>
            <Textarea
              data-testid="spread-perm-remark-field"
              maxLength={200}
              value={form.remark}
              placeholder={t('permPackagePage.remarkPlaceholder')}
              onChange={event => setField('remark', event.target.value)}
            />
            <span className="text-muted-foreground text-xs">{form.remark.length}/200</span>
            {errors.remark && <span className="text-destructive text-xs">{errors.remark}</span>}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>{t('permPackagePage.status')}</span>
            <select
              data-testid="spread-perm-status-trigger"
              className="border-input bg-background h-9 rounded-md border px-3 text-sm"
              value={form.status}
              onChange={event => setField('status', event.target.value)}
            >
              <option value="1">{t('permPackagePage.enable')}</option>
              <option value="0">{t('permPackagePage.disable')}</option>
            </select>
          </label>
          {textField('purpose', t('permPackagePage.purpose'))}
          {textField('purposeDisabled', t('permPackagePage.purposeDisabled'))}
        </section>

        <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <h3 className="text-sm font-semibold md:col-span-2">{t('permPackagePage.configInfo')}</h3>
          {csvField('serverIds', t('permPackagePage.serverIds'), 'spread-perm-server-trigger')}
          {csvField('accountGroupIds', t('permPackagePage.accountGroupIds'))}
          {textField('lever', t('permPackagePage.lever'))}
          {csvField('defaultRoleIds', t('permPackagePage.defaultRoleIds'))}
          {textField('walletCurrency', t('permPackagePage.walletCurrency'))}
          <div className="flex flex-wrap items-center gap-2 md:col-span-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="spread-perm-account-type-option"
              onClick={() => setShowAccountTypes(true)}
            >
              {t('permPackagePage.queryAccountTypes')}
            </Button>
            <div className="flex flex-wrap gap-2">
              {accountTypeEntries.length === 0 && (
                <span className="text-muted-foreground text-xs">
                  {t('permPackagePage.accountTypeEmpty')}
                </span>
              )}
              {accountTypeEntries.flatMap(entry =>
                entry.labels.map(label => (
                  <span
                    key={`${entry.serverId}-${label}`}
                    data-testid="spread-perm-account-type-item"
                    className="bg-muted rounded px-2 py-1 text-xs"
                  >
                    {entry.serverId}: {label}
                  </span>
                )),
              )}
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <h3 className="text-sm font-semibold md:col-span-2">{t('permPackagePage.userScope')}</h3>
          {/* 名单模式（CAP-31975）：旧页 `applicableUserSettings.applicableMode` 单选，1-白/2-黑。
              此前为固定 hidden=1，React P3a 用一个数字输入框临时承接；这里换成与旧页一致的单选 +
              模式说明，切换后清空上次统计结果。 */}
          <div className="flex flex-col gap-1 text-sm md:col-span-2">
            <span>{t('permPackagePage.applicableMode')}</span>
            <RadioGroup
              value={String(form.applicableUserSettings.applicableMode)}
              className="flex flex-wrap gap-x-6 gap-y-2"
              onValueChange={next => onApplicableModeChange(toApplicableMode(next))}
            >
              <div className="flex items-center gap-1.5">
                <RadioGroupItem
                  id="perm-package-mode-white"
                  value="1"
                  data-testid="spread-perm-mode-white"
                />
                <label
                  htmlFor="perm-package-mode-white"
                  className="cursor-pointer text-sm select-none"
                >
                  {t('permPackagePage.applicableModeWhite')}
                </label>
              </div>
              <div className="flex items-center gap-1.5">
                <RadioGroupItem
                  id="perm-package-mode-black"
                  value="2"
                  data-testid="spread-perm-mode-black"
                />
                <label
                  htmlFor="perm-package-mode-black"
                  className="cursor-pointer text-sm select-none"
                >
                  {t('permPackagePage.applicableModeBlack')}
                </label>
              </div>
            </RadioGroup>
            <span className="text-muted-foreground text-xs" data-testid="spread-perm-mode-tip">
              {form.applicableUserSettings.applicableMode === 2
                ? t('permPackagePage.applicableModeBlackTip')
                : t('permPackagePage.applicableModeWhiteTip')}
            </span>
            {/* 临时护栏（后端补 list/detail 字段后可删）：编辑态拿不到已保存的名单模式时，
                默认值会让黑名单包看起来是白名单，直接保存会把权限放大。这里显式提示，
                而不是静默按白名单提交。条件成立才渲染，后端补字段后自然消失。 */}
            {mode === 'edit' && item && !hasEchoedSettings(item) && (
              <span className="text-xs text-amber-600" data-testid="spread-perm-mode-unknown-tip">
                {t('permPackagePage.applicableModeUnknownTip')}
              </span>
            )}
          </div>
          <label className="flex flex-col gap-1 text-sm">
            <span>{t('permPackagePage.countryId')}</span>
            <Input
              value={form.applicableUserSettings.countryId}
              onChange={event => {
                setSetting('countryId', event.target.value);
                setUserCount(null);
              }}
            />
          </label>
          <fieldset className="flex flex-wrap gap-3 md:col-span-2">
            <legend className="text-sm">{t('permPackagePage.applicableTypes')}</legend>
            {APPLICABLE_TYPES.map(option => (
              <label key={option.value} className="flex items-center gap-1 text-sm">
                <input
                  type="checkbox"
                  value={option.value}
                  data-testid={`spread-perm-type-${option.value}`}
                  checked={form.applicableUserSettings.applicableTypes.includes(option.value)}
                  onChange={event => {
                    const current = form.applicableUserSettings.applicableTypes;
                    // 旧页 toggleApplicablePanel 的互斥规则：勾「不限」清掉其它类型，
                    // 勾其它类型取消「不限」。缺了这段会让 UI 显示「不限 + 角色」同时勾选，
                    // 而后端 buildTypeToRelateIds 会以「不限」为准丢弃其它类型 ——
                    // 黑名单下「不限」= 排除所有人，UI 与实际生效范围正好相反。
                    const next = !event.target.checked
                      ? current.filter(value => value !== option.value)
                      : option.value === '1'
                        ? ['1']
                        : [...current.filter(value => value !== '1'), option.value];
                    setSetting('applicableTypes', next);
                    setUserCount(null);
                  }}
                />
                {t(`permPackagePage.${option.label}`)}
              </label>
            ))}
          </fieldset>
          {errors.applicableTypes && (
            <span
              data-testid="spread-perm-applicable-types-error"
              className="text-destructive text-xs md:col-span-2"
            >
              {errors.applicableTypes}
            </span>
          )}
          {settingsCsvField('roles', t('permPackagePage.roles'))}
          {settingsCsvField('tags', t('permPackagePage.tags'))}
          {settingsCsvField('userIds', t('permPackagePage.userIds'))}
          {settingsCsvField('userSubIds', t('permPackagePage.userSubIds'))}
          {settingsCsvField('agentSubIds', t('permPackagePage.agentSubIds'))}
          <div className="flex items-center gap-3 md:col-span-2">
            <Button type="button" variant="outline" size="sm" onClick={() => void onCountUsers()}>
              {t('permPackagePage.countUsers')}
            </Button>
            <span data-testid="spread-perm-count-item" className="text-sm">
              {t('permPackagePage.countResult', { value: userCount ?? '-' })}
            </span>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            {/* 【口径差异 ② / docs/testids.md §3.2】旧页语言列表由服务端 sys_language
                字典注入（SpreadPermPackageController#resolveLanguageLabel），React 侧
                暂无对应 REST 端点。这里做成「手动添加条目 + 手填语言代码」，
                **不硬编码猜测任何字典值**，lang-name 50 / lang-remark 200 约束保留。
                待后端给出字典接口后，由人裁定补一个调用点替换本输入框。 */}
            <h3 className="text-sm font-semibold">{t('permPackagePage.languages')}</h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setField('nameLanguageList', [
                  ...form.nameLanguageList,
                  { language: '', name: '', remark: '' },
                ])
              }
            >
              {t('permPackagePage.addLanguage')}
            </Button>
          </div>
          {form.nameLanguageList.map((lang, index) => (
            <div key={index} className="grid grid-cols-1 gap-2 rounded border p-2 md:grid-cols-3">
              <label className="flex flex-col gap-1 text-sm">
                <span>{t('permPackagePage.languageCode')}</span>
                <Input
                  value={lang.language}
                  onChange={event => {
                    const next = [...form.nameLanguageList];
                    next[index] = { ...lang, language: event.target.value };
                    setField('nameLanguageList', next);
                  }}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>{t('permPackagePage.languageName')}</span>
                <Input
                  maxLength={50}
                  value={lang.name}
                  onChange={event => {
                    const next = [...form.nameLanguageList];
                    next[index] = { ...lang, name: event.target.value };
                    setField('nameLanguageList', next);
                  }}
                />
                <span className="text-muted-foreground text-xs">{lang.name.length}/50</span>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>{t('permPackagePage.languageRemark')}</span>
                <Textarea
                  maxLength={200}
                  value={lang.remark}
                  onChange={event => {
                    const next = [...form.nameLanguageList];
                    next[index] = { ...lang, remark: event.target.value };
                    setField('nameLanguageList', next);
                  }}
                />
                <span className="text-muted-foreground text-xs">{lang.remark.length}/200</span>
              </label>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="md:col-span-3"
                onClick={() =>
                  setField(
                    'nameLanguageList',
                    form.nameLanguageList.filter((_, i) => i !== index),
                  )
                }
              >
                {t('permPackagePage.removeLanguage')}
              </Button>
            </div>
          ))}
          {errors.languages && <span className="text-destructive text-xs">{errors.languages}</span>}
        </section>

        {wipeConfirming && (
          <div
            data-testid="spread-perm-wipe-confirm"
            className="rounded-md border border-amber-500 bg-amber-50 p-3 text-sm dark:bg-amber-950/30"
          >
            <p className="mb-2 text-amber-700 dark:text-amber-300">
              {t('permPackagePage.wipeConfirm.message')}
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="spread-perm-wipe-cancel"
                onClick={() => setWipeConfirming(false)}
              >
                {t('common.Cancel')}
              </Button>
              <Button
                type="button"
                size="sm"
                data-testid="spread-perm-wipe-continue"
                onClick={() => void onConfirmWipe()}
              >
                {t('permPackagePage.wipeConfirm.continue')}
              </Button>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t pt-3">
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            {t('common.Cancel')}
          </Button>
          <Button
            type="button"
            data-testid="spread-perm-submit-button"
            onClick={() => void onConfirm()}
          >
            {t('common.Confirm')}
          </Button>
        </div>
      </div>
    </RrhDialog>
  );
};
