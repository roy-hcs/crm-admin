import { useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import * as z from 'zod';

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { FormHiddenInput } from './form/FormHiddenInput';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CountryCode } from './common/CountryCode';
import { Eye, EyeClosed } from 'lucide-react';
import AES from 'crypto-js/aes';
import Utf8 from 'crypto-js/enc-utf8';
import ECB from 'crypto-js/mode-ecb';
import Pkcs7 from 'crypto-js/pad-pkcs7';
import md5 from 'blueimp-md5';
import Hex from 'crypto-js/enc-hex';
import { useLogin, useLoginConfig } from '@/api/hooks/users/users';
import { TFunction } from 'i18next';
import { RrhButton } from './common/RrhButton';
import { useUserStore } from '@/store/userStore';
import { fetchAdminInfo, REQ4_READY } from '@/api/hooks/permissions';
import { useQueryClient } from '@tanstack/react-query';
import { apiGetCustom } from '@/api/client';
import { UserInfoRes } from '@/api/hooks/system/types';
import { RrhForm } from '@/components/form/RrhForm';

const emailSchema = (t: TFunction<'translation', undefined>) => {
  return z.object({
    username: z
      .string()
      .min(1, t('rules.required', { field: t('loginPage.email') }))
      .email(t('rules.pattern', { field: t('loginPage.email') })),
    password: z.string().min(1, t('rules.required', { field: t('loginPage.password') })),
    rememberMe: z.boolean(),
    type: z.number().min(1, 'type is required'),
  });
};

const phoneSchema = (t: TFunction<'translation', undefined>) => {
  return z.object({
    username: z.string().min(1, t('rules.required', { field: t('loginPage.mobile') })),
    password: z.string().min(1, t('rules.required', { field: t('loginPage.password') })),
    rememberMe: z.boolean(),
    type: z.number().min(1, t('rules.required', { field: 'type' })),
  });
};

type LoginFormValues = {
  username: string;
  password: string;
  rememberMe: boolean;
  type: number;
};

