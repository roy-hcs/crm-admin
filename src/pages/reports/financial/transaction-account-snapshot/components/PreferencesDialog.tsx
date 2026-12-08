import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDialog } from '@/components/common/RrhDialog';
import { FormMultiSelect } from '@/components/form/FormMultiSelect';
import { FormSwitchGroup } from '@/components/form/FormSwitchGroup';
import { RrhForm } from '@/components/form/RrhForm';

import { Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { getPreferenceSetting, savePreferenceSetting } from '../api';
import {
  ACCOUNT_TYPE_OPTIONS,
  FALLBACK_TRIGGERING_EVENTS,
  MANDATORY_TRIGGERING_EVENTS,
  type TriggeringEventOption,
} from '../types';

type FormValues = {
  accountType: string[];
  triggeringEvent: string[];
};

const withMandatoryEvents = (values: string[]): string[] =>
  Array.from(new Set([...MANDATORY_TRIGGERING_EVENTS, ...values]));

const toArray = (value?: string): string[] =>
  value
    ? value
        .split(',')
        .map(item => item.trim())
        .filter(Boolean)
    : [];

export const PreferencesDialog = ({ onSuccess }: { onSuccess?: () => void }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { data: setting } = useQuery({
    queryKey: ['tradingAccountSnapshotPreferenceSetting'],
    queryFn: getPreferenceSetting,
    enabled: open,
  });
  const { mutateAsync: save, isPending } = useMutation({ mutationFn: savePreferenceSetting });

  const form = useForm<FormValues>({
    defaultValues: {
      accountType: [],
      triggeringEvent: [...MANDATORY_TRIGGERING_EVENTS],
    },
  });

  const onClose = () => {
    setOpen(false);
  };

  const onConfirm = async () => {
    try {
      const values = form.getValues();
      if (!values.accountType?.length) {
        toast.warning(t('transactionAccountSnapshotPage.accountTypeRequired'));
        return;
      }

      const res = await save({
        accountType: values.accountType.join(','),
        triggeringEvent: withMandatoryEvents(values.triggeringEvent ?? []).join(','),
      });
      if (res.code === 0) {
        toast.success(t('common.success'));
        await queryClient.invalidateQueries({
          queryKey: ['tradingAccountSnapshotPreferenceSetting'],
        });
        onSuccess?.();
        onClose();
        return;
      }

      toast.error(res.msg);
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  useEffect(() => {
    if (!open || !setting) return;
    form.reset({
      accountType: toArray(setting.accountType),
      triggeringEvent: withMandatoryEvents(toArray(setting.triggeringEvent)),
    });
  }, [open, setting, form]);

  const dictOptions: TriggeringEventOption[] = setting?.crmTriggeringEvents?.length
    ? setting.crmTriggeringEvents
    : [...FALLBACK_TRIGGERING_EVENTS];
  const triggeringEventOptions = dictOptions.map(item => ({
    value: item.dictValue,
    label: item.labelKey ? t(item.labelKey) : item.dictLabel,
  }));

  return (
    <RrhDialog
      trigger={
        <RrhButton type="button" Icon={<Settings className="size-3.5" />}>
          {t('customerLoyaltyPlan.preference')}
        </RrhButton>
      }
      title={t('customerLoyaltyPlan.preference')}
      isConfirmDisabled={isPending}
      open={open}
      onOpenChange={setOpen}
      onCancel={onClose}
      onConfirm={onConfirm}
      variant="large"
      type="submit"
      cancelShow={true}
      formLoading={isPending}
    >
      <RrhForm form={form} className="grid gap-6">
        <FormSwitchGroup
          multiple
          name="accountType"
          label={t('transactionAccountSnapshotPage.accountType')}
          labeTipsDom={
            <div className="text-muted-foreground text-xs leading-4">
              {t('transactionAccountSnapshotPage.accountTypeDesc')}
            </div>
          }
          switchItems={ACCOUNT_TYPE_OPTIONS.map(item => ({
            value: item.value,
            label: t(item.labelKey),
          }))}
        />
        <FormMultiSelect
          name="triggeringEvent"
          label={t('transactionAccountSnapshotPage.triggeringEvent')}
          labeTipsDom={
            <div className="text-muted-foreground text-xs leading-4">
              {t('transactionAccountSnapshotPage.triggeringEventDesc')}
            </div>
          }
          placeholder={t('common.pleaseSelect')}
          showRowValue={false}
          options={triggeringEventOptions}
          onBeforeValueChange={(newValue, _option, operator) => {
            if (operator !== 'remove') return { valid: true };
            const missing = MANDATORY_TRIGGERING_EVENTS.filter(item => !newValue.includes(item));
            if (!missing.length) return { valid: true };
            return {
              valid: false,
              message: t('transactionAccountSnapshotPage.mandatoryEventTip'),
            };
          }}
        />
      </RrhForm>
    </RrhDialog>
  );
};
