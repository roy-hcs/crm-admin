import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import { RrhCard } from '@/components/common/RrhCard';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhAlert } from '@/components/common/RrhAlert';
import { RrhCircleLoading } from '@/components/common/RrhCircleLoading';
import { RrhForm } from '@/components/form/RrhForm';
import { FormInput } from '@/components/form/FormInput';
import { FormSelect } from '@/components/form/FormSelect';
import { FormMultiSelect } from '@/components/form/FormMultiSelect';
import { FormSwitch } from '@/components/form/FormSwitch';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import {
  onboardingFlowQueryKeys,
  useOnboardingCountryOptions,
  useOnboardingFlowDetail,
  useSaveOnboardingFlow,
  useUpdateOnboardingFlow,
} from '@/api/hooks/setting/onboardingFlow/api';
import type {
  AccountConfigServer,
  OnboardingEntryConditions,
  StatementDraft,
  StepColumnSelection,
} from '@/api/hooks/setting/onboardingFlow/types';
import {
  ADMISSION_PATH_KEYS,
  COOLING_PERIOD_UNIT_KEYS,
  CREATE_TIMING_KEYS,
  CUSTOMER_TYPE_KEYS,
  ENTRY_CONDITION_KEYS,
  MODULE_KEYS,
  PRODUCT_TYPE_OPTIONS,
  REAPPLY_STRATEGY_KEYS,
  REJECT_ACTION_KEYS,
} from './constants';
import {
  buildDefaultEntryConditions,
  buildModulesFromSteps,
  buildOnboardingFlowPayload,
  buildStepsFromModules,
  createStatementDraft,
  DEFAULT_FORM_VALUES,
  mapDetailToFormValues,
  parseEntryConditions,
  parseJsonStringArray,
  parseStatementContent,
  rebuildAccountConfigFromRows,
  splitCsv,
  type OnboardingFlowFormValues,
} from './helpers';
import { StepList } from './components/StepList';
import { FieldConfigDialog } from './components/FieldConfigDialog';
import { AccountConfigDialog } from './components/AccountConfigDialog';
import { StatementsEditor } from './components/StatementsEditor';

/**
 * Onboarding 流程配置 新增/编辑页（fe-n-02）。
 * 旧 RuoYi 页 templates/system/crmOnboardingFlow/{add,edit}.html 的 SPA 合并实现：
 * - 第 1 步：地区与客户（左侧常驻）+ 入口条件 / 准入路径与建客策略 / 资料模块；
 * - 第 2 步：客户 Onboarding 路径（步骤排序、字段配置、账户配置）+ 声明配置；
 * - 提交走 POST /system/onboarding/{save,update}，字段随主流程一并保存。
 */
