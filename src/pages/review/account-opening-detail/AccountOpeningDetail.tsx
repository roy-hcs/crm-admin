import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { useAccountOpeningDetail, useAccountOpeningVerify } from '@/api/hooks/review/review';
import { useTranslation } from 'react-i18next';
import { RrhCircleLoading } from '@/components/common/RrhCircleLoading';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageInfo } from '@/components/common/PageInfo';
import { ReviewInfo } from './components/ReviewInfo';
import { AccountOpenVerifyParams, OpenReviewDetailRes } from '@/api/hooks/review';
import { Customer } from './components/Customer';
import { AccountOverviewPage } from './account-overview/AccountOverviewPage';
import { ReviewStepsCard } from '../withdrawal-detail/components/ReviewStepsCard';
import { RrhStepProps } from '@/components/common/RrhStep';
import { KycInfoPage } from './kyc-info/KycInfoPage';
import { toast } from 'sonner';
import { useGlobalLoading } from '@/contexts/loading';
import { CheckInfoCard } from '@/components/common/CheckInfoCard';
import { useTabBackNavigation } from '@/hooks/useTabBackNavigation';
import { useTabActions } from '@/hooks/useTabActions';
import { BlacklistHitBanner } from '@/components/common/BlacklistHitBanner';
import { BlacklistWarnConfirmDialog } from '@/components/common/BlacklistWarnConfirmDialog';
import { API_CODE_WARN } from '@/api/client';
import { useState } from 'react';
import { RrhForm } from '@/components/form/RrhForm';

export type FormValue = AccountOpenVerifyParams;

export const AccountOpeningDetailPage = () => {
  const { t } = useTranslation();
  const back = useTabBackNavigation('/review/account-opening');
  const [searchParams] = useSearchParams();
  const openId = searchParams.get('id');
  const type = searchParams.get('type');
  const { data: openRes, isLoading } = useAccountOpeningDetail(openId || '', {
    enabled: !!openId,
  });
  const { withLoading } = useGlobalLoading();
  const { mutateAsync: check } = useAccountOpeningVerify();
  const { openTab } = useTabActions();
  const openInfo = openRes?.data as OpenReviewDetailRes['data'];
  // 命中黑名单（code=301 WARN）暂存的确认信息与原审核参数，确认后携带 ignoreBlacklistCheck 重试
  const [blacklistWarn, setBlacklistWarn] = useState<{
    message: string;
    params: AccountOpenVerifyParams | null;
  }>({ message: '', params: null });
  const userId = openInfo?.crmUser?.id || '';
  const reviewTabs = [
    'tradingRebateReview.reviewInfo',
    'accountOpening.accountOverview',
    'accountOpening.KYCInfo',
  ];
  const form = useForm<FormValue>({
    defaultValues: {
      id: '',
      status: '',
      remark: '',
      accountName: '',
      lever: '',
      mtGroup: '',
      credit: '',
      initialAmount: '',
      account: '',
      accountGroupId: '',
      sendPasswordOnly: '',
      directBroker: '',
      verifyStep: '',
    },
  });

  const reviewSteps = [
    {
      label: openInfo?.detail.subTime,
      content: openInfo?.detail.userName + t('review.submitForReview'),
      status: 'complete',
    },
    ...(openInfo?.verifyLogs.map(log => {
      const isPass = log.verifyStatus === 1;
      return {
        label: log.verifyTime,
        content: log.userName + (isPass ? t('review.reviewPass') : t('review.reviewReject')),
        status: isPass ? 'complete' : 'error',
      };
    }) || []),
  ] as RrhStepProps['steps'];

  if (isLoading) {
    return (
      <div className="h-100">
        <RrhCircleLoading />;
      </div>
    );
  }

  const submitVerify = async (params: AccountOpenVerifyParams) => {
    await withLoading(async () => {
      try {
        const res = await check(params);
        if (res.code === 0) {
          toast.success(t('common.success'));
          back();
        } else if (res.code === API_CODE_WARN) {
          // 命中黑名单软提示：服务端未修改审核状态，弹确认框，确认后携带 ignoreBlacklistCheck 重试
          setBlacklistWarn({ message: res.msg, params });
        } else {
          toast.error(res.msg);
        }
      } catch {
        toast.error(t('common.AnErrorOccurred'));
      }
    });
  };

  const onSubmit = async (data: FormValue) => {
    await submitVerify({ ...data });
  };

  const onBlacklistConfirm = async () => {
    const { params } = blacklistWarn;
    if (!params) return;
    await submitVerify({ ...params, ignoreBlacklistCheck: true });
    setBlacklistWarn({ message: '', params: null });
  };

  // 命中来源为"黑名单列表"时的跳转入口（黑名单管理页随 fe-n-05 落地后即生效）
  const openBlacklistPage = () => {
    openTab({
      key: '/system/blacklist',
      title: t('blacklistHit.listPageTitle'),
      path: '/system/blacklist',
    });
  };

  return (
    <div>
      <PageInfo wrapperCls="py-3" title={t('accountOpening.accountOpeningReviewDetail')} />
      <RrhForm form={form} onSubmit={form.handleSubmit(onSubmit)}>
        <BlacklistHitBanner hits={openInfo?.blacklistHits} onOpenBlacklist={openBlacklistPage} />
        <div className="relative flex flex-col gap-3 md:flex-row md:gap-8">
          <Tabs
            defaultValue="tradingRebateReview.reviewInfo"
            className="flex-1 gap-3 overflow-auto"
          >
            <TabsList>
              {reviewTabs.map(tab => (
                <TabsTrigger key={tab} value={tab}>
                  {t(tab)}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="tradingRebateReview.reviewInfo">
              <ReviewInfo openInfo={openInfo} form={form} />
            </TabsContent>
            <TabsContent value="accountOpening.accountOverview">
              <AccountOverviewPage id={userId} />
            </TabsContent>
            <TabsContent value="accountOpening.KYCInfo">
              <KycInfoPage id={userId} />
            </TabsContent>
          </Tabs>

          <div className="relative md:mt-12 md:w-93.5">
            <div>
              <Customer id={userId} />
            </div>
            <div className="sticky -top-6 flex flex-col gap-3 md:gap-6">
              <div className="mt-6">
                <ReviewStepsCard reviewSteps={reviewSteps} />
              </div>
              {type === 'audit' && <CheckInfoCard back={back} remarkMaxLength={1200} />}
            </div>
          </div>
        </div>
      </RrhForm>
      <BlacklistWarnConfirmDialog
        open={!!blacklistWarn.params}
        onOpenChange={dialogOpen => {
          if (!dialogOpen) {
            setBlacklistWarn({ message: '', params: null });
          }
        }}
        message={blacklistWarn.message}
        onConfirm={onBlacklistConfirm}
      />
    </div>
  );
};
