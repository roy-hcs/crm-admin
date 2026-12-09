import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { WithdrawalInfoCard } from './components/WithdrawalInfoCard';
import { useWithdrawalReviewDetail, useWithdrawalVerify } from '@/api/hooks/review/review';
import { useTranslation } from 'react-i18next';
import { RrhStepProps } from '@/components/common/RrhStep';
import { RrhCircleLoading } from '@/components/common/RrhCircleLoading';
import { ReviewInfoCard } from './components/ReviewInfoCard';
import { useEffect, useState } from 'react';
import { ReviewStepsCard } from './components/ReviewStepsCard';
import { PersonalInfoCard } from './components/PersonalInfoCard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DepositRecordPage } from './components/DepositRecordPage';
import { WithdrawalRecordPage } from './components/WithdrawalRecordPage';
import { PageInfo } from '@/components/common/PageInfo';
import { RrhButton } from '@/components/common/RrhButton';
import { HasPerm } from '@/components/common/HasPerm';
import { RrhForm } from '@/components/form/RrhForm';
import { RiskControlTab } from './components/risk-control/RiskControlTab';
import { IpWarningBanner } from './components/IpWarningBanner';
import { CancelWithdrawOrderDialog } from './components/CancelWithdrawOrderDialog';
import { WithdrawalTimelineCard } from './components/WithdrawalTimelineCard';
import { CrmAccountActivityListPage } from '@/pages/account/crm-accounts-detail/pages/CrmAccountActivityListPage';
import { BlacklistHitBanner } from '@/components/common/BlacklistHitBanner';
import { BlacklistWarnConfirmDialog } from '@/components/common/BlacklistWarnConfirmDialog';
import { API_CODE_WARN } from '@/api/client';
import { WithdrawalVerifyParams } from '@/api/hooks/review';
import { useTabActions } from '@/hooks/useTabActions';
import { useTabBackNavigation } from '@/hooks/useTabBackNavigation';
import { toast } from 'sonner';
import { ManualDistributionDialog } from './components/manual-distribution/ManualDistributionDialog';

export type WithdrawalFormData = {
  withdrawAmount: string;
  expectWithdraw: string;
  commission: string;
  reduceFee: string;
  actualFee: string;
  reduceFeeCurrency: string;
  rate: string;
  amountOfReceipt: string;
  paymentCurrency: string;
  payee: string;
  withdrawAccount: string;
  withdrawAddress: string;
  withdrawBank: string;
  withdrawBankAddress: string;
  swiftCode: string;
  dealTicket: string;
  accountHolderName: string;
  accountHolderBank: string;
  IFSCCode: string;
  BSBCode: string;
  branchName: string;
  bankCardNumber: string;
  reviewStatus: string;
  reviewRemarks: string;
};

