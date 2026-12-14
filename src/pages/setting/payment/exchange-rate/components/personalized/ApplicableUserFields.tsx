import { useTranslation } from 'react-i18next';
import { useCrmFormContext } from '@/contexts/form';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import { FormCrmRoleMultiSelect } from '@/components/form/FormCrmRoleMultiSelect';
import { FormCrmUserMultiSelect } from '@/components/form/FormCrmUserMultiSelect';
import { FormCrmTagMultiSelect } from '@/components/form/FormCrmTagMultiSelect';
import { FormCountrySelect } from '@/components/form/FormCountrySelect';
import type { BaseOption } from '@/components/common/RrhMultiSelect';
import {
  APPLICABLE_TYPE_OPTIONS,
  APPLICABLE_TYPE_VALUE_FIELDS,
} from '@/api/hooks/setting/personalizedRate';
import type { PersonalizedRateFormSchema } from './formSchema';

/**
 * 适用用户配置区（旧页 `#applicableUserContainer` 注入的 `crmApplicableUserSettings/edit.html` 片段）。
 *
 * 与旧页一致的三点：
 *   ① 勾中的类型才展开对应的选择器（旧页 `toggleApplicablePanel`）；
 *   ② 不提供「不限」：旧 add.html 传 `hideAllType=true`；
 *   ③ 不提供白/黑名单单选：旧 add.html 传 `allowedModes=false`，模式固定白名单（后端写 applicable_mode=1）。
 *
 * `initialOptions` 只影响回显时的展示文本：后端（CAP-32170 起）会回已存的 id 列表，
 * 但**没有 id → 名称的解析接口**（旧页是服务端 `selectUserNames` 拼出来的），
 * 所以回显态按 id 占位显示，见交付清单。
 *
 * ⚠️ 这里每个选择器**必须显式传 `verticalLabel`**：本组件挂在弹窗/抽屉的竖排表单里，
 * 与同弹窗的货币对、排序、汇率字段保持「标签在上」的同一套布局。
 * 一旦漏传（走 `verticalLabel=false` 的横排分支），`FormItem` 会变成
 * `flex items-center`：标签外层 div 无宽度约束（`basis-3/12` 落在自动宽度的内层容器上失效）、
 * 触发器又带 `basis-9/12 + shrink-0`（button 基类）不能收缩，校验消息再作为第三个
 * flex item 挤进同一行 —— 勾满 6 类后每行控件宽度不一致、右边缘错位，校验文案被压成竖条。
 */
