import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ChevronDownIcon } from 'lucide-react';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDialog } from '@/components/common/RrhDialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  useAddSpreadLink,
  useCheckSpreadCodeUnique,
  useEditSpreadLink,
  useOwnerAuthorizedResources,
  useSpreadConfigWebsites,
  useSpreadOwnerSearch,
  useSpreadServerAccountTypes,
  useSpreadServerOptions,
  type SpreadLinkUserOption,
} from '@/api/hooks/setting/spreadLink';
import type { SpreadLinkItem } from '@/api/hooks/setting/spreadLinkTypes';
import type {
  PersonalLinkAddPayload,
  SpreadLinkAccountTypeSelection,
} from '../spreadLinkFormTypes';
import { buildLeverListStr } from '../spreadLinkFormTypes';
import { useRoleList } from '@/api/hooks/system/system';
import { useCrmDealAccountGroupList } from '@/api/hooks/account';
import { useCurrencyList } from '@/api/hooks/setting/payment';

/**
 * 个人链接新增/编辑表单（P3c 批 4a）。
 * 功能语义 1:1 复刻旧 addPersonalLink.html / editPersonalLink.html：
 * - 基础信息：名称(50 字计数)/归属人(代理搜索 2,3,4；编辑态锁定)/域名(REQ-1)/
 *   推广编码(32 位字母数字组合 + remote 查重 + 随机生成；编辑态锁定)/渠道(选填 50)/
 *   链接类型（仅直客开放；编辑态锁定）/链接预览
 * - 开户链接资源：服务器多选 + 每服务器账号类型 + 每账号类型预设杠杆（至少一项）+
 *   全选可用资源；超出归属人授权范围的选择警示提示（不阻止保存，C-M5-01 口径）
 * - 其他权限：账户组(多选 ≤10)/用户角色(单选可清空)/钱包币种(多选 ≤8)，超权警示
 * 提交 = POST /system/spreadLink/{add,edit}（@RequestBody JSON，形状见 spreadLinkFormTypes）。
 * 编辑态在 REQ-3 detail 端点落地前禁用保存（EDIT_RECALL_READY）：回显源缺失时提交会
 * 清空已保存的币种/开户资源，不能冒充可用。
 * 交互用仓内原语（Checkbox/Popover/RadioGroup），不照搬 select2/bootstrap DOM。
 */

const SPREAD_CODE_PATTERN = /^(?![0-9]+$)(?![a-z]+$)(?![A-Z]+$)[0-9a-zA-Z]{1,32}$/;

/**
 * 编辑态回显开关（P3c REQ-3 未落地，对齐 permissions.ts REQ4_READY 模式）。
 * detail 端点落地前置 false：列表行缺 currencyListStr/leverList，编辑态直接提交会以空值
 * 触发后端「先删后不回插」（editSave 无条件删 spread_link_currency；insertSpreaLinkLever
 * 按提交内容重建），币种与开户资源会被清空——旧页靠服务端回显无此问题。
 * REQ-3 落地后置 true，并在下方接线 useSpreadLinkDetail 回显资源区。
 */
const EDIT_RECALL_READY = false;

function serviceTypeName(serviceType: number): string {
  if (serviceType === 1) return 'MT5';
  if (serviceType === 2) return 'MT4';
  if (serviceType === 3) return 'Sirix';
  if (serviceType === 4) return 'XForce';
  if (serviceType === 5) return 'XOH';
  return '';
}