export const ReviewWithdrawalDetailPage = () => {
  const [searchParams] = useSearchParams();
  const { t } = useTranslation();
  const [riskControlExpanded, setRiskControlExpanded] = useState(false);
  const back = useTabBackNavigation('/review/withdrawal');
  const { openTab } = useTabActions();
  const [distributionOpen, setDistributionOpen] = useState(false);
  const withdrawalId = searchParams.get('id');
  const {
    data: withdrawalRes,
    isLoading,
    refetch: refetchWithdrawalDetail,
  } = useWithdrawalReviewDetail(searchParams.get('id') || '', {
    enabled: !!withdrawalId,
  });
  const withdrawalInfo = withdrawalRes?.data?.detail;
  const isAudit = searchParams.get('type') === 'audit' || withdrawalInfo?.status === 2;
  const { mutateAsync: withdrawalVerify, isPending } = useWithdrawalVerify();
  // 命中黑名单（code=301 WARN）暂存的确认信息与原审核参数，确认后携带 ignoreBlacklistCheck 重试
  const [blacklistWarn, setBlacklistWarn] = useState<{
    message: string;
    params: WithdrawalVerifyParams | null;
  }>({ message: '', params: null });
  const reviewTabs = [
    { value: 'withdrawalInfo', label: t('review.withdrawalInfo') },
    { value: 'depositRecord', label: t('review.depositRecord') },
    { value: 'withdrawalRecord', label: t('review.withdrawalRecord') },
    { value: 'accountActivity', label: t('CRMAccountPage.accountActivity') },
    { value: 'riskControl', label: t('riskControlPage.tabTitle') },
  ];
  const form = useForm<WithdrawalFormData>({
    defaultValues: {
      withdrawAmount: '',
      expectWithdraw: '',
      commission: '',
      reduceFee: '',
      actualFee: '',
      reduceFeeCurrency: '',
      rate: '',
      amountOfReceipt: '',
      paymentCurrency: '',
      payee: '',
      withdrawAccount: '',
      withdrawAddress: '',
      withdrawBank: '',
      withdrawBankAddress: '',
      swiftCode: '',
      dealTicket: '',
      accountHolderName: '',
      accountHolderBank: '',
      IFSCCode: '',
      BSBCode: '',
      branchName: '',
      bankCardNumber: '',
      reviewStatus: '',
      reviewRemarks: '',
    },
  });
  useEffect(() => {
    if (withdrawalInfo) {
      form.reset({
        withdrawAmount: withdrawalInfo.withdraw,
        expectWithdraw: '',
        commission: withdrawalInfo.fee,
        reduceFee: withdrawalInfo.reduceFee != null ? String(withdrawalInfo.reduceFee) : '',
        actualFee: withdrawalInfo.actualFee != null ? String(withdrawalInfo.actualFee) : '',
        reduceFeeCurrency: withdrawalInfo.reduceFeeCurrency || withdrawalInfo.feeCurrency || '',
        rate: withdrawalInfo.rate?.toString(),
        amountOfReceipt: withdrawalInfo.factWithdraw || '',
        paymentCurrency: withdrawalInfo.targetCurrency,
        payee: withdrawalInfo.withdrawUser || '',
        withdrawAccount: withdrawalInfo.withdrawAccount || '',
        withdrawAddress: withdrawalInfo.withdrawAddress || '',
        withdrawBank: withdrawalInfo.withdrawBank || '',
        withdrawBankAddress: withdrawalInfo.withdrawBankAddress || '',
        swiftCode: withdrawalInfo.swift || '',
        dealTicket: withdrawalInfo.dealTicket || '',
        accountHolderName: withdrawalInfo.accountName || '',
        accountHolderBank: withdrawalInfo.accountBank || '',
        IFSCCode: withdrawalInfo.ifscCode || '',
        BSBCode: withdrawalInfo.bsbCode || '',
        bankCardNumber: withdrawalInfo.cardNo || '',
        branchName: withdrawalInfo.branchBank || '',
        reviewStatus: '1',
        reviewRemarks: '',
      });
    }
  }, [form, withdrawalInfo]);
  if (isLoading) {
    return (
      <div className="h-100">
        <RrhCircleLoading />
      </div>
    );
  }

  if (!withdrawalId || !withdrawalInfo) {
    return <div></div>;
  }
  const withdrawalData = withdrawalRes.data;
  const reviewSteps = [
    {
      label: withdrawalData.subTime,
      content:
        withdrawalData.detail.userLastName +
        ' ' +
        withdrawalData.detail.userName +
        t('review.submitForReview'),
      status: 'complete',
    },
    ...withdrawalData.verifyLogs.map(log => {
      const isPass = log.verifyStatus === 1;
      return {
        label: log.verifyTime,
        content:
          log.userLastName +
          ' ' +
          log.userName +
          (isPass ? t('review.reviewPass') : t('review.reviewReject')),
        status: isPass ? 'complete' : 'error',
      };
    }),
  ] as RrhStepProps['steps'];
  const submitVerify = async (params: WithdrawalVerifyParams) => {
    try {
      const res = await withdrawalVerify(params);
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
  };

  const onSubmit = (val: WithdrawalFormData) => {
    if (isPending) return;
    // 与旧页面 saveFeeEdit 一致：手续费不能为负，且不能大于等于出金金额
    const feeNum = Number(val.commission);
    if (!Number.isFinite(feeNum) || feeNum < 0) {
      toast.error(t('manualDistribution.feeInvalid'));
      return;
    }
    const principal =
      withdrawalInfo.feeCurrency === withdrawalInfo.targetCurrency
        ? Number(val.expectWithdraw || withdrawalInfo.expectWithdraw)
        : Number(val.withdrawAmount);
    if (Number.isFinite(principal) && feeNum >= principal) {
      toast.error(t('manualDistribution.feeExceedsPrincipal'));
      return;
    }
    const params = {
      id: withdrawalId,
      status: val.reviewStatus,
      remark: val.reviewRemarks,
      withdraw: val.withdrawAmount,
      fee: val.commission,
      reduceFee: val.reduceFee,
      actualFee: val.actualFee,
      reduceFeeCurrency: val.reduceFeeCurrency,
      expectWithdraw: val.expectWithdraw,
      // 注意精度取舍truncateDecimal(factWithdraw, factWithdrawScale)
      factWithdraw: val.amountOfReceipt,
      rate: val.rate,
      targetCurrency: withdrawalInfo.targetCurrency,
      withdrawUser: val.payee,
      withdrawAddress: val.withdrawAddress,
      withdrawAccount: val.withdrawAccount,
      withdrawBank: val.withdrawBank,
      swift: val.swiftCode,
      withdrawBankAddress: val.withdrawBankAddress,
      accountName: val.accountHolderName,
      accountBank: val.accountHolderBank,
      cardNo: val.bankCardNumber,
      branchBank: val.branchName,
      verifyStep: withdrawalInfo.verifyStep,
      ifscCode: val.IFSCCode,
      bsbCode: val.BSBCode,
      orderComment: withdrawalInfo.orderComment,
    };
    void submitVerify(params);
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
      <PageInfo wrapperCls="py-3" title={t('review.withdrawalReviewDetail')} />
      <RrhForm form={form} onSubmit={form.handleSubmit(onSubmit)}>
        <BlacklistHitBanner
          hits={withdrawalData.blacklistHits}
          onOpenBlacklist={openBlacklistPage}
        />
        {withdrawalData.ipWarningShow && (
          <IpWarningBanner
            withdrawalId={withdrawalId}
            ip={withdrawalData.ipWarningIp}
            count={withdrawalData.ipWarningCount}
          />
        )}
        <div className="relative flex flex-col gap-3 md:flex-row md:gap-8">
          <Tabs
            defaultValue="withdrawalInfo"
            className="flex-1 gap-3 overflow-auto"
            onValueChange={value => {
              if (value !== 'riskControl') {
                setRiskControlExpanded(false);
              }
            }}
          >
            <TabsList>
              {reviewTabs.map(tab => (
                <TabsTrigger key={tab.value} value={tab.value}>
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="withdrawalInfo">
              <WithdrawalInfoCard withdrawData={withdrawalData} isAudit={isAudit} form={form} />
            </TabsContent>
            <TabsContent className="grow-0" value="depositRecord">
              <DepositRecordPage userId={withdrawalInfo.userId} />
            </TabsContent>
            <TabsContent value="withdrawalRecord">
              <WithdrawalRecordPage userId={withdrawalInfo.userId} />
            </TabsContent>
            <TabsContent value="accountActivity">
              <CrmAccountActivityListPage
                userId={withdrawalInfo.userId}
                showOperation={false}
                columnStorageKey="withdraw-account-activity-table"
              />
            </TabsContent>
            <TabsContent value="riskControl">
              <RiskControlTab
                userId={withdrawalInfo.userId}
                login={withdrawalInfo.login}
                serverId={withdrawalInfo.serverId}
                walletCurrency={withdrawalData.walletCurrency}
                onExpandedChange={setRiskControlExpanded}
              />
            </TabsContent>
          </Tabs>

          {!riskControlExpanded && (
            <div className="relative md:mt-12 md:w-76">
              <PersonalInfoCard
                withdrawalInfo={withdrawalInfo}
                roleName={withdrawalData.roleName}
                lastLoginTime={withdrawalData.tLastLogin}
              />
              <WithdrawalTimelineCard
                withdrawalId={withdrawalId}
                customerName={withdrawalInfo.userLastName + ' ' + (withdrawalInfo.userName ?? '')}
              />
              <div className="sticky -top-6 flex flex-col gap-3 md:gap-6">
                <ReviewStepsCard reviewSteps={reviewSteps} />
                {(withdrawalInfo.status === 1 || withdrawalInfo.status === 4) && (
                  <CancelWithdrawOrderDialog withdrawalId={withdrawalId} />
                )}
                {/* 旧页面操作区在 status 1/3/4 展示（status=3 支付失败也允许重新执行） */}
                {[1, 3, 4].includes(withdrawalInfo.status) && (
                  <HasPerm perms="system:crmWithdrawVerify:execute">
                    <RrhButton className="w-full" onClick={() => setDistributionOpen(true)}>
                      {t('manualDistribution.title')}
                    </RrhButton>
                  </HasPerm>
                )}
                {isAudit && (
                  <ReviewInfoCard
                    withdrawalInfo={withdrawalInfo}
                    reviewer={withdrawalData.reviewer}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </RrhForm>
      <ManualDistributionDialog
        open={distributionOpen}
        onOpenChange={setDistributionOpen}
        detail={withdrawalInfo}
        onSuccess={() => void refetchWithdrawalDetail()}
      />
      <BlacklistWarnConfirmDialog
        open={!!blacklistWarn.params}
        onOpenChange={open => {
          if (!open) {
            setBlacklistWarn({ message: '', params: null });
          }
        }}
        message={blacklistWarn.message}
        loading={isPending}
        onConfirm={onBlacklistConfirm}
      />
    </div>
  );
};
