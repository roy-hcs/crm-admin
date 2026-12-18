import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { FormSelect } from '@/components/form/FormSelect';
import { useTranslation } from 'react-i18next';
import { TFunction } from 'i18next';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDialog } from '@/components/common/RrhDialog';
import { SelectUser } from './SelectUser';
import { SelectType } from './SelectType';
import { serverMap } from '@/lib/constant';
import {
  useGetLever,
  useGetServer,
  useGetGroup,
  useGetAccountInfo,
  useGetGroupCurrency,
  useAddAccount,
} from '@/api/hooks/system/system';
import { MtServerItem } from '@/api/hooks/system';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { RrhForm } from '@/components/form/RrhForm';
import { RrhSelect } from '@/components/common/RrhSelect';

const initialAmountOptions = ['0', '1000', '5000', '100000', '1000000'].map(value => ({
  label: value,
  value,
}));

type FormValues = {
  userId: string;
  serviceProperty: string;
  serviceType: string;
  server: string;
  serverGroup: string;
  account?: string;
  lever: string;
  accountGroupId?: string;
  directBroker?: string;
  initialAmount?: string;
};

const addUserSchema = (t: TFunction<'translation', undefined>) => {
  return {
    userId: z.string().min(1, t('rules.required', { field: t('table.threeCons') })),
    serviceProperty: z.string().min(1, t('rules.required', { field: t('common.type') })),
    serviceType: z
      .string()
      .min(1, t('rules.required', { field: t('tradingAccountTransactions.serverType') })),
    server: z.string().min(1, t('rules.required', { field: t('table.server') })),
    serverGroup: z.string().min(1, t('rules.required', { field: t('table.groups') })),
    account: z.string().optional(),
    lever: z.string().min(1, t('rules.required', { field: t('common.level') })),
    accountGroupId: z.string().optional(),
    directBroker: z.string().optional(),
    initialAmount: z.string().optional(),
  };
};