export const OnboardingFlowFormPage = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const detailQuery = useOnboardingFlowDetail(id, { enabled: isEdit });
  const countryQuery = useOnboardingCountryOptions();
  const saveMutation = useSaveOnboardingFlow();
  const updateMutation = useUpdateOnboardingFlow();
  const isSaving = saveMutation.isPending || updateMutation.isPending;

  const [currentStep, setCurrentStep] = useState<1 | 2>(1);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [entryConditions, setEntryConditions] = useState<OnboardingEntryConditions>(
    buildDefaultEntryConditions,
  );
  const [modules, setModules] = useState<string[]>([...MODULE_KEYS]);
  const [steps, setSteps] = useState<string[]>(() => buildStepsFromModules([...MODULE_KEYS]));
  const [stepColumns, setStepColumns] = useState<Record<string, StepColumnSelection[]>>({});
  const [accountConfig, setAccountConfig] = useState<AccountConfigServer[]>([]);
  const [statements, setStatements] = useState<StatementDraft[]>([]);
  const [fieldDialogStep, setFieldDialogStep] = useState<string | null>(null);
  const [accountDialogOpen, setAccountDialogOpen] = useState(false);
  const initializedIdRef = useRef<string | null>(null);

  const schema = useMemo(
    () =>
      z.object({
        flowName: z
          .string()
          .trim()
          .min(1, t('onboardingFlowPage.flowNameRequired'))
          .max(128, t('onboardingFlowPage.flowNameMax')),
        country: z.array(z.string()).min(1, t('onboardingFlowPage.countryRequired')),
        customerType: z.array(z.string()),
        productType: z.array(z.string()),
        priority: z.string(),
        status: z.enum(['0', '1']),
        admissionPath: z.string(),
        customerCreateTiming: z.string(),
        rejectAction: z.string(),
        reapplyStrategy: z.string(),
        coolingPeriod: z.string(),
        coolingPeriodUnit: z.string(),
        statementEnabled: z.enum(['0', '1']),
      }),
    [t],
  );

  const form = useForm<OnboardingFlowFormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_FORM_VALUES,
  });

  /**
   * 路由复用 / 详情首次到达时的状态同步：
   * - 新增态（含从编辑路由切到新增路由）：重置为默认值；
   * - 编辑态：详情首次到达时回填一次，避免后台 refetch 覆盖用户未保存修改。
   */
  useEffect(() => {
    if (!isEdit) {
      if (initializedIdRef.current === '__create__') return;
      initializedIdRef.current = '__create__';
      form.reset(DEFAULT_FORM_VALUES);
      setEntryConditions(buildDefaultEntryConditions());
      setModules([...MODULE_KEYS]);
      setSteps(buildStepsFromModules([...MODULE_KEYS]));
      setStepColumns({});
      setAccountConfig([]);
      setStatements([]);
      setFieldDialogStep(null);
      setAccountDialogOpen(false);
      setLeaveOpen(false);
      setCurrentStep(1);
      return;
    }
    if (!id || !detailQuery.data) return;
    if (initializedIdRef.current === id) return;
    initializedIdRef.current = id;
    const detail = detailQuery.data;
    setFieldDialogStep(null);
    setAccountDialogOpen(false);
    setLeaveOpen(false);
    setCurrentStep(1);
    form.reset(mapDetailToFormValues(detail));
    setEntryConditions(parseEntryConditions(detail.entryConditions));
    const parsedModules = parseJsonStringArray(detail.modules);
    const orderedModules = MODULE_KEYS.filter(moduleKey => parsedModules.includes(moduleKey));
    setModules(orderedModules);
    const sortedSteps = [...(detail.steps ?? [])]
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(step => step.stepType);
    setSteps(sortedSteps.length > 0 ? sortedSteps : buildStepsFromModules(orderedModules));
    const columnsMap: Record<string, StepColumnSelection[]> = {};
    (detail.steps ?? []).forEach(step => {
      if (step.columns && step.columns.length > 0) {
        const selected = step.columns
          .filter(column => column.columnId !== null && column.columnId !== undefined)
          .map(column => ({
            columnId: String(column.columnId),
            columnName: column.columnName ?? undefined,
          }));
        if (selected.length > 0) columnsMap[step.stepType] = selected;
      }
    });
    setStepColumns(columnsMap);
    const accountStep = (detail.steps ?? []).find(step => step.stepType === 'account_config');
    setAccountConfig(rebuildAccountConfigFromRows(accountStep?.accountConfigs ?? []));
    setStatements(
      [...(detail.statements ?? [])]
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map(statement => createStatementDraft(parseStatementContent(statement.contentJson))),
    );
  }, [isEdit, id, detailQuery.data, form]);

  const countryOptions = useMemo(() => {
    const options = (countryQuery.data?.rows ?? []).map(country => ({
      label: country.countryName,
      value: String(country.id),
    }));
    const existing = new Set(options.map(option => option.value));
    const savedIds = splitCsv(detailQuery.data?.country);
    const savedNames = splitCsv(detailQuery.data?.countryName);
    savedIds.forEach((countryId, index) => {
      if (!existing.has(countryId)) {
        options.push({ label: savedNames[index] || countryId, value: countryId });
        existing.add(countryId);
      }
    });
    return options;
  }, [countryQuery.data, detailQuery.data]);

  const customerTypeOptions = useMemo(
    () =>
      CUSTOMER_TYPE_KEYS.map(key => ({
        label: t(`onboardingFlowPage.customerTypes.${key}`),
        value: key,
      })),
    [t],
  );

  const productTypeOptions = useMemo(
    () =>
      PRODUCT_TYPE_OPTIONS.map(product => ({
        label: t(`onboardingFlowPage.productOptions.${product.toLowerCase()}`),
        value: product,
      })),
    [t],
  );

  const admissionPathOptions = useMemo(
    () =>
      ADMISSION_PATH_KEYS.map(key => ({
        label: t(`onboardingFlowPage.admissionPaths.${key}`),
        value: key,
      })),
    [t],
  );

  const createTimingOptions = useMemo(
    () =>
      CREATE_TIMING_KEYS.map(key => ({
        label: t(`onboardingFlowPage.createTimings.${key}`),
        value: key,
      })),
    [t],
  );

  const rejectActionOptions = useMemo(
    () =>
      REJECT_ACTION_KEYS.map(key => ({
        label: t(`onboardingFlowPage.rejectActions.${key}`),
        value: key,
      })),
    [t],
  );

  const reapplyStrategyOptions = useMemo(
    () =>
      REAPPLY_STRATEGY_KEYS.map(key => ({
        label: t(`onboardingFlowPage.reapplyStrategies.${key}`),
        value: key,
      })),
    [t],
  );

  const coolingUnitOptions = useMemo(
    () =>
      COOLING_PERIOD_UNIT_KEYS.map(key => ({
        label: t(`onboardingFlowPage.coolingPeriodUnits.${key}`),
        value: key,
      })),
    [t],
  );

  const admissionPath = form.watch('admissionPath');
  const customerCreateTiming = form.watch('customerCreateTiming');
  const rejectAction = form.watch('rejectAction');
  const reapplyStrategy = form.watch('reapplyStrategy');
  const coolingPeriod = form.watch('coolingPeriod');
  const coolingPeriodUnit = form.watch('coolingPeriodUnit');
  const statementEnabled = form.watch('statementEnabled');

  const showAdmissionConfig = admissionPath === 'direct' || admissionPath === 'basic_register';
  const showCoolingPeriod = showAdmissionConfig && reapplyStrategy === 'after_cooling';

  const summaryText = useMemo(() => {
    const pathLabel = t(`onboardingFlowPage.admissionPaths.${admissionPath}`);
    if (!showAdmissionConfig) {
      return t('onboardingFlowPage.summary.hitPathOnly', { path: pathLabel });
    }
    const timing = t(`onboardingFlowPage.createTimings.${customerCreateTiming}`);
    const reject = t(`onboardingFlowPage.rejectActionSummary.${rejectAction}`);
    let reapply = '';
    if (reapplyStrategy === 'after_cooling') {
      reapply = t('onboardingFlowPage.summary.reapplyCooling', {
        period: coolingPeriod,
        unit: t(`onboardingFlowPage.coolingPeriodUnits.${coolingPeriodUnit}`),
      });
    } else if (reapplyStrategy === 'anytime') {
      reapply = t('onboardingFlowPage.summary.reapplyAnytime');
    } else {
      reapply = t('onboardingFlowPage.summary.reapplyNever');
    }
    return t('onboardingFlowPage.summary.withDetail', {
      path: pathLabel,
      timing,
      reject,
      reapply,
    });
  }, [
    admissionPath,
    customerCreateTiming,
    rejectAction,
    reapplyStrategy,
    coolingPeriod,
    coolingPeriodUnit,
    showAdmissionConfig,
    t,
  ]);

  const handleToggleModule = (moduleKey: string) => {
    const nextModules = modules.includes(moduleKey)
      ? modules.filter(item => item !== moduleKey)
      : [...modules, moduleKey];
    const ordered = MODULE_KEYS.filter(key => nextModules.includes(key));
    setModules(ordered);
    setSteps(buildStepsFromModules(ordered));
  };

  const handleRemoveStep = (stepType: string) => {
    setSteps(prev => prev.filter(item => item !== stepType));
  };

  const handleMoveStep = (stepType: string, direction: -1 | 1) => {
    setSteps(prev => {
      const index = prev.indexOf(stepType);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  };

  const onSubmit = async (values: OnboardingFlowFormValues) => {
    const payload = buildOnboardingFlowPayload({
      id: isEdit && id ? Number(id) : undefined,
      values,
      entryConditions,
      modules,
      steps,
      stepColumns,
      accountConfig,
      statements,
    });
    try {
      const res = isEdit
        ? await updateMutation.mutateAsync(payload)
        : await saveMutation.mutateAsync(payload);
      if (res.code === 0) {
        toast.success(t('onboardingFlowPage.saveSuccess'));
        void queryClient.invalidateQueries({ queryKey: onboardingFlowQueryKeys.all });
        navigate('/settings/crm/onboarding-flow');
      } else {
        toast.error(res.msg || t('onboardingFlowPage.saveFail'));
      }
    } catch {
      toast.error(t('onboardingFlowPage.networkError'));
    }
  };

  const handleNext = async () => {
    if (currentStep === 1) {
      const valid = await form.trigger();
      if (!valid) {
        toast.error(t('onboardingFlowPage.pleaseCheckForm'));
        return;
      }
      setCurrentStep(2);
      return;
    }
    if (isSaving) return;
    await form.handleSubmit(onSubmit)();
  };

  const handlePrev = () => {
    if (currentStep !== 2) return;
    const nextModules = buildModulesFromSteps(steps);
    setModules(MODULE_KEYS.filter(key => nextModules.includes(key)));
    setCurrentStep(1);
  };

  if (isEdit && detailQuery.isLoading) {
    return (
      <div
        className="flex h-64 items-center justify-center"
        data-testid="onboarding-flow-form-loading"
      >
        <RrhCircleLoading />
      </div>
    );
  }

  if (isEdit && detailQuery.isError) {
    return (
      <div
        className="flex flex-col items-center gap-3 py-16"
        data-testid="onboarding-flow-form-error"
      >
        <p className="text-muted-foreground text-sm">{t('onboardingFlowPage.loadFailed')}</p>
        <div className="flex items-center gap-2">
          <RrhButton
            type="button"
            variant="outline"
            onClick={() => navigate('/settings/crm/onboarding-flow')}
          >
            {t('onboardingFlowPage.back')}
          </RrhButton>
          <RrhButton type="button" variant="outline" onClick={() => void detailQuery.refetch()}>
            {t('onboardingFlowPage.retry')}
          </RrhButton>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="onboarding-flow-form-page">
      <div className="bg-background rounded-md p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <RrhButton
              type="button"
              variant="outline"
              size="sm"
              data-testid="onboarding-flow-back"
              onClick={() => setLeaveOpen(true)}
            >
              <ChevronLeft className="mr-1 size-4" />
              {t('onboardingFlowPage.back')}
            </RrhButton>
            <div>
              <h1 className="text-base font-semibold">
                {isEdit ? t('onboardingFlowPage.editTitle') : t('onboardingFlowPage.createTitle')}
              </h1>
              <p className="text-muted-foreground text-xs">
                {t('onboardingFlowPage.regionCustomerDesc')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-sm">
              {t('onboardingFlowPage.pageIndicator', { current: currentStep, total: 2 })}
            </span>
            {currentStep === 2 && (
              <RrhButton
                type="button"
                variant="outline"
                size="sm"
                data-testid="onboarding-flow-prev"
                onClick={handlePrev}
              >
                {t('onboardingFlowPage.prevStep')}
              </RrhButton>
            )}
            <RrhButton
              type="button"
              size="sm"
              data-testid="onboarding-flow-next"
              loading={currentStep === 2 && isSaving}
              onClick={() => void handleNext()}
            >
              {currentStep === 2 ? t('onboardingFlowPage.save') : t('onboardingFlowPage.nextStep')}
            </RrhButton>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {[1, 2].map(step => (
          <div key={step} className="flex flex-1 items-center gap-3">
            <button
              type="button"
              className="flex cursor-pointer items-center gap-2"
              onClick={() => {
                if (step === 1 && currentStep === 2) handlePrev();
                if (step === 2 && currentStep === 1) void handleNext();
              }}
            >
              <span
                className={cn(
                  'flex size-7 items-center justify-center rounded-full border-2 text-xs font-bold',
                  currentStep >= step
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'text-muted-foreground',
                )}
              >
                {step}
              </span>
              <span
                className={cn(
                  'text-sm',
                  currentStep === step ? 'text-foreground font-semibold' : 'text-muted-foreground',
                )}
              >
                {step === 1
                  ? t('onboardingFlowPage.steps.strategy')
                  : t('onboardingFlowPage.steps.path')}
              </span>
            </button>
            {step === 1 && <div className="bg-border h-0.5 flex-1" />}
          </div>
        ))}
      </div>

      <RrhForm
        form={form}
        data-testid="onboarding-flow-form"
        onSubmit={event => event.preventDefault()}
        className="grid items-start gap-4 lg:grid-cols-[280px_1fr]"
      >
        <RrhCard className="p-4">
          <h2 className="text-sm font-semibold">{t('onboardingFlowPage.regionCustomer')}</h2>
          <p className="text-muted-foreground mt-1 mb-4 text-xs">
            {t('onboardingFlowPage.regionCustomerDesc')}
          </p>
          <div className="space-y-4">
            <FormInput
              name="flowName"
              label={t('onboardingFlowPage.flowName')}
              placeholder={t('onboardingFlowPage.flowNamePlaceholder')}
              maxLength={128}
              data-testid="onboarding-flow-name-input"
            />
            <FormMultiSelect
              name="country"
              label={t('onboardingFlowPage.applicableCountry')}
              options={countryOptions}
              placeholder={t('onboardingFlowPage.countryPlaceholder')}
              searchSupport
              loading={countryQuery.isLoading}
            />
            <FormMultiSelect
              name="customerType"
              label={t('onboardingFlowPage.customerType')}
              options={customerTypeOptions}
              placeholder={t('common.pleaseSelect')}
            />
            <FormMultiSelect
              name="productType"
              label={t('onboardingFlowPage.productType')}
              options={productTypeOptions}
              placeholder={t('common.pleaseSelect')}
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FormInput
                  name="priority"
                  label={t('onboardingFlowPage.priority')}
                  placeholder="50"
                  type="number"
                  min={1}
                  max={999}
                />
                <p className="text-muted-foreground mt-1.5 text-xs">
                  {t('onboardingFlowPage.priorityHint')}
                </p>
              </div>
              <FormSwitch name="status" label={t('onboardingFlowPage.status')} />
            </div>
          </div>
        </RrhCard>

        <div className="min-w-0 space-y-4">
          {/* 第 1 步：策略与入口 */}
          <RrhCard className={cn('space-y-5 p-4', currentStep !== 1 && 'hidden')}>
            <section>
              <h2 className="text-base font-semibold">
                {t('onboardingFlowPage.entryConditionTitle')}
              </h2>
              <p className="text-muted-foreground mt-1 mb-3 text-xs">
                {t('onboardingFlowPage.entryConditionDesc')}
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ENTRY_CONDITION_KEYS.map(key => {
                  const checked = entryConditions[key];
                  return (
                    <label
                      key={key}
                      className={cn(
                        'flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2.5 text-sm',
                        checked && 'border-primary bg-primary/5',
                      )}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={value =>
                          setEntryConditions(prev => ({ ...prev, [key]: !!value }))
                        }
                      />
                      <span>{t(`onboardingFlowPage.entryConditions.${key}`)}</span>
                    </label>
                  );
                })}
              </div>
            </section>

            <hr />

            <section className="space-y-3">
              <div>
                <h2 className="text-base font-semibold">
                  {t('onboardingFlowPage.admissionStrategyTitle')}
                </h2>
                <p className="text-muted-foreground mt-1 text-xs">
                  {t('onboardingFlowPage.admissionStrategyDesc')}
                </p>
              </div>
              <div>
                <FormSelect
                  name="admissionPath"
                  label={t('onboardingFlowPage.admissionPathLabel')}
                  options={admissionPathOptions}
                  placeholder={t('common.pleaseSelect')}
                  showRowValue={false}
                />
                <p className="text-muted-foreground mt-1.5 text-xs">
                  {t(`onboardingFlowPage.admissionPathHints.${admissionPath}`)}
                </p>
              </div>
              {showAdmissionConfig && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <FormSelect
                        name="customerCreateTiming"
                        label={t('onboardingFlowPage.createTimingLabel')}
                        options={createTimingOptions}
                        placeholder={t('common.pleaseSelect')}
                        showRowValue={false}
                      />
                      <p className="text-muted-foreground mt-1.5 text-xs">
                        {t('onboardingFlowPage.createTimingHint')}
                      </p>
                    </div>
                    <div>
                      <FormSelect
                        name="rejectAction"
                        label={t('onboardingFlowPage.rejectActionLabel')}
                        options={rejectActionOptions}
                        placeholder={t('common.pleaseSelect')}
                        showRowValue={false}
                      />
                      <p className="text-muted-foreground mt-1.5 text-xs">
                        {t('onboardingFlowPage.rejectActionHint')}
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <FormSelect
                        name="reapplyStrategy"
                        label={t('onboardingFlowPage.reapplyStrategyLabel')}
                        options={reapplyStrategyOptions}
                        placeholder={t('common.pleaseSelect')}
                        showRowValue={false}
                      />
                      <p className="text-muted-foreground mt-1.5 text-xs">
                        {t('onboardingFlowPage.reapplyHint')}
                      </p>
                    </div>
                    {showCoolingPeriod && (
                      <div>
                        <div className="flex items-end gap-2">
                          <FormInput
                            name="coolingPeriod"
                            label={t('onboardingFlowPage.coolingPeriod')}
                            placeholder="6"
                            type="number"
                            min={1}
                            inputCls="w-28"
                          />
                          <FormSelect
                            name="coolingPeriodUnit"
                            label=""
                            options={coolingUnitOptions}
                            placeholder={t('common.pleaseSelect')}
                            showRowValue={false}
                            className="w-28"
                          />
                        </div>
                        <p className="text-muted-foreground mt-1.5 text-xs">
                          {t('onboardingFlowPage.coolingPeriodHint')}
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
              <div className="bg-primary/5 text-primary rounded-md px-4 py-3 text-sm">
                {summaryText}
              </div>
            </section>

            <hr />

            <section>
              <h2 className="text-base font-semibold">{t('onboardingFlowPage.dataModule')}</h2>
              <p className="text-muted-foreground mt-1 mb-3 text-xs">
                {t('onboardingFlowPage.dataModuleDesc')}
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {MODULE_KEYS.map(moduleKey => {
                  const selected = modules.includes(moduleKey);
                  return (
                    <label
                      key={moduleKey}
                      className={cn(
                        'relative block cursor-pointer rounded-md border-2 p-3',
                        selected && 'border-primary bg-primary/5',
                      )}
                    >
                      <div className="flex items-start gap-2">
                        <Checkbox
                          checked={selected}
                          onCheckedChange={() => handleToggleModule(moduleKey)}
                          className="mt-0.5"
                        />
                        <div>
                          <div className="text-sm font-semibold">
                            {t(`onboardingFlowPage.modules.${moduleKey}.title`)}
                          </div>
                          <div className="text-muted-foreground mt-1 text-xs">
                            {t(`onboardingFlowPage.modules.${moduleKey}.desc`)}
                          </div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>
          </RrhCard>

          {/* 第 2 步：路径与声明 */}
          <RrhCard className={cn('space-y-5 p-4', currentStep !== 2 && 'hidden')}>
            <section>
              <h2 className="text-base font-semibold">{t('onboardingFlowPage.customerPath')}</h2>
              <p className="text-muted-foreground mt-1 mb-3 text-xs">
                {t('onboardingFlowPage.customerPathDesc')}
              </p>
              <StepList
                steps={steps}
                stepColumns={stepColumns}
                accountConfig={accountConfig}
                onConfigureField={stepType => setFieldDialogStep(stepType)}
                onConfigureAccount={() => setAccountDialogOpen(true)}
                onRemove={handleRemoveStep}
                onMove={handleMoveStep}
              />
            </section>

            <hr />

            <section className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">
                    {t('onboardingFlowPage.statementConfig')}
                  </h2>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {t('onboardingFlowPage.statementConfigDesc')}
                  </p>
                </div>
                <Switch
                  className="mt-1 cursor-pointer bg-white data-[state=checked]:bg-slate-700"
                  aria-label={t('onboardingFlowPage.statementConfig')}
                  checked={statementEnabled === '1'}
                  onCheckedChange={checked =>
                    form.setValue('statementEnabled', checked ? '1' : '0', {
                      shouldDirty: true,
                    })
                  }
                />
              </div>
              {statementEnabled === '1' && (
                <StatementsEditor statements={statements} onChange={setStatements} />
              )}
            </section>
          </RrhCard>
        </div>
      </RrhForm>

      <FieldConfigDialog
        open={fieldDialogStep !== null}
        onOpenChange={open => {
          if (!open) setFieldDialogStep(null);
        }}
        stepType={fieldDialogStep}
        selectedColumns={fieldDialogStep ? (stepColumns[fieldDialogStep] ?? []) : []}
        onApply={columns => {
          if (!fieldDialogStep) return;
          setStepColumns(prev => ({ ...prev, [fieldDialogStep]: columns }));
        }}
      />

      <AccountConfigDialog
        open={accountDialogOpen}
        onOpenChange={setAccountDialogOpen}
        value={accountConfig}
        onApply={servers => setAccountConfig(servers)}
      />

      <RrhAlert
        trigger={null}
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title={t('common.SystemPrompt')}
        content={t('onboardingFlowPage.confirmLeave')}
        cancelText={t('common.Cancel')}
        confirmText={t('common.Confirm')}
        onConfirm={() => navigate('/settings/crm/onboarding-flow')}
      />
    </div>
  );
};