/** 多选字段（Popover + Checkbox，上限 maxCount；超出上限的选项禁选） */
function MultiSelectField({
  label,
  tip,
  maxCount,
  options,
  value,
  onChange,
  unauthorizedValues,
  testId,
  emptyText,
  placeholder,
}: {
  label: string;
  tip?: string;
  maxCount: number;
  options: { id: string; label: string }[];
  value: string[];
  onChange: (next: string[]) => void;
  unauthorizedValues: string[];
  testId: string;
  emptyText: string;
  placeholder?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  // 超权警示文案（C-M5-01 口径）：与主表单同一 key，避免组件内硬编码中文
  const unauthorizedTip = t('spreadLinkPage.personal.unauthorized');
  const filtered = options.filter(
    option => !keyword || option.label.toLowerCase().includes(keyword.toLowerCase()),
  );

  const toggle = (id: string) => {
    if (value.includes(id)) {
      onChange(value.filter(v => v !== id));
    } else if (value.length < maxCount) {
      onChange([...value, id]);
    }
  };

  return (
    <div>
      <Label>
        {label}
        {tip && <span className="text-muted-foreground ml-1 text-xs">{tip}</span>}
      </Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="mt-1 w-full justify-between font-normal"
            data-testid={`${testId}-trigger`}
          >
            <span className="truncate">
              {value.length > 0
                ? `${value.map(id => options.find(option => option.id === id)?.label ?? id).join(', ')} (${value.length}/${maxCount})`
                : (placeholder ?? '')}
            </span>
            <ChevronDownIcon className="size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-2" align="start">
          <Input
            className="mb-2"
            value={keyword}
            onChange={event => setKeyword(event.target.value)}
          />
          <div className="max-h-56 overflow-y-auto">
            {filtered.length === 0 && (
              <div className="text-muted-foreground py-2 text-center text-xs">{emptyText}</div>
            )}
            {filtered.map(option => {
              const checked = value.includes(option.id);
              const disabled = !checked && value.length >= maxCount;
              const unauthorized = unauthorizedValues.includes(option.id);
              return (
                <label
                  key={option.id}
                  className="hover:bg-accent/40 flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm"
                >
                  <Checkbox
                    checked={checked}
                    disabled={disabled}
                    onCheckedChange={() => toggle(option.id)}
                    data-testid={`${testId}-option-${option.id}`}
                  />
                  {option.label}
                  {unauthorized && (
                    <span className="text-xs text-amber-600">{unauthorizedTip}</span>
                  )}
                </label>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function PersonalLinkForm({
  open,
  setOpen,
  mode,
  item,
  onSuccess,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  mode: 'add' | 'edit';
  /** 编辑态主体回显兜底（REQ-3 detail 端点落地前用列表行：accountGroup/defaultRole 可回显；
   *  leverList/币种/ownerText 等 REQ-3 落地前编辑态资源区为空回显，如实可见） */
  item?: SpreadLinkItem;
  onSuccess: () => void;
}) {
  const { t } = useTranslation();
  const isEdit = mode === 'edit';

  const [linkName, setLinkName] = useState('');
  const [spreadCode, setSpreadCode] = useState('');
  const [channel, setChannel] = useState('');
  const [owner, setOwner] = useState<SpreadLinkUserOption | null>(null);
  const [selectedServerIds, setSelectedServerIds] = useState<string[]>([]);
  const [selections, setSelections] = useState<Record<string, SpreadLinkAccountTypeSelection>>({});
  const [accountGroupIds, setAccountGroupIds] = useState<string[]>([]);
  const [defaultRole, setDefaultRole] = useState('');
  const [currencies, setCurrencies] = useState<string[]>([]);
  const [currentPlatformWeb, setCurrentPlatformWeb] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [codeChecked, setCodeChecked] = useState('');
  const [ownerPopoverOpen, setOwnerPopoverOpen] = useState(false);
  const [ownerSearchKeyword, setOwnerSearchKeyword] = useState('');

  const { data: websites } = useSpreadConfigWebsites('1');
  const { data: servers } = useSpreadServerOptions({ enabled: open });
  const { data: serverAccountTypes } = useSpreadServerAccountTypes(selectedServerIds.join(','), {
    enabled: open && selectedServerIds.length > 0,
  });
  const { data: ownerAuthorized } = useOwnerAuthorizedResources(owner?.id ?? '', {
    enabled: open && !!owner?.id,
  });
  const { data: ownerCandidates, isFetching: ownerSearching } =
    useSpreadOwnerSearch(ownerSearchKeyword);
  const { data: roleListRes } = useRoleList({ pageSize: 200 });
  const { data: accountGroupRes } = useCrmDealAccountGroupList({ pageNum: 1, pageSize: 200 });
  const { data: currencyRes } = useCurrencyList({ pageNum: 1, pageSize: 50 });

  const { mutateAsync: addLink, isPending: adding } = useAddSpreadLink();
  const { mutateAsync: editLink, isPending: editing } = useEditSpreadLink();
  const { mutateAsync: checkCodeUnique, isPending: checkingCode } = useCheckSpreadCodeUnique();

  const authorized = useMemo(
    () =>
      ownerAuthorized ?? {
        serverIds: [],
        accountTypeKeys: [],
        lever: [],
        accountGroupIds: [],
        roleIds: [],
        walletCurrencies: [],
      },
    [ownerAuthorized],
  );

  // 编辑态初始化：列表行兜底回显（REQ-3 落地后切换 detail 端点取 leverList/币种/ownerText）
  useEffect(() => {
    if (!open) return;
    setErrors({});
    setCodeChecked('');
    if (isEdit && item) {
      setLinkName(item.linkName ?? '');
      setSpreadCode(item.spreadCode ?? '');
      setChannel(item.channel ?? '');
      setOwner(
        item.userId
          ? { id: item.userId, name: item.userName ?? '', showId: item.showId ?? '' }
          : null,
      );
      setAccountGroupIds((item.accountGroup ?? '').split(',').filter(Boolean));
      setDefaultRole(item.defaultRole != null ? String(item.defaultRole) : '');
      setSelectedServerIds([]);
      setSelections({});
      setCurrencies((item.currencyListStr ? JSON.parse(item.currencyListStr) : []) as string[]);
      setCurrentPlatformWeb(item.platformWeb ?? '');
    } else {
      setLinkName('');
      setSpreadCode('');
      setChannel('');
      setOwner(null);
      setSelectedServerIds([]);
      setSelections({});
      setAccountGroupIds([]);
      setDefaultRole('');
      setCurrencies([]);
      setCurrentPlatformWeb('');
    }
  }, [open, isEdit, item]);

  const generateRandomCode = useCallback(() => {
    let code = '';
    for (let i = 0; i < 5; i++) code += String.fromCharCode(Math.floor(Math.random() * 26) + 65);
    for (let k = 0; k < 5; k++) code += String(Math.floor(Math.random() * 10));
    setSpreadCode(code);
    setCodeChecked('');
  }, []);

  const ownerShowId = owner?.showId ?? '';
  const previewText =
    spreadCode.trim().length > 0
      ? `${websites?.data?.find(site => site.id === currentPlatformWeb)?.linkAddr ?? ''}?invitid=${ownerShowId}-${spreadCode.trim()}`
      : '';

  const toggleServer = useCallback((serverId: string, checked: boolean) => {
    setSelectedServerIds(prev => {
      if (checked) {
        return prev.includes(serverId) ? prev : [...prev, serverId];
      }
      // 同步移除该服务器的账号类型选择（旧页 refreshAccountTypeArea 清理语义）
      const keyPrefix = `${serverId}:`;
      setSelections(prevSel => {
        const next = { ...prevSel };
        Object.keys(next).forEach(key => {
          if (key.startsWith(keyPrefix)) delete next[key];
        });
        return next;
      });
      return prev.filter(id => id !== serverId);
    });
  }, []);

  const selectAllResources = useCallback(() => {
    setSelectedServerIds((servers ?? []).map(server => String(server.id)));
  }, [servers]);

  const toggleAccountType = useCallback(
    (
      serverId: string,
      serverName: string,
      type: { typeId: string; typeName: string; associationId: string; lever: string[] },
      checked: boolean,
    ) => {
      const key = `${serverId}:${type.typeId}`;
      setSelections(prev => {
        const next = { ...prev };
        if (checked) {
          next[key] = {
            serverId,
            serverName,
            typeId: type.typeId,
            typeName: type.typeName,
            associationId: type.associationId,
            levers: type.lever,
            // 新勾选时默认把该类型可选杠杆全部勾上（旧页 :565 全选语义）
            selectedLever: type.lever.slice(),
          };
        } else {
          delete next[key];
        }
        return next;
      });
    },
    [],
  );

  const toggleLever = useCallback((key: string, lever: string, checked: boolean) => {
    setSelections(prev => {
      const current = prev[key];
      if (!current) return prev;
      const selectedLever = checked
        ? current.selectedLever.includes(lever)
          ? current.selectedLever
          : [...current.selectedLever, lever]
        : current.selectedLever.filter(item => item !== lever);
      return { ...prev, [key]: { ...current, selectedLever } };
    });
  }, []);

  const validateForm = useCallback((): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!linkName.trim()) {
      nextErrors.linkName = t('rules.required', { field: t('spreadLinkPage.promoteLink.c') });
    }
    if (!owner?.id) {
      nextErrors.owner = t('rules.required', { field: t('spreadLinkPage.ownership') });
    }
    if (!currentPlatformWeb) {
      nextErrors.platformWeb = t('rules.required', { field: t('spreadLinkPage.promoteLink.t') });
    }
    const code = spreadCode.trim();
    if (!code) {
      nextErrors.spreadCode = t('rules.required', { field: t('spreadLinkPage.promoteLink.d') });
    } else if (!SPREAD_CODE_PATTERN.test(code)) {
      nextErrors.spreadCode = t('spreadLinkPage.other.js.validator.s');
    } else if (codeChecked !== code) {
      // 未经过本轮查重通过（输入后又改过），按已存在处理等待 onConfirm 重新校验
      nextErrors.spreadCode = t('spreadLinkPage.other.common.PROMOTION_CODE_ALREADY_EXISTS');
    }
    if (selectedServerIds.length === 0) {
      nextErrors.servers = t('spreadLinkPage.personal.server.required');
    } else {
      const serverWithoutType = selectedServerIds.find(
        serverId => !Object.keys(selections).some(key => key.startsWith(`${serverId}:`)),
      );
      if (serverWithoutType) {
        const serverName =
          servers?.find(server => String(server.id) === serverWithoutType)?.aliasName ??
          serverWithoutType;
        nextErrors.servers = t('spreadLinkPage.personal.server.accountType.required').replace(
          '{0}',
          serverName,
        );
      } else {
        const emptyLeverKey = Object.keys(selections).find(key => {
          const info = selections[key];
          return info.levers.length > 0 && info.selectedLever.length === 0;
        });
        if (emptyLeverKey) nextErrors.lever = t('spreadLinkPage.personal.type.lever.fallback');
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }, [
    linkName,
    owner,
    currentPlatformWeb,
    spreadCode,
    codeChecked,
    selectedServerIds,
    selections,
    servers,
    t,
  ]);

  const submitPayload = useCallback((): PersonalLinkAddPayload => {
    return {
      linkName: linkName.trim(),
      spreadCode: spreadCode.trim(),
      platformWeb: currentPlatformWeb,
      channel,
      userId: owner?.id ?? '',
      sort: 1,
      belongType: '1',
      linkType: '1',
      visibleRange: 3,
      userIds: owner?.id ?? '',
      useableRange: 1,
      accountGroup: accountGroupIds.join(','),
      defaultRole,
      currencies: currencies.join(','),
      leverListStr: buildLeverListStr(selectedServerIds, selections),
      currencyListStr: JSON.stringify(currencies),
    };
  }, [
    linkName,
    spreadCode,
    currentPlatformWeb,
    channel,
    owner,
    accountGroupIds,
    defaultRole,
    currencies,
    selectedServerIds,
    selections,
  ]);

  const doSubmit = useCallback(async () => {
    if (!validateForm()) return;
    try {
      if (isEdit && item) {
        await editLink({ ...submitPayload(), id: item.id });
      } else {
        await addLink(submitPayload());
      }
      toast.success(t('common.success'));
      setOpen(false);
      onSuccess();
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  }, [validateForm, isEdit, item, editLink, addLink, setOpen, onSuccess, t, submitPayload]);

  const onConfirm = useCallback(async () => {
    const code = spreadCode.trim();
    if (code && codeChecked !== code) {
      try {
        const result = await checkCodeUnique({
          spreadCode: code,
          id: isEdit ? item?.id : undefined,
        });
        // add remote 返回纯文本 "0"=唯一；edit 返回 AjaxResult{codeDuplicate}（旧页两种形态并存）
        const duplicate =
          typeof result === 'object' && result !== null && 'codeDuplicate' in result
            ? String((result as { codeDuplicate: string | number }).codeDuplicate) === '1'
            : String(result) !== '0';
        if (duplicate) {
          setErrors(prev => ({
            ...prev,
            spreadCode: t('spreadLinkPage.other.common.PROMOTION_CODE_ALREADY_EXISTS'),
          }));
          return;
        }
        setCodeChecked(code);
        setErrors(prev => ({ ...prev, spreadCode: '' }));
      } catch {
        setErrors(prev => ({ ...prev, spreadCode: t('common.AnErrorOccurred') }));
        return;
      }
    }
    await doSubmit();
  }, [spreadCode, codeChecked, checkCodeUnique, isEdit, item, doSubmit, t]);

  const pending = adding || editing || checkingCode;
  const serverSelectedCount = selectedServerIds.length;
  const accountTypeSelectedCount = Object.keys(selections).length;
  const unauthorizedTip = t('spreadLinkPage.personal.unauthorized');

  return (
    <RrhDialog
      title={
        isEdit
          ? `${t('spreadLinkPage.other.background.form.modify')} ${t('spreadLinkPage.personal.link')}`
          : `${t('spreadLinkPage.other.background.form.add')} ${t('spreadLinkPage.personal.link')}`
      }
      open={open}
      onOpenChange={setOpen}
      onCancel={() => setOpen(false)}
      onConfirm={() => void onConfirm()}
      isConfirmDisabled={pending || (isEdit && !EDIT_RECALL_READY)}
      variant="adaptive"
      type="submit"
    >
      <div data-testid="spread-link-personal-form" className="grid gap-6 md:grid-cols-2">
        {/* REQ-3 落地前编辑态禁用保存：列表行缺 currencyListStr/leverList，提交会清空
            已保存的币种与开户资源（后端先删后不回插），如实警示而非冒充可用 */}
        {isEdit && !EDIT_RECALL_READY && (
          <p className="rounded-md border border-amber-400 bg-amber-50 p-2 text-xs text-amber-600 md:col-span-2 dark:bg-amber-950/30">
            {t('spreadLinkPage.personal.editSavePending')}
          </p>
        )}
        {/* 基础信息 */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">{t('spreadLinkPage.personal.basic')}</h3>

          <div>
            <Label>
              <span className="text-destructive">*</span> {t('spreadLinkPage.promoteLink.c')} (
              {linkName.length}/50)
            </Label>
            <Input
              className="mt-1"
              maxLength={50}
              value={linkName}
              onChange={event => setLinkName(event.target.value)}
              data-testid="spread-link-personal-name"
            />
            {errors.linkName && <p className="text-destructive text-xs">{errors.linkName}</p>}
          </div>

          <div>
            <Label>
              <span className="text-destructive">*</span> {t('spreadLinkPage.ownership')}
            </Label>
            {isEdit ? (
              <Input
                className="mt-1"
                value={owner ? `${owner.name} (${owner.showId})` : ''}
                disabled
                data-testid="spread-link-personal-owner-locked"
              />
            ) : (
              <Popover open={ownerPopoverOpen} onOpenChange={setOwnerPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-1 w-full justify-between font-normal"
                    data-testid="spread-link-personal-owner-picker"
                  >
                    <span className="truncate">
                      {owner
                        ? `${owner.name} (${owner.showId})`
                        : t('spreadLinkPage.personal.owner.placeholder')}
                    </span>
                    <ChevronDownIcon className="size-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-2" align="start">
                  <Input
                    autoFocus
                    className="mb-2"
                    placeholder={t('spreadLinkPage.personal.owner.placeholder')}
                    value={ownerSearchKeyword}
                    onChange={event => setOwnerSearchKeyword(event.target.value)}
                  />
                  <div className="max-h-56 overflow-y-auto">
                    {ownerSearching && (
                      <div className="text-muted-foreground py-2 text-center text-xs">...</div>
                    )}
                    {!ownerSearching &&
                      (ownerCandidates?.rows ?? []).map(option => (
                        <button
                          key={option.id}
                          type="button"
                          className="hover:bg-accent w-full rounded-sm px-2 py-1.5 text-left text-sm"
                          data-testid={`spread-link-personal-owner-option-${option.id}`}
                          onClick={() => {
                            setOwner(option);
                            setOwnerPopoverOpen(false);
                            setOwnerSearchKeyword('');
                          }}
                        >
                          {option.name} ({option.showId})
                        </button>
                      ))}
                  </div>
                </PopoverContent>
              </Popover>
            )}
            {ownerShowId && (
              <p className="text-muted-foreground mt-1 text-xs">
                {t('spreadLinkPage.personal.owner.tip').replace('{0}', ownerShowId)}
              </p>
            )}
            {errors.owner && <p className="text-destructive text-xs">{errors.owner}</p>}
          </div>

          <div>
            <Label>
              <span className="text-destructive">*</span> {t('spreadLinkPage.promoteLink.t')}
            </Label>
            {/* TODO(P3c-REQ-1)：域名候选端点落地前下拉为空，新增链路如实不可用 */}
            <select
              className="border-input bg-background mt-1 h-9 w-full rounded-md border px-3 text-sm"
              value={currentPlatformWeb}
              onChange={event => setCurrentPlatformWeb(event.target.value)}
              data-testid="spread-link-personal-platform-web"
            >
              <option value="">{t('common.select')}</option>
              {(websites?.data ?? []).map(site => (
                <option key={site.id} value={site.id}>
                  {site.linkAddr}
                </option>
              ))}
            </select>
            {errors.platformWeb && <p className="text-destructive text-xs">{errors.platformWeb}</p>}
          </div>

          <div>
            <Label>
              <span className="text-destructive">*</span> {t('spreadLinkPage.promoteLink.d')}
            </Label>
            <p className="text-muted-foreground mt-1 text-xs">
              {t('spreadLinkPage.personal.code.tip')}
            </p>
            <div className="mt-1 flex gap-2">
              <Input
                maxLength={32}
                value={spreadCode}
                disabled={isEdit}
                onChange={event => {
                  setSpreadCode(event.target.value);
                  setCodeChecked('');
                }}
                data-testid="spread-link-personal-code"
              />
              {!isEdit && (
                <RrhButton
                  type="button"
                  variant="outline"
                  onClick={generateRandomCode}
                  data-testid="spread-link-personal-code-random"
                >
                  {t('spreadLinkPage.personal.code.random')}
                </RrhButton>
              )}
            </div>
            {errors.spreadCode && <p className="text-destructive text-xs">{errors.spreadCode}</p>}
          </div>

          <div>
            <Label>{t('spreadLinkPage.promoteLink.e')}</Label>
            <Input
              className="mt-1"
              maxLength={50}
              value={channel}
              placeholder={t('spreadLinkPage.personal.channel.placeholder')}
              onChange={event => setChannel(event.target.value)}
              data-testid="spread-link-personal-channel"
            />
          </div>

          <div>
            <Label>{t('spreadLinkPage.personal.type.label')}</Label>
            <p className="text-muted-foreground text-xs">
              {t('spreadLinkPage.personal.type.desc')}
            </p>
            <RadioGroup value="1" className="mt-1 flex gap-4">
              <Label className="flex items-center gap-2 text-sm font-normal">
                <RadioGroupItem value="1" disabled data-testid="spread-link-personal-type-direct" />
                {t('spreadLinkPage.personal.type.direct')}
              </Label>
              <Label className="text-muted-foreground flex items-center gap-2 text-sm font-normal">
                <RadioGroupItem value="2" disabled />
                {t('spreadLinkPage.personal.type.agent')}
              </Label>
            </RadioGroup>
          </div>

          <div className="bg-muted rounded-md p-3">
            <p className="text-sm font-semibold">{t('spreadLinkPage.personal.preview.label')}</p>
            <p
              className="text-muted-foreground mt-1 text-xs break-all"
              data-testid="spread-link-personal-preview"
            >
              {previewText || t('spreadLinkPage.personal.preview.empty')}
            </p>
            <p className="text-muted-foreground mt-1 text-xs">
              {t('spreadLinkPage.personal.preview.tip')}
            </p>
          </div>
        </section>

        {/* 开户链接资源 + 其他权限 */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">{t('spreadLinkPage.personal.resources.label')}</h3>
          <p className="text-muted-foreground text-xs">
            {t('spreadLinkPage.personal.resources.tip')}
          </p>
          <div className="flex items-center justify-between">
            <Label>
              <span className="text-destructive">*</span>{' '}
              {t('spreadLinkPage.personal.server.label')}
              <span className="text-muted-foreground ml-1 text-xs">
                (
                {t('spreadLinkPage.personal.selected.count.label').replace(
                  '{0}',
                  String(serverSelectedCount),
                )}
                )
              </span>
            </Label>
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={selectAllResources}
              data-testid="spread-link-personal-select-all"
            >
              {t('spreadLinkPage.personal.resources.selectAll')}
            </Button>
          </div>
          {errors.servers && <p className="text-destructive text-xs">{errors.servers}</p>}
          <div className="grid grid-cols-2 gap-2" data-testid="spread-link-personal-servers">
            {(servers ?? []).map(server => {
              const serverId = String(server.id);
              const checked = selectedServerIds.includes(serverId);
              const unauthorized = checked && !authorized.serverIds.includes(serverId);
              return (
                <label
                  key={serverId}
                  className={
                    unauthorized
                      ? 'flex items-start gap-2 rounded-md border border-amber-400 bg-amber-50 p-2 text-sm dark:bg-amber-950/30'
                      : 'hover:bg-accent/40 flex items-start gap-2 rounded-md border p-2 text-sm'
                  }
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={value => toggleServer(serverId, value === true)}
                    data-testid={`spread-link-personal-server-${serverId}`}
                  />
                  <span>
                    <span className="block font-medium">{server.aliasName}</span>
                    <span className="text-muted-foreground block text-xs">
                      {serviceTypeName(server.serviceType)} ·{' '}
                      {t('spreadLinkPage.other.common.real')}
                    </span>
                    {unauthorized && (
                      <span className="text-xs text-amber-600">{unauthorizedTip}</span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>

          <div>
            <Label>
              <span className="text-destructive">*</span>{' '}
              {t('spreadLinkPage.personal.accountType.label')}
              <span className="text-muted-foreground ml-1 text-xs">
                (
                {t('spreadLinkPage.personal.selected.count.type').replace(
                  '{0}',
                  String(accountTypeSelectedCount),
                )}
                )
              </span>
            </Label>
            <p className="text-muted-foreground text-xs">
              {t('spreadLinkPage.personal.accountType.tip')}
            </p>
            {errors.lever && <p className="text-destructive text-xs">{errors.lever}</p>}
            <div className="mt-2 space-y-3" data-testid="spread-link-personal-account-types">
              {selectedServerIds.map(serverId => {
                const serverInfo = serverAccountTypes?.[serverId];
                if (!serverInfo) return null;
                return (
                  <div key={serverId} className="rounded-md border p-2">
                    <p className="text-sm font-semibold">
                      {serverInfo.serverName}
                      <span className="text-muted-foreground ml-2 text-xs">
                        {serviceTypeName(serverInfo.serviceType)}
                      </span>
                    </p>
                    <div className="mt-2 space-y-2">
                      {(serverInfo.typeList ?? []).map(type => {
                        const key = `${serverId}:${type.typeId}`;
                        const info = selections[key];
                        const checked = !!info;
                        const unauthorized = checked && !authorized.accountTypeKeys.includes(key);
                        return (
                          <div
                            key={key}
                            className="border-t border-dashed pt-2 first:border-t-0 first:pt-0"
                          >
                            <label className="flex items-start gap-2 text-sm">
                              <Checkbox
                                checked={checked}
                                onCheckedChange={value =>
                                  toggleAccountType(
                                    serverId,
                                    serverInfo.serverName,
                                    type,
                                    value === true,
                                  )
                                }
                                data-testid={`spread-link-personal-type-${serverId}-${type.typeId}`}
                              />
                              <span>
                                {type.typeName}
                                {unauthorized && (
                                  <span className="ml-2 text-xs text-amber-600">
                                    {unauthorizedTip}
                                  </span>
                                )}
                              </span>
                            </label>
                            {checked && type.lever.length > 0 && (
                              <div className="mt-1 ml-6">
                                <p className="text-muted-foreground text-xs">
                                  <span className="text-destructive">*</span>{' '}
                                  {t('spreadLinkPage.personal.type.lever.label')}
                                </p>
                                <div className="mt-1 flex flex-wrap gap-2">
                                  {type.lever.map(lever => {
                                    const leverChecked =
                                      info?.selectedLever.includes(lever) ?? false;
                                    return (
                                      <label
                                        key={lever}
                                        className={
                                          leverChecked
                                            ? 'flex items-center gap-1 rounded-md border border-emerald-500 bg-emerald-50 px-2 py-1 text-xs dark:bg-emerald-950/30'
                                            : 'hover:bg-accent/40 flex items-center gap-1 rounded-md border px-2 py-1 text-xs'
                                        }
                                      >
                                        <Checkbox
                                          checked={leverChecked}
                                          onCheckedChange={value =>
                                            toggleLever(key, lever, value === true)
                                          }
                                          data-testid={`spread-link-personal-lever-${serverId}-${type.typeId}-${lever}`}
                                        />
                                        {`1:${lever}`}
                                      </label>
                                    );
                                  })}
                                </div>
                                {info && info.selectedLever.length === 0 && (
                                  <p className="text-destructive mt-1 text-xs">
                                    {t('spreadLinkPage.personal.type.lever.fallback')}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <h3 className="pt-2 text-sm font-semibold">{t('spreadLinkPage.personal.other')}</h3>
          <MultiSelectField
            label={t('spreadLinkPage.personal.accountGroup.label')}
            tip={t('spreadLinkPage.personal.accountGroup.tip')}
            maxCount={10}
            options={(accountGroupRes?.rows ?? []).map(group => ({
              id: String(group.id),
              label: group.name,
            }))}
            value={accountGroupIds}
            onChange={setAccountGroupIds}
            unauthorizedValues={accountGroupIds.filter(
              group => !authorized.accountGroupIds.includes(group),
            )}
            testId="spread-link-personal-account-group"
            emptyText={t('common.NoData')}
          />
          <div>
            <Label>{t('spreadLinkPage.personal.role.label')}</Label>
            <p className="text-muted-foreground text-xs">{t('spreadLinkPage.personal.role.tip')}</p>
            <select
              className="border-input bg-background mt-1 h-9 w-full rounded-md border px-3 text-sm"
              value={defaultRole}
              onChange={event => setDefaultRole(event.target.value)}
              data-testid="spread-link-personal-role"
            >
              <option value="">{t('spreadLinkPage.personal.role.placeholder')}</option>
              {(roleListRes?.rows ?? []).map(role => (
                <option key={role.roleId} value={String(role.roleId)}>
                  {role.roleName}
                </option>
              ))}
            </select>
            {defaultRole && !authorized.roleIds.includes(defaultRole) && (
              <p className="text-xs text-amber-600">{unauthorizedTip}</p>
            )}
          </div>
          <MultiSelectField
            label={t('spreadLinkPage.permPackage.wallet.currency.multi')}
            maxCount={8}
            options={(currencyRes?.rows ?? []).map(currency => ({
              id: currency.currencyAbbr,
              label: currency.currencyAbbr,
            }))}
            value={currencies}
            onChange={setCurrencies}
            unauthorizedValues={currencies.filter(
              currency => !authorized.walletCurrencies.includes(currency),
            )}
            testId="spread-link-personal-currencies"
            emptyText={t('common.NoData')}
            placeholder={t('spreadLinkPage.currency.placeholder')}
          />
        </section>
      </div>
    </RrhDialog>
  );
}
