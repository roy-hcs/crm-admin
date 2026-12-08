import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDialog } from '@/components/common/RrhDialog';
import { FormSelect } from '@/components/form/FormSelect';
import { RrhForm } from '@/components/form/RrhForm';
import { cn } from '@/lib/utils';

import { CircleAlert, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { getSnapshotGeneratedMode, saveLogGeneratedTime } from '../api';
import {
  DEFAULT_SNAPSHOT_GENERATED_MODE,
  SNAPSHOT_GENERATED_MODE_KEY,
  type SnapshotGeneratedMode,
} from '../types';

type FormValues = {
  time: string;
  mode: SnapshotGeneratedMode;
};

const MODES: SnapshotGeneratedMode[] = ['1', '2'];

export const DailySnapshotDialog = ({
  onSuccess,
  logGeneratedTime,
}: {
  onSuccess?: () => void;
  logGeneratedTime: string | number;
}) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { mutateAsync: save, isPending } = useMutation({ mutationFn: saveLogGeneratedTime });
  const { data: mode } = useQuery({
    queryKey: ['GetSysConfig', SNAPSHOT_GENERATED_MODE_KEY],
    queryFn: getSnapshotGeneratedMode,
    enabled: open,
  });

  const form = useForm<FormValues>({
    defaultValues: {
      time: `${logGeneratedTime || ''}`,
      mode: DEFAULT_SNAPSHOT_GENERATED_MODE,
    },
  });
  const currentMode = form.watch('mode');
  const currentTime = form.watch('time');

  const onClose = () => {
    setOpen(false);
  };

  const onConfirm = async () => {
    try {
      const values = form.getValues();
      if (!values.time) {
        toast.warning(t('transactionAccountSnapshotPage.selectTime'));
        return;
      }

      const res = await save({ time: values.time, mode: values.mode });
      if (res.code === 0) {
        toast.success(t('common.success'));
        await queryClient.invalidateQueries({
          queryKey: ['GetSysConfig', SNAPSHOT_GENERATED_MODE_KEY],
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

  // 返回一个时间选项数组，每个选项表示一天中的一个时间点，间隔为30分钟
  const generateTimeOptions = () => {
    const times = [];
    for (let h = 0; h < 24; h++) {
      for (let m = 0; m < 60; m += 30) {
        const label = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        times.push({ label, value: label });
      }
    }
    return times;
  };

  useEffect(() => {
    if (!open) return;
    form.reset({
      time: `${logGeneratedTime || ''}`,
      mode: mode ?? DEFAULT_SNAPSHOT_GENERATED_MODE,
    });
  }, [open, logGeneratedTime, mode, form]);

  return (
    <RrhDialog
      trigger={
        <RrhButton type="button" Icon={<Plus className="size-3.5" />}>
          {`${t('transactionAccountSnapshotPage.everyDaySnapshot')} ${logGeneratedTime || ''}`.trim()}
        </RrhButton>
      }
      title={t('transactionAccountSnapshotPage.generatedModalTitle')}
      isConfirmDisabled={isPending || !currentTime}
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
        <section>
          <div className="mb-2 font-medium">
            {t('transactionAccountSnapshotPage.generatedMode')}
          </div>
          <div className="flex flex-wrap gap-3">
            {MODES.map(item => {
              const titleKey =
                item === '1'
                  ? 'transactionAccountSnapshotPage.generatedModeSystem'
                  : 'transactionAccountSnapshotPage.generatedModeHistory';
              const tipKey =
                item === '1'
                  ? 'transactionAccountSnapshotPage.generatedModeSystemTip'
                  : 'transactionAccountSnapshotPage.generatedModeHistoryTip';
              return (
                <button
                  key={item}
                  type="button"
                  className={cn(
                    'bg-background flex-1 cursor-pointer rounded-lg border-2 p-4 text-left transition-colors',
                    currentMode === item ? 'border-primary bg-primary/5' : 'border-muted',
                  )}
                  onClick={() => {
                    form.setValue('mode', item, { shouldDirty: true });
                  }}
                >
                  <span className="font-semibold">{t(titleKey)}</span>
                  <p className="text-muted-foreground mt-1 text-xs leading-5">{t(tipKey)}</p>
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <div className="bg-primary/5 flex items-center gap-1 rounded-md p-2">
            <CircleAlert className="text-primary size-4" />
            <span className="text-primary text-sm leading-5 font-medium">
              {t('transactionAccountSnapshotPage.snapshotTips')}
            </span>
          </div>
          <FormSelect
            name="time"
            label={t('transactionAccountSnapshotPage.generatedTime')}
            placeholder={t('transactionAccountSnapshotPage.selectTime')}
            showRowValue={false}
            options={generateTimeOptions()}
          />
        </section>
      </RrhForm>
    </RrhDialog>
  );
};
