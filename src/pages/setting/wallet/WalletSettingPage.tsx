import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { PageInfo } from '@/components/common/PageInfo';
import { RrhCard } from '@/components/common/RrhCard';
import { RrhCircleLoading } from '@/components/common/RrhCircleLoading';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhForm } from '@/components/form/RrhForm';
import { FormSwitch } from '@/components/form/FormSwitch';
import { FormRadio } from '@/components/form/FormRadio';
import { useHasPerm } from '@/hooks/useHasPerm';
import {
  useAllowCreateWalletSetting,
  useSaveWalletSettings,
  useWalletAccountSetting,
  walletSettingQueryKeys,
} from '@/api/hooks/setting/wallet/api';
import type { WalletSettingFormValues } from '@/api/hooks/setting/wallet/types';

const walletSettingSchema = z.object({
  walletAccountSetting: z.enum(['0', '1']),
  allowCreateWallet: z.enum(['0', '1']),
});

const defaultFormValues: WalletSettingFormValues = {
  walletAccountSetting: '0',
  allowCreateWallet: '0',
};

/**
 * 钱包设置（fe-a-05）
 * 旧 RuoYi 页 templates/system/config/wallet_setting.html 的 SPA 复刻：
 * 读取 getConfig 两条配置，保存经 platFormSetting/edit 部分提交本页两个字段。
 * 两个业务端点均为真实后端接口，无 Mock、无待补接口。
 */
export const WalletSettingPage = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const canEdit = useHasPerm('system:walletSetting:view');

  const accountQuery = useWalletAccountSetting();
  const allowCreateQuery = useAllowCreateWalletSetting();
  const { mutateAsync: saveSettings, isPending } = useSaveWalletSettings();
  const hasInitializedRef = useRef(false);

  const form = useForm<WalletSettingFormValues>({
    resolver: zodResolver(walletSettingSchema),
    defaultValues: defaultFormValues,
  });

  useEffect(() => {
    // 只在首次拿到配置时回填；prod 下 refetchOnWindowFocus 会重新拉配置，
    // 若每次 data 变化都 reset 会覆盖用户尚未保存的修改。
    if (hasInitializedRef.current) return;
    if (accountQuery.data === undefined || allowCreateQuery.data === undefined) return;
    form.reset({
      walletAccountSetting: accountQuery.data,
      allowCreateWallet: allowCreateQuery.data,
    });
    hasInitializedRef.current = true;
  }, [accountQuery.data, allowCreateQuery.data, form]);

  const isLoading = accountQuery.isLoading || allowCreateQuery.isLoading;
  const isError = accountQuery.isError || allowCreateQuery.isError;

  const onSubmit = async (values: WalletSettingFormValues) => {
    try {
      const res = await saveSettings(values);
      if (res.code === 0) {
        queryClient.setQueryData(walletSettingQueryKeys.account, values.walletAccountSetting);
        queryClient.setQueryData(walletSettingQueryKeys.allowCreate, values.allowCreateWallet);
        form.reset(values);
        toast.success(t('common.success'));
      } else {
        toast.error(res.msg || t('common.AnErrorOccurred'));
      }
    } catch {
      toast.error(t('common.AnErrorOccurred'));
    }
  };

  const retryLoad = () => {
    void Promise.all([accountQuery.refetch(), allowCreateQuery.refetch()]);
  };

  return (
    <div data-testid="wallet-setting-screen">
      <PageInfo title={t('walletSettingPage.title')} desc={t('walletSettingPage.desc')} />
      <RrhCard className="mt-3">
        {isLoading ? (
          <div data-testid="wallet-setting-loading" className="h-40">
            <RrhCircleLoading />
          </div>
        ) : isError ? (
          <div
            data-testid="wallet-setting-error"
            className="flex flex-col items-center gap-3 py-10"
          >
            <p className="text-muted-foreground text-sm">{t('walletSettingPage.loadFailed')}</p>
            <RrhButton type="button" variant="outline" onClick={retryLoad}>
              {t('walletSettingPage.retry')}
            </RrhButton>
          </div>
        ) : (
          <RrhForm
            form={form}
            data-testid="wallet-setting-form"
            className="max-w-3xl space-y-6"
            onSubmit={form.handleSubmit(onSubmit)}
          >
            <FormSwitch
              name="walletAccountSetting"
              label={t('walletSettingPage.walletAccount')}
              description={t('walletSettingPage.walletAccountTip')}
              disabled={!canEdit || isPending}
            />
            <FormRadio
              name="allowCreateWallet"
              label={t('walletSettingPage.allowCreateWallet')}
              options={[
                { value: '1', label: t('common.yes'), disabled: !canEdit || isPending },
                { value: '0', label: t('common.no'), disabled: !canEdit || isPending },
              ]}
            />
            {canEdit && (
              <div className="flex justify-end">
                <RrhButton
                  type="submit"
                  data-testid="wallet-setting-submit"
                  loading={isPending}
                  disabled={!form.formState.isDirty}
                >
                  {t('common.save')}
                </RrhButton>
              </div>
            )}
          </RrhForm>
        )}
      </RrhCard>
    </div>
  );
};