export const AddAccountDialog = ({
  onSuccess,
  dealAccountGroup,
}: {
  onSuccess?: () => void;
  dealAccountGroup: Array<{ label: string; value: string }>;
}) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [serverList, setServerList] = useState<Array<{ label: string; value: string }>>([]); // 服务器列表
  const [leverList, setLeverList] = useState<Array<{ label: string; value: string }>>([]); // 杠杆列表
  const [groupList, setGroupList] = useState<Array<{ label: string; value: string }>>([]); // 组别列表
  const [groupLoading, setGroupLoading] = useState(false);
  const [accountInfo, setAccountInfo] = useState<{
    accountStart: number;
    accountEnd: number;
    maxAccount: number;
  }>();

  const schema = useMemo(
    () =>
      z
        .object(addUserSchema(t))
        .refine(data => data.serviceProperty !== '2' || !!data.initialAmount, {
          path: ['initialAmount'],
          message: t('rules.required', { field: t('table.initialAmount') }),
        }),
    [t],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      userId: '',
      serviceProperty: '1',
      serviceType: '1',
      server: '',
      serverGroup: '',
      account: '',
      lever: '',
      accountGroupId: '',
      directBroker: '',
      initialAmount: '',
    },
  });
  const { mutateAsync: getServerData } = useGetServer();
  const { mutateAsync: getLeverData } = useGetLever();
  const { mutateAsync: getGroupData } = useGetGroup();
  const { mutateAsync: getAccountInfoData } = useGetAccountInfo();
  const { mutateAsync: getGroupCurrency } = useGetGroupCurrency();
  const { mutateAsync: addAccountData } = useAddAccount();

  const [currency, setCurrency] = useState('USD');

  const serviceProperty = form.watch('serviceProperty');
  const serviceType = form.watch('serviceType');
  const serverId = form.watch('server');
  const serverGroup = form.watch('serverGroup');

  useEffect(() => {
    form.setValue('server', '');
    form.setValue('serverGroup', '');
    form.setValue('account', '');
    form.setValue('lever', '');
    // 获取服务器列表杠杆列表
    let mounted = true;
    const fetchServers = async (type?: string) => {
      if (!type) {
        if (mounted) setServerList([]);
        return;
      }
      try {
        const [server, lever] = await Promise.all([getServerData(type), getLeverData(type)]);
        if (!mounted) return;
        if (server?.length > 0) {
          const list = server
            .filter(i => String(i.status) === '1') //status 1表示启用
            .map((item: MtServerItem) => ({
              label: item?.serverName || '',
              value: item?.id || '',
            }));
          setServerList(list);
        } else {
          setServerList([]);
        }

        if (lever?.length > 0) {
          const leverOptions = lever.map((item: string) => ({
            label: item,
            value: item,
          }));
          setLeverList(leverOptions);
        } else {
          setLeverList([]);
        }
      } catch (error) {
        console.error(error);
        if (mounted) {
          setServerList([]);
          setLeverList([]);
        }
      }
    };

    fetchServers(serviceType);
    return () => {
      mounted = false;
    };
  }, [serviceType, getServerData, getLeverData, form]);

  useEffect(() => {
    form.setValue('serverGroup', '');
    form.setValue('account', '');
    let mounted = true;
    const fetchGroups = async (serverId?: string) => {
      if (!serverId) {
        if (mounted) setGroupList([]);
        return;
      }
      if (mounted) setGroupLoading(true);
      try {
        const gruop = await getGroupData(serverId);
        if (!mounted) return;
        if (gruop?.length > 0) {
          const leverOptions = gruop.map((item: string) => ({
            label: item,
            value: item,
          }));
          setGroupList(leverOptions);
        } else {
          setGroupList([]);
        }
      } catch (error) {
        console.error(error);
        if (mounted) setGroupList([]);
      } finally {
        if (mounted) setGroupLoading(false);
      }
    };

    fetchGroups(serverId);
    return () => {
      // 防止关闭弹窗后 请求设置状态 以及重置状态
      setGroupLoading(false);
      mounted = false;
    };
  }, [serverId, form, getGroupData]);

  useEffect(() => {
    form.setValue('account', '');
    let mounted = true;
    const fetchAccountInfo = async (serverGroup?: string, serverId?: string) => {
      if (!serverGroup || !serverId) {
        if (mounted) setCurrency('USD');
        return;
      }
      try {
        const res = await getAccountInfoData({
          serverId: serverId,
          groupName: serverGroup,
        });
        if (!mounted) return;
        if (res.code === 0) {
          setAccountInfo({
            accountStart: res?.data?.accountStart || 0,
            accountEnd: res?.data?.accountEnd || 0,
            maxAccount: Number(res?.data?.maxAccount) || 999999,
          });
        } else {
          setAccountInfo(undefined);
        }

        const currencyRes = await getGroupCurrency({
          serverId: serverId,
          groupName: serverGroup,
        });
        if (!mounted) return;
        if (currencyRes.resultCode === 0) {
          setCurrency(currencyRes.currency || '');
        } else {
          setCurrency('');
          toast.error(currencyRes.resultMsg);
        }
      } catch (error) {
        console.error(error);
        if (mounted) {
          setAccountInfo(undefined);
          setCurrency('');
        }
      }
    };

    fetchAccountInfo(serverGroup, serverId);
    return () => {
      mounted = false;
    };
  }, [serverGroup, form, getAccountInfoData, getGroupCurrency, serverId]);

  const onSubmit = async (data: FormValues) => {
    try {
      setIsSubmitting(true);
      const param = {
        ...data,
        account: data.account || '',
        accountGroupId: data.accountGroupId || '',
        directBroker: data.directBroker || '',
      };
      const res = await addAccountData(param);
      if (res.code === 0) {
        toast.success(t('common.success'));
        form.reset();
        setCurrency('USD');
        setOpen(false);
        onSuccess?.();
      } else {
        toast.error(res.msg);
      }
    } catch (error) {
      console.error('Error submitting form:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onCancel = () => {
    form.reset();
    setCurrency('USD');
    setOpen(false);
  };

  const onClose = (open: boolean) => {
    setOpen(open);
    form.reset();
    setCurrency('USD');
  };

  const serverTypeList = useMemo(() => {
    return Object.keys(serverMap).map(key => ({ label: serverMap[Number(key)], value: key }));
  }, []);

  return (
    <RrhDialog
      trigger={
        <RrhButton type="button" Icon={<Plus className="size-3.5" />}>
          {t('tradingAccountTransactions.addLogin')}
        </RrhButton>
      }
      title={t('tradingAccountTransactions.addLogin')}
      isConfirmDisabled={isSubmitting}
      open={open}
      onOpenChange={onClose}
      onCancel={onCancel}
      onConfirm={() => form.handleSubmit(onSubmit)()}
      variant="large"
      type="submit"
      formLoading={isSubmitting}
    >
      <RrhForm
        form={form}
        onSubmit={form.handleSubmit(onSubmit)}
        className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2"
      >
        <FormField
          name="userId"
          render={({ field }) => {
            return <SelectUser verticalLabel field={field} title={t('table.threeCons')} />;
          }}
        />

        <FormField
          name="serviceProperty"
          render={({ field }) => {
            return <SelectType verticalLabel field={field} />;
          }}
        />

        <FormSelect
          name="serviceType"
          label={t('tradingAccountTransactions.serverType')}
          placeholder={t('common.pleaseSelect')}
          showRowValue={false}
          options={serverTypeList}
        />

        <FormSelect
          name="server"
          label={t('table.server')}
          placeholder={t('common.pleaseSelect')}
          showRowValue={false}
          options={serverList}
        />

        <FormSelect
          name="serverGroup"
          label={t('table.groups')}
          placeholder={t('common.pleaseSelect')}
          showRowValue={false}
          options={groupList}
          loading={groupLoading}
        />

        <FormField
          control={form.control}
          name="account"
          render={({ field }) => (
            <FormItem>
              <div className={cn('text-foreground text-sm')}>
                <FormLabel className={'mb-2'}>{t('table.account')}</FormLabel>
                <FormControl className="shrink-0 basis-9/12">
                  <div>
                    <Input
                      type="text"
                      className={cn('h-9 w-full border px-2')}
                      placeholder={
                        (accountInfo?.accountStart || 0) > 0
                          ? t('tradingAccountTransactions.accountPlaceholder', {
                              accountStart: accountInfo?.accountStart,
                              accountEnd: accountInfo?.accountEnd,
                            })
                          : t('common.pleaseInput', { field: t('table.account') })
                      }
                      value={field.value}
                      onChange={e => {
                        field.onChange(e.target.value);
                      }}
                    />
                    {accountInfo?.maxAccount && (
                      <div className="text-muted-foreground mt-2 text-sm leading-5">
                        {t('tradingAccountTransactions.maxAccount', {
                          maxAccount: accountInfo?.maxAccount,
                        })}
                      </div>
                    )}
                  </div>
                </FormControl>
              </div>
              <FormMessage className="text-end" />
            </FormItem>
          )}
        />

        <FormSelect
          name="lever"
          label={t('common.level')}
          placeholder={t('common.pleaseSelect')}
          showRowValue={false}
          options={leverList}
        />

        {serviceProperty === '2' && (
          <FormField
            control={form.control}
            name="initialAmount"
            render={({ field }) => (
              <FormItem>
                <div className="text-foreground text-sm">
                  <FormLabel className={'mb-2'}>{t('table.initialAmount')}</FormLabel>
                  <FormControl>
                    <div className="flex items-stretch gap-2">
                      <div className="border-input bg-muted text-muted-foreground flex h-9 w-16 shrink-0 items-center justify-center rounded-md border text-sm font-medium">
                        {currency || '-'}
                      </div>
                      <RrhSelect
                        options={initialAmountOptions}
                        value={field.value || undefined}
                        onValueChange={field.onChange}
                        className="w-full"
                        placeholder={t('common.pleaseSelect')}
                      />
                    </div>
                  </FormControl>
                </div>
                <FormMessage className="text-end" />
              </FormItem>
            )}
          />
        )}

        <FormSelect
          name="accountGroupId"
          label={t('table.accountGroup')}
          placeholder={t('common.pleaseSelect')}
          showRowValue={false}
          options={dealAccountGroup}
        />

        <FormField
          name="directBroker"
          render={({ field }) => {
            return <SelectUser verticalLabel field={field} title={t('table.directAgent')} />;
          }}
        />
      </RrhForm>
    </RrhDialog>
  );
};