export function ApplicableUserFields({
  initialOptions,
}: {
  initialOptions?: Partial<Record<keyof PersonalizedRateFormSchema, BaseOption[]>>;
}) {
  const { t } = useTranslation();
  const { form } = useCrmFormContext<PersonalizedRateFormSchema>();
  const selectedTypes = form.watch('applicableTypes') ?? [];

  const toggleType = (value: string, onChange: (next: string[]) => void) => {
    const isChecked = selectedTypes.includes(value);
    const next = isChecked
      ? selectedTypes.filter(item => item !== value)
      : [...selectedTypes, value];
    // 走 FormField 的 onChange（而不是裸 setValue）：提交失败后勾选会按 reValidateMode
    // 重校验并清掉组级「请至少选择」错误；首次提交前又不会提前把错误铺满表单。
    onChange(next);
    if (!isChecked) return;
    // 取消勾选时清掉该类型已选的值，避免「勾了又取消」仍把旧值提交给后端
    const field = APPLICABLE_TYPE_VALUE_FIELDS.find(item => item.type === value);
    if (!field) return;
    if (field.key === 'countryId') {
      form.setValue('countryId', '', { shouldDirty: true });
    } else {
      form.setValue(field.key, [], { shouldDirty: true });
    }
    form.clearErrors(field.key);
  };

  return (
    <div className="flex flex-col gap-3" data-testid="personalized-rate-applicable-user">
      {/* 用 FormField 包住复选框组：zod 的组级必填错误（applicableTypes）原本无处渲染，
          不勾类型点确定会静默拦截且没有任何反馈（旧页会 alertWarning）。 */}
      <FormField
        control={form.control}
        name="applicableTypes"
        render={({ field }) => (
          <FormItem>
            {/* 不用 fieldset/legend：flex 容器里的 legend 在不同浏览器下是否算 flex item 不一致，
                勾满 6 类后容易出现标题和复选框换行错位 */}
            <div role="group" aria-label={t('exchangeRateSettingPage.personalized.applicableUser')}>
              <p className="mb-2 text-sm font-medium">
                {t('exchangeRateSettingPage.personalized.applicableUser')}
              </p>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {APPLICABLE_TYPE_OPTIONS.map(option => (
                  <label
                    key={option.value}
                    className="flex cursor-pointer items-center gap-1.5 text-sm"
                  >
                    <input
                      type="checkbox"
                      className="size-4 cursor-pointer"
                      value={option.value}
                      data-testid={`personalized-rate-type-${option.value}`}
                      checked={selectedTypes.includes(option.value)}
                      onChange={() =>
                        toggleType(option.value, field.onChange as (next: string[]) => void)
                      }
                    />
                    {t(`exchangeRateSettingPage.personalized.${option.labelKey}`)}
                  </label>
                ))}
              </div>
            </div>
            <FormMessage data-testid="personalized-rate-type-error" />
          </FormItem>
        )}
      />

      <div className="flex flex-col gap-4">
        {selectedTypes.includes('2') && (
          <FormCrmRoleMultiSelect<PersonalizedRateFormSchema>
            verticalLabel
            name="roles"
            label={t('exchangeRateSettingPage.personalized.roles')}
            placeholder={t('common.pleaseSelect')}
            searchPlaceholder={t('common.pleaseInput', {
              field: t('exchangeRateSettingPage.personalized.roles'),
            })}
            initialOptions={initialOptions?.roles}
          />
        )}
        {selectedTypes.includes('3') && (
          <FormCrmUserMultiSelect<PersonalizedRateFormSchema>
            verticalLabel
            name="userIds"
            label={t('exchangeRateSettingPage.personalized.userIds')}
            placeholder={t('common.pleaseSelect')}
            searchPlaceholder={t('common.pleaseInput', {
              field: t('exchangeRateSettingPage.personalized.userIds'),
            })}
            initialOptions={initialOptions?.userIds}
          />
        )}
        {selectedTypes.includes('4') && (
          <FormCrmUserMultiSelect<PersonalizedRateFormSchema>
            verticalLabel
            name="userSubIds"
            label={t('exchangeRateSettingPage.personalized.userSubIds')}
            placeholder={t('common.pleaseSelect')}
            searchPlaceholder={t('common.pleaseInput', {
              field: t('exchangeRateSettingPage.personalized.userSubIds'),
            })}
            initialOptions={initialOptions?.userSubIds}
          />
        )}
        {selectedTypes.includes('5') && (
          <FormCrmUserMultiSelect<PersonalizedRateFormSchema>
            verticalLabel
            name="agentSubIds"
            label={t('exchangeRateSettingPage.personalized.agentSubIds')}
            placeholder={t('common.pleaseSelect')}
            searchPlaceholder={t('common.pleaseInput', {
              field: t('exchangeRateSettingPage.personalized.agentSubIds'),
            })}
            initialOptions={initialOptions?.agentSubIds}
          />
        )}
        {selectedTypes.includes('6') && (
          <FormCountrySelect<PersonalizedRateFormSchema>
            verticalLabel
            name="countryId"
            label={t('exchangeRateSettingPage.personalized.countryId')}
            placeholder={t('common.pleaseSelect')}
            searchPlaceholder={t('common.pleaseInput', {
              field: t('exchangeRateSettingPage.personalized.countryId'),
            })}
            initialOptions={initialOptions?.countryId}
          />
        )}
        {selectedTypes.includes('7') && (
          <FormCrmTagMultiSelect<PersonalizedRateFormSchema>
            verticalLabel
            name="tags"
            label={t('exchangeRateSettingPage.personalized.tags')}
            placeholder={t('common.pleaseSelect')}
            searchPlaceholder={t('common.pleaseInput', {
              field: t('exchangeRateSettingPage.personalized.tags'),
            })}
            initialOptions={initialOptions?.tags}
          />
        )}
      </div>
    </div>
  );
}