export const LoginForm = ({
  loginType,
  setLoginType,
}: {
  loginType: 1 | 2;
  setLoginType: (type: 1 | 2) => void;
}) => {
  const [countryCode, setCountryCode] = useState('+86');
  const [showPWD, setShowPWD] = useState(false);
  const [secretKey, setSecretKey] = useState<string>('');
  const navigate = useNavigate();
  const loginMutation = useLogin();
  const { data: loginConfig } = useLoginConfig();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { setUser, setPermissions } = useUserStore();

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginType === 2 ? emailSchema(t) : phoneSchema(t)),
    defaultValues: {
      username: '',
      password: '',
      rememberMe: false,
      type: loginType,
    },
  });

  useEffect(() => {
    form.setValue('type', loginType);
  }, [loginType, form]);

  useEffect(() => {
    if (loginConfig?.code === 0) {
      setSecretKey(loginConfig.data || '');
    }
  }, [loginConfig]);

  const encryptPassword = useCallback((password: string, secretKey: string): string => {
    const passwordMd5 = md5(password.trim());
    const key = Utf8.parse(secretKey);
    const source = Utf8.parse(passwordMd5);
    const encrypted = AES.encrypt(source, key, {
      mode: ECB,
      padding: Pkcs7,
    });
    return Hex.stringify(encrypted.ciphertext);
  }, []);

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const submittedValues = { ...values };
      if (loginType === 1) {
        submittedValues.username = `${countryCode} ${values.username}`;
      }
      submittedValues.password = encryptPassword(values.password, secretKey);
      // submittedValues.googleCode = '';

      const res = await loginMutation.mutateAsync(submittedValues);
      if (res.code === 0 && res.data) {
        const userId = res.data?.userId;
        localStorage.setItem('publicKey', res.data?.pubKey);

        try {
          const userInfoData = await queryClient.fetchQuery({
            queryKey: ['GetUserInfo', userId],
            queryFn: () => apiGetCustom<UserInfoRes>('/system/user/profile/getUserInfo'),
            staleTime: 0,
            gcTime: 0,
          });

          if (userInfoData?.user) {
            setUser(userInfoData.user);
            if (REQ4_READY) {
              // P3c REQ-4：/system/user/getInfo 落地后自动接线；失败不阻塞登录，
              // permissions 保持 null（门控关闭态，见 useHasPerm）
              fetchAdminInfo()
                .then(info => setPermissions(info.permissions ?? []))
                .catch(error => console.error('Failed to fetch permissions:', error));
            }
          }

          navigate('/');
        } catch (userInfoError) {
          console.error('Failed to fetch user info:', userInfoError);
          toast.error(t('loginPage.LoginFailedPleaseTryAgainLater'));
        }
      } else {
        toast.error(res.msg || t('loginPage.LoginFailedPleaseTryAgainLater'));
      }
    } catch (error) {
      toast.error(t('loginPage.LoginFailedPleaseTryAgainLater'));
      console.error('Login failed:', error);
    }
  };

  return (
    <div>
      <RrhForm form={form} onSubmit={form.handleSubmit(onSubmit)}>
        <FormField
          control={form.control}
          name="username"
          render={({ field }) => (
            <FormItem className="mb-4">
              <FormLabel className="capitalize">
                {loginType === 1 ? t('loginPage.mobile') : t('loginPage.email')}
              </FormLabel>
              <FormControl>
                {loginType === 1 ? (
                  <div className="relative">
                    <Input
                      placeholder={t('loginPage.EnterYourCellphone')}
                      {...field}
                      className="flex-1"
                    />
                    <CountryCode
                      value={countryCode}
                      onValueChange={setCountryCode}
                      disabled={loginMutation.isPending}
                      className="absolute top-1/2 right-0 w-[85px] -translate-y-1/2 border-none shadow-none"
                    />
                  </div>
                ) : (
                  <Input
                    placeholder={t('loginPage.EnterYourUserName')}
                    {...field}
                    autoComplete="username"
                  />
                )}
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem className="mb-4">
              <div className="flex justify-between">
                <FormLabel className="capitalize">{t('loginPage.password')}</FormLabel>
                <button type="button" className="cursor-pointer text-sm">
                  {t('loginPage.forgetPWD')}
                </button>
              </div>
              <FormControl>
                <div className="relative">
                  <Input
                    type={showPWD ? 'text' : 'password'}
                    placeholder={t('loginPage.EnterYourPassword')}
                    {...field}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer"
                    onClick={() => setShowPWD(!showPWD)}
                  >
                    {showPWD ? <Eye className="size-4" /> : <EyeClosed className="size-4" />}
                  </button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="rememberMe"
          render={({ field }) => (
            <FormItem className="mb-4 flex flex-row items-start space-y-0 space-x-3">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={checked => field.onChange(checked === true)}
                />
              </FormControl>
              <div className="space-y-1 leading-none">
                <FormLabel>{t('loginPage.RememberMe')}</FormLabel>
              </div>
            </FormItem>
          )}
        />
        <FormHiddenInput name="type" value={loginType} control={form.control} />

        <RrhButton
          type="submit"
          className="mb-3 w-full cursor-pointer"
          disabled={loginMutation.isPending}
        >
          {loginMutation.isPending ? t('loginPage.logging') : t('loginPage.login')}
        </RrhButton>
        <RrhButton
          variant="outline"
          type="button"
          className="w-full cursor-pointer capitalize"
          disabled={loginMutation.isPending}
          onClick={() => setLoginType(loginType === 1 ? 2 : 1)}
        >
          {t('loginPage.LoginWith', {
            method: loginType === 1 ? t('loginPage.email') : t('loginPage.mobile'),
          })}
        </RrhButton>

        {loginMutation.isError && (
          <div className="mt-2 text-red-500">
            {t('loginPage.loginFailed')} {String(loginMutation.error)}
          </div>
        )}
      </RrhForm>
    </div>
  );
};
