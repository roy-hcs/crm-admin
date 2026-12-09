import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { useAgentReviewDetail, useAgentReviewVerify } from '@/api/hooks/review/review';
import { useTranslation } from 'react-i18next';
import { RrhCircleLoading } from '@/components/common/RrhCircleLoading';
import { PageInfo } from '@/components/common/PageInfo';
import { AgentReviewDetailRes, AagentVerifyParams } from '@/api/hooks/review';
import { ReviewStepsCard } from '../withdrawal-detail/components/ReviewStepsCard';
import { RrhStepProps } from '@/components/common/RrhStep';
import { toast } from 'sonner';
import { useGlobalLoading } from '@/contexts/loading';
import { AgentKyc } from './components/AgentKyc';
import { CheckInfoCard } from '@/components/common/CheckInfoCard';
import { useTabBackNavigation } from '@/hooks/useTabBackNavigation';
import { useTabActions } from '@/hooks/useTabActions';
import { RrhButton } from '@/components/common/RrhButton';
import { RrhDialog } from '@/components/common/RrhDialog';
import { BlacklistHitBanner } from '@/components/common/BlacklistHitBanner';
import { BlacklistWarnConfirmDialog } from '@/components/common/BlacklistWarnConfirmDialog';
import { API_CODE_WARN } from '@/api/client';
import { useState } from 'react';
import { KycInfoPage } from '../account-opening-detail/kyc-info/KycInfoPage';
import { Customer } from '../account-opening-detail/components/Customer';
import { RrhForm } from '@/components/form/RrhForm';

export type FormValue = {
  id: string;
  status: string;
  remark: string;
  verifyStep: string;
};

export const AgentDetailPage = () => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const back = useTabBackNavigation('/review/account-opening');
  const [searchParams] = useSearchParams();
  const agentId = searchParams.get('id') || '';
  const type = searchParams.get('type');
  const { data: agentRes, isLoading } = useAgentReviewDetail(agentId || '', {
    enabled: !!agentId,
  });
  const { withLoading } = useGlobalLoading();
  const { mutateAsync: check } = useAgentReviewVerify();
  const { openTab } = useTabActions();
  const agentInfo = agentRes?.data as AgentReviewDetailRes['data'];
  // 命中黑名单（code=301 WARN）暂存的确认信息与原审核参数，确认后携带 ignoreBlacklistCheck 重试
  const [blacklistWarn, setBlacklistWarn] = useState<{
    message: string;
    params: AagentVerifyParams | null;
  }>({ message: '', params: null });
  const verifyStep = agentInfo?.detail?.verifyStep || '';
  const form = useForm<FormValue>({
    defaultValues: {
      id: '',
      status: '1',
      remark: '',
      verifyStep: '',
    },
  });

  const reviewSteps = [
    {
      label: agentInfo?.detail.createTime,
      content: agentInfo?.detail.userName + t('review.submitForReview'),
      status: 'complete',
    },
    ...(agentInfo?.verifyLogs.map(log => {
      const isPass = log.verifyStatus === 1;
      return {
        label: log.verifyTime,
        content: log.userName + (isPass ? t('review.reviewPass') : t('review.reviewReject')),
        status: isPass ? 'complete' : 'error',
      };
    }) || []),
  ] as RrhStepProps['steps'];

  const submitVerify = async (params: AagentVerifyParams) => {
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
    const params = {
      id: agentId,
      verifyStatus: data.status,
      remark: data.remark,
      verifyStep: String(verifyStep),
    };
    await submitVerify(params);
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

  const handleViewUser = () => {
    // 查看用户详情
    setOpen(true);
  };

  if (isLoading) {
    return (
      <div className="h-100">
        <RrhCircleLoading />;
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        <PageInfo wrapperCls="py-3" title={t('reviewAgent.reviewAgentDetail')} />
        {agentInfo?.detail?.applySource === 1 && agentInfo?.detail?.userId && (
          <RrhButton onClick={handleViewUser}>{t('reviewAgent.viewCrmUserDetail')}</RrhButton>
        )}
      </div>
      <RrhForm form={form} onSubmit={form.handleSubmit(onSubmit)}>
        <BlacklistHitBanner hits={agentInfo?.blacklistHits} onOpenBlacklist={openBlacklistPage} />
        <div className="relative flex flex-col gap-3 md:flex-row md:gap-8">
          <div className="flex-1 gap-3 overflow-auto">
            <AgentKyc detail={agentInfo} />
          </div>
          <div className="relative md:w-93.5">
            <div className="sticky -top-6 flex flex-col gap-3 md:gap-6">
              <div>
                <ReviewStepsCard reviewSteps={reviewSteps} />
              </div>
              {type === 'audit' && (
                <CheckInfoCard back={back} roleName={agentInfo?.reviewer?.roleName || ''} />
              )}
            </div>
          </div>
        </div>
      </RrhForm>
      <RrhDialog
        title={t('reviewAgent.viewCrmUserDetail')}
        open={open}
        onOpenChange={setOpen}
        onCancel={() => setOpen(false)}
        onConfirm={() => setOpen(false)}
        variant="large"
        type="view"
      >
        <KycInfoPage id={agentInfo?.detail?.userId || ''} />
        <Customer id={agentInfo?.detail?.userId || ''} />
      </RrhDialog>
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
