import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useCrmFormContext } from '@/contexts/form';
import { FormSwitch } from '@/components/form/FormSwitch';
import { FormRadio } from '@/components/form/FormRadio';
import { FormCheckBoxGroup } from '@/components/form/FormCheckBoxGroup';
import { FormInput } from '@/components/form/FormInput';
import type { ChannelFormBase } from '@/api/hooks/setting/thirdPartyPayment';

const WEEKDAY_OPTIONS = [
  { value: '1', labelKey: 'weekdayMon' },
  { value: '2', labelKey: 'weekdayTue' },
  { value: '3', labelKey: 'weekdayWed' },
  { value: '4', labelKey: 'weekdayThu' },
  { value: '5', labelKey: 'weekdayFri' },
  { value: '6', labelKey: 'weekdaySat' },
  { value: '7', labelKey: 'weekdaySun' },
] as const;

/**
 * 通道可用时间区块（旧页 `timeEnabled` + `availableTimeConfig` JSON）。
 * 提交时由弹窗序列化为 `{"mode":"daily|weekly","startTime":"08:00","endTime":"22:00","weekdays":[1,2]}`，
 * 未开启时提交空串；关闭开关不主动清空已配置时间（再次开启保留原值，旧页同）。
 */
export function AvailableTimeSection() {
  const { t } = useTranslation();
  const { form } = useCrmFormContext<ChannelFormBase>();
  const timeEnabled = form.watch('timeEnabled');
  const availMode = form.watch('availMode');
  const availStartTime = form.watch('availStartTime') || '08:00';
  const availEndTime = form.watch('availEndTime') || '22:00';
  const availWeekdays = form.watch('availWeekdays');

  const weekdayOptions = useMemo(
    () =>
      WEEKDAY_OPTIONS.map(item => ({
        value: item.value,
        label: t(`thirdPartyPaymentPage.${item.labelKey}`),
      })),
    [t],
  );

  const summary = useMemo(() => {
    const timeRange = `${availStartTime}-${availEndTime}`;
    const weekdays = availWeekdays ?? [];
    if (availMode === 'weekly') {
      if (weekdays.length === 0) {
        return `${t('thirdPartyPaymentPage.availableTimeNoWeekday')} ${timeRange}`;
      }
      const names = WEEKDAY_OPTIONS.filter(item => weekdays.includes(item.value)).map(item =>
        t(`thirdPartyPaymentPage.${item.labelKey}`),
      );
      return `${names.join(t('thirdPartyPaymentPage.weekdaySeparator'))} ${timeRange}`;
    }
    return `${t('thirdPartyPaymentPage.availableTimeDaily')} ${timeRange}`;
  }, [availEndTime, availMode, availStartTime, availWeekdays, t]);

  const isWeekly = availMode === 'weekly';

  return (
    <div className="space-y-4 rounded-md border p-4">
      <div>
        <div className="text-sm font-medium">{t('thirdPartyPaymentPage.availableTime')}</div>
        <div className="text-muted-foreground mt-1 text-xs">
          {t('thirdPartyPaymentPage.availableTimeTip')}
        </div>
      </div>
      <FormSwitch
        name="timeEnabled"
        label={t('thirdPartyPaymentPage.availableTimeEnable')}
        description={t('thirdPartyPaymentPage.availableTimeEnableDesc')}
      />
      {timeEnabled === '1' && (
        <div className="space-y-4">
          <div className="text-sm font-medium">{t('thirdPartyPaymentPage.availableTimeRules')}</div>
          <div className="bg-muted/40 space-y-2 rounded-md border p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">
                  {t('thirdPartyPaymentPage.availableTimeCustom')}
                </span>
                <span className="bg-primary/10 text-primary rounded px-1.5 py-0.5 text-xs">
                  {isWeekly
                    ? t('thirdPartyPaymentPage.availableTimeWeekly')
                    : t('thirdPartyPaymentPage.availableTimeDaily')}
                </span>
              </div>
              <span className="text-muted-foreground text-xs">
                {isWeekly
                  ? t('thirdPartyPaymentPage.availableTimeWeeklyLabel')
                  : t('thirdPartyPaymentPage.availableTimeDailyLabel')}
              </span>
            </div>
            <div className="text-muted-foreground text-xs">
              {t('thirdPartyPaymentPage.availableTimeCustomDesc')}
            </div>
            <div className="text-sm font-medium" data-testid="available-time-summary">
              {summary}
            </div>
          </div>

          <FormRadio
            name="availMode"
            label={t('thirdPartyPaymentPage.availableTimeRules')}
            options={[
              { value: 'daily', label: t('thirdPartyPaymentPage.availableTimeDaily') },
              { value: 'weekly', label: t('thirdPartyPaymentPage.availableTimeWeekly') },
            ]}
          />

          {isWeekly && (
            <FormCheckBoxGroup
              name="availWeekdays"
              valueType="array"
              label={t('thirdPartyPaymentPage.availableTimeWeekly')}
              options={weekdayOptions}
            />
          )}

          <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
            <FormInput
              name="availStartTime"
              type="time"
              label={t('thirdPartyPaymentPage.availableTimeStart')}
              placeholder=""
            />
            <FormInput
              name="availEndTime"
              type="time"
              label={t('thirdPartyPaymentPage.availableTimeEnd')}
              placeholder=""
            />
          </div>
        </div>
      )}
    </div>
  );
}
