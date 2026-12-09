import { KycStatus } from '@/components/common/RrhKycStatus';
import { BasicParams, BasicRes, BaseEntity } from '../../types';
import { CrmUserItem, DealAccountGroup } from '../account';
import { OperationsLogsItem } from '../monitor/type';

// Re-export shared types for backward compatibility
export type { BasicParams, BasicRes, BaseEntity };

export type AgentApplyItem = BaseEntity & {
  id: string;
  lastName: string;
  name: string;
  mzone: string;
  mobile: string;
  email: string;
  pwd: string;
  salt: string;
  certiricateType: string | null;
  certiricateNo: string | null;
  certiricateFront: string | null;
  certiricateBack: string | null;
  havingAgent: number;
  verifyStatus: number;
  applySource: number;
  inviter: string;
  spreadLinkCodeId: string;
  userId: string | null;
  showId: string | null;
  verifyTime: string | null;
  verifyUser: string | null;
  inviterName: string | null;
  verifyStep: number;
  verifyUserName: string | null;
  language: string;
  identityInfo: string;
  defaultRole: string;
  columns: string | null;
  userName: string;
  vuserName: string;
};

export type AgentApplyListRes = BasicRes<AgentApplyItem>;

export type AgentApplyListParams = BasicParams & {
  name?: string;
  mobile?: string | number;
  email?: string;
  verifyStatus?: number | string;
  applySource?: number | string;
  verifyUserName?: string;
  params: {
    beginTime?: string;
    endTime?: string;
  };
};

export type RebateCommissionItem = BaseEntity & {
  id: string;
  userId: string;
  orderId: string;
  mtOrder: string;
  serverName: string;
  serverId: string;
  serverType: string;
  taderType: string | null;
  lastName: string;
  name: string;
  showId: string;
  rebateTotalAmt: string;
  rebateFixedAmt: string;
  rebatePointsAmt: string;
  rebateTime: string;
  rebateStatus: string;
  trderAccount: string;
  trderCount: string;
  amtUnit: string;
  verifyId: string | null;
  traderTime: string;
  traderTimeStr: string;
  verifyTime: string | null;
  rebateTraderId: string;
  rebateCommissionId: string;
  rebateType: string;
  rebateTraderRuleId: string;
  commissionBase: string;
  accountGroupList: string | null;
  model: number;
  rebateAccountType: string | null;
  rebateAccount: string | null;
  settleStyle: number;
  ticket: string;
  deal: string;
  login: string;
  symbol: string;
  volume: string;
  userName: string;
  rebateUser: string;
  totalAmtText: string;
  currency: string;
  inMoneyAmt: string;
  percentage: string;
  commission: string;
  rebateTraderName: string;
  verifyName: string;
  rebateAccountName: string | null;
  verifyStep: number;
  verifyUserName: string | null;
  orderComment: string;
};

export type RebateCommissionListRes = BasicRes<RebateCommissionItem>;

export type RebateCommissionListParams = BasicParams & {
  serverId?: string;
  rebateType?: string | number;
  serverGroup?: string;
  serverGroupList?: string;
  mtOrder?: number | string;
  trderAccount?: string;
  rebateStatus?: number | string;
  id?: string | null;
  rebateTraderId?: string | null;
  verifyUserName?: string;
  accountGroupList?: string;
  conditionName?: string;
  taderType?: string;
  params: {
    startTraderTime?: string;
    endTraderTime?: string;
    beginTime?: string;
    endTime?: string;
  };
};

export type RebateCommissionRuleItem = BaseEntity & {
  updateBy: string | null;
  id: string;
  userId: string | null;
  accountId: string | null;
  serialNumber: string;
  ruleName: string;
  hasUsed: string;
  rebateGroupType: string | null;
  mtGroup: string | null;
  settleUnit: string | null;
  highestRebateLevel: string;
  relatedAccountCount: string | null;
  relatedRebateTemplateCount: string | null;
  serverType: string;
  serverName: string | null;
  serverId: string;
  groupTypeId: string | null;
  rebateType: string;
  accountGroups: string | null;
  model: number;
  settleType: string | null;
  commissionSettlementTiming: number;
  suitType: number;
  settleValue: number;
  crmRebateLevels: string | null;
  ruleAndModel: string;
  traderServers: string | null;
  traderLanguages: string | null;
};

export type RebateCommissionListSumItem = {
  totalVolume: string;
  totalList: {
    amtUnit: string;
    commissionBase: string;
    rebateFixedAmt: string;
    rebateTotalAmt: string;
  }[];
};

export type RebateCommissionListSumRes = {
  code: number;
  msg: string;
  data: RebateCommissionListSumItem[];
};

export type InternalTransferListParams = BasicParams & {
  userId?: string;
  status?: number | string;
  verifyUserName?: string;
  dealTicket?: string | number;
  emailOrPhone?: string;
  accounts?: string;
  params: {
    fuzzyStartTime?: string;
    fuzzyEndTime?: string;
    fuzzyOutAccount?: string;
    fuzzyInAccount?: string;
    drirectFlag?: string;
    scopeUserIds?: string;
    scopeSelfIds?: string;
    scopeExcludeIds?: string;
    scopeMode?: string;
    scopeIncludeSelf?: string;
  };
};

export type InternalTransferItem = {
  orderComment: string;
  verifyStep: number;
  verifyUser: string | null;
  remark: string | null;
  verifyTime: string | null;
  outAccount: string;
  type: number;
  vUserName: string | null;
  subTime: string;
  inMoney: number;
  rate: number;
  inAccount: string;
  isNeedDeposit: string | null;
  userLastName: string;
  userShowId: string;
  id: string;
  currencyPair: string;
  inServer: string;
  dealTicket: string | null;
  vUserLastName: string | null;
  verifyUserName: string | null;
  inUnit: string;
  outMoney: number;
  userName: string;
  userId: string;
  outAliasName: string;
  outUnit: string;
  outStatus: number;
  outServer: string;
  inAliasName: string;
  status: number;
};

export type InternalTransferListRes = BasicRes<InternalTransferItem>;

export type WithdrawItem = {
  payTime?: string | null;
  completeTime?: string | null;
  channelName?: string;
  orderComment: string;
  accountMobile: string | null;
  orderId: string | null;
  fee: string;
  verifyStep: number;
  feeCurrency: string;
  verifyUser: string | null;
  verifyTime: string | null;
  vUserName: string | null;
  subTime: string;
  serverId: string;
  cardNo: string;
  operator: string | null;
  accountBank: string;
  balance: number;
  expectWithdraw: number;
  userLastName: string;
  userShowId: string;
  subRemark: string | null;
  id: string;
  swift: string | null;
  operTime: string | null;
  walletId: string | null;
  aliasName: string;
  method: number;
  targetCurrency: string;
  vUserLastName: string | null;
  creditDeducted: number;
  withdrawCurrency: string;
  withdrawBankAddress: string | null;
  roleName: string;
  exceptionFlag: string | null;
  factWithdraw: string | null;
  status: number;
  exceptionRemark: string | null;
  customChannelJson: string | null;
  withdrawBank: string | null;
  /** 电子钱包 id / 名称（后端 verifyDetail 注入，用于通道列表 payType 判定） */
  eWallet?: string | null;
  eWalletName?: string | null;
  accountName: string;
  orderNum: string;
  remark: string | null;
  login: string;
  rate: number;
  withdrawUser: string | null;
  userEmail: string;
  bsbCode: string;
  ifscCode: string;
  channelId: string | null;
  abnCode: string | null;
  branchBank: string;
  currencyPair: string;
  factWithdrawScale: number;
  dealTicket: string;
  verifyUserName: string | null;
  userName: string;
  userId: string;
  withdrawAccount: string | null;
  accountEmail: string | null;
  isWithdraw: number;
  operatorType: string | null;
  withdrawAddress: string | null;
  withdraw: string;
  walletCurrency?: string;
  /** 手续费三列（标准/减免/实际）；后端未返回时渲染 '--' */
  reduceFee?: string | number | null;
  actualFee?: string | number | null;
  reduceFeeCurrency?: string | null;
};

export type WithdrawListRes = BasicRes<WithdrawItem>;

export type WithdrawListParams = BasicParams & {
  userId?: string;
  status?: number | string;
  verifyUserName?: string;
  dealTicket?: string;
  method?: string;
  login?: string;
  orderNum?: string;
  exceptionFlag?: string;
  accounts?: string;
  inviters?: string;
  orderId?: string;
  accountTypes?: string;
  channelIds?: string;
  roleId?: string;
  emailOrPhone?: string;
  params: {
    beginTime?: string;
    endTime?: string;
    outMoneyAccount?: string;
    accounts?: string;
    finishBeginTime?: string;
    finishEndTime?: string;
    userId?: string;
    verifyBeginTime?: string;
    verifyEndTime?: string;
    payBeginTime?: string;
    payEndTime?: string;
  };
};

export type WithdrawListSumRes = {
  code: number;
  msg: string;
  data: {
    currency: string;
    sumFee: string;
    sumWithdraw: string;
    sumFactWithdraw: string;
  }[];
};

export type DepositListParams = BasicParams & {
  userId?: string;
  status?: number | string;
  verifyUserName?: string;
  dealTicket?: string | number;
  method?: string;
  login?: string;
  orderNum?: string;
  orderId?: string;
  channelId?: string;
  depositCurrency?: string;
  accounts?: string;
  roleId?: string;
  emailOrPhone?: string;
  params: {
    beginTime?: string;
    endTime?: string;
    inMoneyAccount?: string;
    accounts?: string;
    finishBeginTime?: string;
    finishEndTime?: string;
    userId?: string;
  };
};

export type DepositListRes = BasicRes<DepositListItem>;

export type DepositListSumRes = {
  code: number;
  msg: string;
  data: {
    currency: string;
    sumDeposit: number;
    sumFee: number;
    type: string;
  }[];
};
export type DepositListItem = {
  factDeposit: number;
  orderComment: string;
  orderId: string | null;
  directBroker: string;
  voucher: string;
  fee: string;
  verifyStep: number;
  feeCurrency: string;
  /** 入金手续费展示币种（旧页面优先于 feeCurrency） */
  commissionCurrency?: string | null;
  orderNum: string;
  verifyUser: string | null;
  remark: string | null;
  verifyTime: string | null;
  login: string;
  vUserName: string | null;
  serverId: string;
  subTime: string;
  receiptAmount: string | null;
  rate: number;
  isNeedDeposit: string | null;
  userLastName: string;
  expectDeposit: number;
  userShowId: string;
  subRemark: string | null;
  id: string;
  depositCurrency: string;
  channelId: string;
  walletId: string | null;
  aliasName: string;
  currencyPair: string;
  method: number;
  receiptCurrency: string | null;
  walletCurrency: string | null;
  dealTicket: string | null;
  vUserLastName: string | null;
  verifyUserName: string | null;
  userName: string;
  userId: string;
  roleName: string;
  depositScale: number;
  deposit: string;
  factDepositScale: number;
  status: number;
  /** 手续费三列（标准/减免/实际）；后端未返回时渲染 '--' */
  reduceFee?: string | number | null;
  actualFee?: string | number | null;
  reduceFeeCurrency?: string | null;
};

export type ThirdPaymentListRes = BasicRes<ThirdPaymentItem>;

export type CurrencyItem = BaseEntity & {
  id: string;
  currencyNameChn: string;
  currencyNameEng: string;
  currencyAbbr: string;
  currencyRemark: string | null;
  status: number;
  isDefault: number;
  currencyType: number;
  decimalPrecision: number;
  sort: string;
  network: string | null;
};

export type OutMoneyMethodListRes = {
  code: number;
  msg: string;
  data: { name: string; id: string }[];
};

export type CurrencyListRes = BasicRes<CurrencyItem>;

export type ThirdPaymentItem = BaseEntity & {
  id: number;
  channelName: string;
  payWay: string | null;
  mchId: string | null;
  apiUrl: string | null;
  enterSecret: string | null;
  backSecret: string | null;
  payType: number;
  currency: string;
  status: boolean;
  sort: number;
  minDeposit: number | null;
  maxDeposit: number;
  commissionMod: number;
  commissionRate: number;
  minCommission: number | null;
  maxCommission: number | null;
  fixCommission: number | null;
  needVerify: number;
  delFlag: boolean;
  payJoinType: number;
  payUrl: string;
  payKey: string;
  inRemark: string;
  amountDigits: number;
  roleIds: string | null;
  inRemarkType: number;
  logo: string;
  digitsCompensate: boolean;
  restrictCurrency: number;
};

// 获取审核设置列表
export type CrmPreferenceListParams = {
  pageSize?: number;
  pageNum?: number;
  orderByColumn?: string;
  isAsc?: 'asc' | 'desc';
};

export type CrmPreferenceItem = {
  createBy: string | null;
  createTime: string | null;
  updateBy: string | null;
  updateTime: string | null;
  remark: string | null;
  params: string | null;
  id: string | null;
  nameText: string | null;
  code: string | null;
  indexReviewCount: number | null;
  val: number | null;
  sort: string | null;
  groupCode: string | null;
};

export type CrmPreferenceListRes = BasicRes<CrmPreferenceItem>;

// 审核-信息审核
export type CrmInfoVerifyListParams = {
  pageSize?: number;
  pageNum?: number;
  orderByColumn?: string;
  isAsc?: string;
  userId?: string;
  infoType?: string;
  status?: string;
  verifyUserName?: string;
  emailOrPhone?: string;
  params: {
    beginTime?: string;
    endTime?: string;
  };
};
export type CrmInfoVerifyItem = {
  id: string | null;
  userId: string | null;
  userName: string | null;
  userLastName: string | null;
  userShowId: string | null;
  infoType: string | null;
  status: string | null;
  subTime: string | null;
  verifyUser: string | null;
  vUserName: string | null;
  vUserLastName: string | null;
  verifyTime: string | null;
  remark: string | null;
  verifyStep: string | null;
  verifyUserName: string | null;
  sumsubId: string | null;
  sumsubName: string | null;
  /** 推荐人姓名（姓+名），后端 CAP-31580 在 list 三处查询里返回 */
  inviterName?: string | null;
  /** 推荐人账户 ID，与 inviterName 同列展示 */
  inviterShowId?: string | null;
  params: string | null;
};

export type CrmInfoVerifyListRes = BasicRes<CrmInfoVerifyItem>;

// 审核-开户审核
export type CrmNewLoginVerifyListParams = {
  pageSize?: number;
  pageNum?: number;
  orderByColumn?: string;
  isAsc?: 'asc' | 'desc' | '';
  userId?: string;
  status?: string;
  source?: string;
  verifyUserName?: string;
  emailOrPhone?: string;
  params: {
    server?: string;
    serverType?: string;
    serverProperty?: string;
    beginTime?: string;
    endTime?: string;
  };
};
export type CrmNewLoginVerifyItem = {
  accountName: string | null;
  directBroker: string | null;
  accountGroupId: string | null;
  verifyStep: string | null;
  verifyUser: string | null;
  remark: string | null;
  language: string | null;
  verifyTime: string | null;
  source: string | null;
  vUserName: string | null;
  serverProperty: 1;
  serverId: string | null;
  subTime: string | null;
  mtGroup: string | null;
  staName: string | null;
  userLastName: string | null;
  userShowId: string | null;
  id: string | null;
  credit: string | null;
  aliasName: string | null;
  vUserLastName: string | null;
  verifyUserName: string | null;
  lever: string | null;
  userName: string | null;
  userId: string | null;
  initialAmount: string | null;
  serverType: string | null;
  aid: string | null;
  account: string | null;
  status: string | null;
};

export type CrmNewLoginVerifyListRes = BasicRes<CrmNewLoginVerifyItem>;

// 审核-绑定审核
export type BindVerifyListParams = {
  pageSize?: number;
  pageNum?: number;
  orderByColumn?: string;
  isAsc?: 'asc' | 'desc' | '';
  userId?: string;
  status?: string;
  login?: string;
  verifyUserName?: string;
  params: {
    server?: string;
    serverProperty?: string;
    beginTime?: string;
    endTime?: string;
  };
};
export type BindVerifyListItem = {
  aliasName: string | null;
  verifyStep: string | null;
  vUserLastName: string | null;
  verifyUserName: string | null;
  verifyUser: string | null;
  remark: string | null;
  verifyTime: string | null;
  login: string | null;
  userName: string | null;
  vUserName: string | null;
  params: string | null;
  userId: string | null;
  serverId: string | null;
  subTime: string | null;
  severProperty: string | null;
  userLastName: string | null;
  userShowId: string | null;
  subRemark: string | null;
  id: string | null;
  status: string | null;
};

export type BindVerifyListRes = BasicRes<BindVerifyListItem>;

// 审核-杠杆审核
export type LeverageVerifyListParams = {
  pageSize?: number;
  pageNum?: number;
  orderByColumn?: string;
  isAsc?: 'asc' | 'desc' | '';
  userId?: string;
  status?: string;
  login?: string;
  verifyUserName?: string;
  params: {
    server?: string;
    beginTime?: string;
    endTime?: string;
  };
};
export type LeverageVerifyListItem = {
  aliasName: string | null;
  verifyStep: string | null;
  vUserLastName: string | null;
  verifyUserName: string | null;
  currentLever: string | null;
  verifyUser: string | null;
  remark: string | null;
  verifyTime: string | null;
  login: string | null;
  userName: string | null;
  vUserName: string | null;
  userId: string | null;
  serverId: string | null;
  subTime: string | null;
  targetLever: string | null;
  userLastName: string | null;
  userShowId: string | null;
  id: string | null;
  status: string | null;
};

export type LeverageVerifyListRes = BasicRes<LeverageVerifyListItem>;
export type ChannelFieldItem = BaseEntity & {
  id: string;
  channelId: string;
  fieldName: string;
  whetherRequired: string | null;
  type: number;
  length: string | null;
  sort: string | null;
  delFlag: string | null;
  showInfo: string | null;
  checkUnique: string | null;
  fieldValue: string;
  channelName: string;
};
export type VerifyLogItem = BaseEntity & {
  id: string;
  businessId: string;
  businessType: number;
  verifyStep: number;
  verifyUser: string;
  verifyStatus: number;
  isDone: boolean;
  userName: string;
  userLastName: string;
  verifyTime: string;
};

export type WithdrawOperationLog = {
  id: string;
  businessId: string;
  businessType: number;
  verifyStep: number;
  verifyUser: string;
  verifyStatus: number | null;
  verifyTime: string;
  remark: string | null;
  userName: string;
  userLastName: string;
  email?: string;
  operIp?: string | null;
  operLocation?: string | null;
};

export type withdrawalDetailItem = WithdrawItem & {
  marginlevel: string;
  marginlevelTime: string;
  marginlevelTip: number;
  minAdvanceScale: number;
  maxAdvanceScale: number;
  clientIp?: string | null;
  mobile?: string | null;
  /** 手续费三列展示开关（后端未返回时默认展示） */
  displayInMoneyFee?: boolean | number | string | null;
  displayOutMoneyFee?: boolean | number | string | null;
  /** 出金记录 + 收款账户区块（CAP-31872，由现有 detail 字段映射） */
  withdrawRecordInfo?: WithdrawRecordInfo | null;
  receiveAccountInfo?: ReceiveAccountInfo | null;
};

/** 出金审核详情「出金记录」区块：累计笔数/金额 + 当前记录归属 */
export type WithdrawRecordInfo = {
  /** 累计出金笔数（按 detail.subTime 所在周期统计，周期由后端定义） */
  totalCount?: string | number | null;
  /** 累计出金金额 */
  totalAmount?: string | number | null;
  /** 币种 */
  currency?: string | null;
  /** 统计周期文案（如「近 7 天」），后端返回或前端按 days 插值 */
  periodLabel?: string | null;
};

/** 出金审核详情「收款账户」区块：与出金方式对应的收款方信息 */
export type ReceiveAccountInfo = {
  accountType?: string | null;
  accountName?: string | null;
  accountNo?: string | null;
  bankName?: string | null;
  branchName?: string | null;
  swiftCode?: string | null;
  currency?: string | null;
  address?: string | null;
  remark?: string | null;
};

export type WithdrawOrderInfo = {
  orderId?: string | null;
  payOrder?: string | null;
  orderStatus?: number | null;
  remark?: string | null;
  channelConfig?: string | null;
  depositAmount?: number | string | null;
  baseCurrency?: string | null;
  receiptAmount?: string | null;
  receiptCurrency?: string | null;
};

/**
 * 审核详情页顶部黑名单命中提示项（后端 matchForDisplay，仅展示不落命中日志）。
 * 口径与审核通过前的黑名单软提示一致。
 */
export type BlacklistHitItem = {
  /** 名单类型编码：1-邮箱;2-国家/地区;3-手机号段;4-IP/CIDR;5-证件号;6-姓名生日;7-银行卡;8-钱包地址 */
  btype: number;
  /** 名单类型名称（后端已按当前语言解析） */
  btypeName: string;
  /** 命中值展示文本（国家/地区解析为名称，其余为原值） */
  hitValue: string;
  /** 命中来源：1-黑名单列表（本租户自主维护）;2-通用黑名单（平台公共库） */
  hitSource: number;
  /** 拦截场景编码（PROXY_APPLICATION/REAL_ACCOUNT_OPEN/WITHDRAW/KYC） */
  sceneCode: string | null;
  /** 加入名单时间（yyyy-MM-dd HH:mm:ss；无法取得时为空） */
  hitTime: string | null;
};

export type IpWarningUserItem = {
  userId: string;
  loginName: string;
  showId: string;
  lastLoginTime: string | null;
  lastLoginTimeStr: string | null;
  totalLoginCount: number;
  lastThreeMonthLoginCount: number;
};

export type IpWarningDetailRes = {
  code: number;
  msg: string;
  data: {
    ipWarningShow: boolean;
    ipWarningIp?: string;
    ipWarningCount?: number;
    ipWarningLocation?: string | null;
    ipWarningUserList?: IpWarningUserItem[];
  };
};

export type WithdrawalReviewDetailRes = {
  code: number;
  msg: string;
  data: {
    accountId: string;
    detail: withdrawalDetailItem;
    /** 黑名单命中提示（仅展示）；无命中/开关关闭时为 null */
    blacklistHits?: BlacklistHitItem[] | null;
    digits: number;
    directBroker: string;
    /** 后端 verifyDetail 返回的最大减免额（减免币种） */
    maxReduceFee?: string | number | null;
    factWithdrawScale: number;
    isPermission: number;
    rateChange: number;
    reviewer: BaseEntity & {
      preferenceId: string;
      remark: string;
      roleId: string;
      roleName: string;
      sort: number;
      userId: string;
      userName: string;
      userLastName: string;
    };
    sysWithdrawChannelLanguages: ChannelFieldItem[];
    roleName: string;
    subTime: string;
    tLastLogin: string;
    userName: string;
    walletCurrency: string;
    verifyLogs: VerifyLogItem[];
    largeWithdrawAmountSingle?: string;
    orderTipSize: string | null;
    orderTipDays: string | null;
    orderTipSum: string | null;
    shortorderTipSum: string | null;
    shortorderTipDays: string | null;
    shortorderTipSize: string | null;
    ipWarningShow?: boolean;
    ipWarningIp?: string;
    ipWarningCount?: number;
    googleCodeEx?: string | null;
    firstCryptoAddress?: string | null;
    order?: WithdrawOrderInfo | null;
  };
};

export type WithdrawalVerifyParams = {
  id: string | null;
  status: string;
  remark: string;
  withdraw: string;
  fee: string;
  expectWithdraw: string;
  factWithdraw: string;
  rate: string;
  targetCurrency: string;
  withdrawUser: string;
  withdrawAddress: string;
  withdrawAccount: string;
  withdrawBank: string;
  swift: string;
  withdrawBankAddress: string;
  accountName: string;
  accountBank: string;
  cardNo: string;
  branchBank: string;
  verifyStep: number;
  ifscCode: string;
  bsbCode: string;
  orderComment: string;
  /** 手续费三列：审核提交回传，服务端按此落库 */
  reduceFee?: string;
  actualFee?: string;
  reduceFeeCurrency?: string;
  /** 黑名单软提示确认后置 true 重试（仅审核通过时服务端校验，拒绝不受影响） */
  ignoreBlacklistCheck?: boolean;
};
export type SumWithdrawalAmountParams = {
  userId: string;
  subTime: string;
  days: string;
};
export type SumWithdrawalAmountRes = {
  size: number;
  sum: number;
  status: number;
}[];

export type DepositDetail = {
  factDeposit: number;
  orderComment: string;
  orderId: string | null;
  voucher: string;
  fee: string;
  /** 手续费三列：减免/实际（后端未返回时渲染 '--'） */
  reduceFee?: string | number | null;
  actualFee?: string | number | null;
  reduceFeeCurrency?: string | null;
  verifyStep: number;
  feeCurrency: string;
  /** 入金手续费展示币种（旧页面优先于 feeCurrency） */
  commissionCurrency?: string | null;
  orderNum: string;
  verifyUser: string | null;
  remark: string | null;
  verifyTime: string | null;
  login: string;
  vUserName: string | null;
  serverId: string;
  subTime: string;
  receiptAmount: string | null;
  rate: number;
  isNeedDeposit: string | null;
  userLastName: string;
  expectDeposit: number;
  userShowId: string | null;
  subRemark: string | null;
  id: string;
  depositCurrency: string;
  channelId: string;
  walletId: string | null;
  aliasName: string;
  currencyPair: string;
  method: string;
  receiptCurrency: string | null;
  walletCurrency: string | null;
  dealTicket: string | null;
  vUserLastName: string | null;
  verifyUserName: string | null;
  feeType: number;
  userName: string;
  userId: string;
  deposit: string;
  channelName: string;
  payOrder?: string | null;
  digits: number;
  status: number;
  /** 手续费三列展示开关（后端未返回时默认展示） */
  displayInMoneyFee?: boolean | number | string | null;
  displayOutMoneyFee?: boolean | number | string | null;
};

export type DepositVerifyParams = {
  id: string;
  status: string;
  remark: string;
  deposit: string;
  fee: string;
  expectDeposit: string;
  factDeposit: string;
  rate: string;
  verifyStep: string;
  isNeedDeposit: string;
  orderComment: string;
  /**
   * 入金审核只回传 reduceFee；CrmDepositVerify 没有 actualFee / reduceFeeCurrency
   * 字段，实际手续费由后端按 fee - reduceFee 计算，前端传了也会被 Spring 丢弃。
   */
  reduceFee?: string;
};

export type DepositReviewDetailRes = {
  code: number;
  msg: string;
  data: {
    accountId: string;
    verifyLogs: VerifyLogItem[];
    directBroker: string;
    walletCurrency: string;
    isPermission: number;
    detail: DepositDetail;
    reviewer: {
      createBy: string | null;
      createTime: string | null;
      updateBy: string | null;
      updateTime: string | null;
      remark: string | null;
      params: object;
      id: string;
      preferenceId: string;
      roleId: string;
      userId: string | null;
      sort: number;
      userName: string | null;
      userLastName: string | null;
      roleName: string;
    };
    roleName: string;
    tLastLogin: string;
    rateChange: number;
    factDepositScale: number;
  };
};

export type LeverageDetail = {
  aliasName: string | null;
  verifyStep: string | null;
  vUserLastName: string | null;
  verifyUserName: string | null;
  currentLever: string | null;
  verifyUser: string | null;
  remark: string | null;
  verifyTime: string | null;
  login: string | null;
  userName: string | null;
  vUserName: string | null;
  userId: string | null;
  serverId: string | null;
  subTime: string | null;
  targetLever: string | null;
  userLastName: string | null;
  userShowId: string | null;
  mtGroup: string | null;
  staName: string | null;
  id: string | null;
  status: number | null;
};

export type BindDetail = {
  aliasName: string | null;
  verifyStep: number | null;
  vUserLastName: string | null;
  verifyUserName: string | null;
  serverName: string | null;
  verifyUser: string | null;
  remark: string | null;
  verifyTime: string | null;
  login: string | null;
  userName: string | null;
  vUserName: string | null;
  serverProperty: string | null;
  userId: string | null;
  serverId: string | null;
  subTime: string | null;
  severProperty: number | null;
  userLastName: string | null;
  serverType: string | null;
  userShowId: string | null;
  subRemark: string | null;
  id: string | null;
  status: number | null;
};

export type LeverageReview = {
  createBy: string | null;
  createTime: string | null;
  updateBy: string | null;
  updateTime: string | null;
  remark: string | null;
  params: Record<string, unknown>;
  id: string | null;
  preferenceId: string | null;
  roleId: string | null;
  userId: string | null;
  sort: number | null;
  userName: string | null;
  userLastName: string | null;
  roleName: string | null;
};

export type LeverageReviewDetailRes = {
  code: number;
  msg: string;
  data: {
    detail: LeverageDetail;
    reviewer: LeverageReview;
    verifyLogs: VerifyLogItem[];
  };
};
export type LeverageVerifyParams = {
  id: string;
  status: string;
  remark: string;
  verifyStep: string;
};

export type BindingReviewDetailRes = {
  code: number;
  msg: string;
  data: {
    detail: BindDetail;
    reviewer: LeverageReview;
    verifyLogs: VerifyLogItem[];
  };
};

export type BindingVerifyParams = {
  id: string;
  status: string;
  remark: string;
  verifyStep: string;
};

export type InternalTransferDetail = {
  orderComment: string | null;
  verifyStep: number;
  verifyUser: string | null;
  marginlevelTip: number;
  remark: string | null;
  verifyTime: string | null;
  outAccount: string;
  type: string | null;
  vUserName: string | null;
  subTime: string;
  inMoney: string;
  maxAdvanceScale: number;
  rate: string | null;
  inAccount: string;
  isNeedDeposit: string | null;
  userLastName: string;
  minAdvanceScale: number;
  userShowId: string;
  id: string;
  marginlevel: number;
  aliasName: string;
  currencyPair: string;
  inServer: string;
  dealTicket: string | null;
  vUserLastName: string | null;
  marginlevelTime: string;
  verifyUserName: string | null;
  inUnit: string;
  outMoney: string;
  userName: string;
  userId: string;
  outAliasName: string;
  outUnit: string;
  outStatus: number;
  outServer: string;
  inAliasName: string;
  status: number;
};

export type InternalTransferReviewDetailRes = {
  code: number;
  data: {
    detail: InternalTransferDetail;
    reviewer: LeverageReview;
    verifyLogs: VerifyLogItem[];
  };
};

export type InternalTransferVerifyParams = {
  id: string;
  status: string;
  remark: string;
  rate: string;
  inMoney: string;
  isNeedDeposit: string;
  orderComment?: string;
  outMoney?: string;
};

export type InternalTransferDealTicketListParams = BasicParams & {
  ticket: string;
};

export type InternalTransferDealTicketItem = {
  id: string;
  dealTicket: string;
  amount: string;
  time: string;
  comment: string;
};

export type InternalTransferDealTicketListRes = BasicRes<InternalTransferDealTicketItem>;

export type rebateCommissionDetail = {
  createBy: string | null;
  createTime: string | null;
  updateBy: string | null;
  updateTime: string | null;
  remark: string | null;
  params: Record<string, unknown>;
  id: string | null;
  userId: string | null;
  orderId: string | null;
  mtOrder: string | null;
  serverName: string | null;
  serverId: string | null;
  serverType: number | null;
  taderType: string | null;
  lastName: string | null;
  name: string | null;
  showId: string | null;
  rebateTotalAmt: string | null;
  rebateFixedAmt: string | null;
  rebatePointsAmt: string | null;
  rebateTime: string | null;
  rebateStatus: number | null;
  trderAccount: string | null;
  trderCount: string | null;
  amtUnit: string | null;
  verifyId: string | null;
  traderTime: string | null;
  traderTimeStr: string | null;
  verifyTime: string | null;
  rebateTraderId: string | null;
  rebateCommissionId: string | null;
  rebateType: number | null;
  rebateTraderRuleId: string | null;
  commissionBase: string | null;
  accountGroupList: string | null;
  model: number | null;
  rebateAccountType: string | null;
  rebateAccount: string | null;
  settleStyle: number | null;
  ticket: string | null;
  deal: string | null;
  login: string | null;
  symbol: string | null;
  volume: string | null;
  userName: string | null;
  rebateUser: string | null;
  totalAmtText: string | null;
  currency: string | null;
  inMoneyAmt: string | null;
  percentage: string | null;
  commission: string | null;
  rebateTraderName: string | null;
  verifyName: string | null;
  rebateAccountName: string | null;
  verifyStep: number | null;
  verifyUserName: string | null;
  orderComment: string | null;
  accountName: string | null;
};

export type RebateReviewDetailRes = {
  code: number;
  msg: string;
  data: {
    detail: rebateCommissionDetail;
    reviewer: LeverageReview;
    verifyLogs: VerifyLogItem[];
  };
};

export type RebateVerifyParams = {
  id: string;
  rebateStatus: string;
  remark: string;
  verifyStep: string;
  isNeedDeposit?: string;
};

export type FeeRebateDetail = rebateCommissionDetail;

export type FeeRebateReviewDetailRes = {
  code: number;
  msg: string;
  data: {
    detail: FeeRebateDetail;
    reviewer: LeverageReview;
    verifyLogs: VerifyLogItem[];
  };
};
export type DepositRebateDetail = rebateCommissionDetail;

export type DepositRebateReviewDetailRes = {
  code: number;
  msg: string;
  data: {
    detail: DepositRebateDetail;
    reviewer: LeverageReview;
    verifyLogs: VerifyLogItem[];
  };
};

export type AccountOpenVerifyParams = {
  id: string;
  status: string;
  remark: string;
  accountName: string;
  lever: string;
  mtGroup: string;
  credit: string;
  initialAmount: string;
  account: string;
  accountGroupId: string;
  sendPasswordOnly: string;
  directBroker: string;
  verifyStep: string;
  /** 黑名单软提示确认后置 true 重试 */
  ignoreBlacklistCheck?: boolean;
};

export type OpenReviewDetail = {
  directBrokerName: string | null;
  accountName: string | null;
  directBroker: string | null;
  accountGroupId: string | null;
  accountGroupName: string | null;
  verifyStep: number | null;
  serverName: string | null;
  verifyUser: string | null;
  remark: string | null;
  language: 'zh-CN';
  verifyTime: string | null;
  source: string | null;
  vUserName: string | null;
  serverProperty: number | null;
  serverId: string | null;
  subTime: string | null;
  mtGroup: string | null;
  staName: string | null;
  userLastName: string | null;
  userShowId: string | null;
  id: string | null;
  credit: number | null;
  sendPasswordOnly: string | null;
  vUserLastName: string | null;
  verifyUserName: string | null;
  lever: string | null;
  userName: string | null;
  userId: string | null;
  allDealAccountGroup: Array<DealAccountGroup>;
  initialAmount: string | null;
  serverType: string | null;
  aid: string | null;
  mtServerGroup: {
    createBy: string | null;
    createTime: string | null;
    updateBy: string | null;
    updateTime: string | null;
    remark: string | null;
    params: Record<string, unknown>;
    id: string | null;
    serverId: string | null;
    groupName: string | null;
    accountStart: number | null;
    accountEnd: number | null;
    maxAccount: number | null;
    sort: number | null;
  };
  account: string | null;
  status: string | null;
};

export type CrmUser = CrmUserItem;

export type OpenReviewDetailRes = {
  code: number;
  msg: string;
  data: {
    detail: OpenReviewDetail;
    /** 黑名单命中提示（仅展示）；无命中/开关关闭时为 null */
    blacklistHits?: BlacklistHitItem[] | null;
    reviewer: LeverageReview | null;
    verifyLogs: VerifyLogItem[];
    allGroup: string[];
    allDealAccountGroup: Array<{
      id: string;
      name: string;
    }>;
    allLever: string[];
    crmUser: CrmUser;
    lastLogininfor: OperationsLogsItem;
    userLanguage: string | null;
  };
};

export type AgentReviewDetail = {
  createBy: string | null;
  createTime: string | null;
  updateBy: string | null;
  updateTime: string | null;
  remark: string | null;
  params: Record<string, unknown>;
  id: string | null;
  lastName: string | null;
  name: string | null;
  mzone: string | null;
  mobile: string | null;
  email: string | null;
  pwd: string | null;
  salt: string | null;
  certiricateType: string | null;
  certiricateNo: string | null;
  certiricateFront: string | null;
  certiricateBack: string | null;
  havingAgent: string | null;
  verifyStatus: number | null;
  applySource: number | null;
  inviter: string | null;
  spreadLinkCodeId: string | null;
  userId: string | null;
  showId: string | null;
  verifyTime: string | null;
  verifyUser: string | null;
  inviterName: string | null;
  verifyStep: number | null;
  verifyUserName: string | null;
  language: string | null;
  identityInfo: string | null;
  defaultRole: string | null;
  columns: Array<{
    columnName: string;
    columnValue: string;
    columnType: number; // 5 是图片类型
  }>;
  userName: string | null;
  vuserName: string | null;
};

export type AgentReviewDetailRes = {
  code: number;
  msg: string;
  data: {
    detail: AgentReviewDetail;
    /** 黑名单命中提示（仅展示）；无命中/开关关闭时为 null */
    blacklistHits?: BlacklistHitItem[] | null;
    verifyLogs: VerifyLogItem[];
    reviewer: LeverageReview | null;
    crmIinfoVerifyList: Array<{
      createBy: string | null;
      createTime: string | null;
      updateBy: string | null;
      updateTime: string | null;
      remark: string | null;
      params: Record<string, unknown>;
      id: string | null;
      userId: string | null;
      certiricateType: string | null;
      subTime: string | null;
      verifyTime: string | null;
      verifyUser: string | null;
      status: number | null;
      verifyStep: number | null;
      verifyUserName: string | null;
      sumsubId: string | null;
      sumsubLevelName: string | null;
    }>;
  };
};

export type CrmUserDealAccountListParams = BasicParams & {
  login?: string;
  userId?: string;
};

export type CrmUserDealAccountItem = {
  createBy: string | null;
  createTime: string | null;
  updateBy: string | null;
  updateTime: string | null;
  remark: string | null;
  params: {
    typeName: string | null;
    serverName: string | null;
  };
  id: string | null;
  userId: string | null;
  username: string | null;
  name: string | null;
  account: string | null;
  serviceType: number | null;
  serviceProperty: number | null;
  servicePropertyStr: string | null;
  servicePropertyValue: string | null;
  server: string | null;
  serverName: string | null;
  accountSupervisorName: string | null;
  directBrokerName: string | null;
  accountGroupId: string | null;
  accountGroupName: string | null;
  accountSupervisorShowId: string | null;
  serverGroup: string | null;
  accountType: string | null;
  accountTypeName: string | null;
  lever: string | null;
  balance: number | null;
  netWorth: number | null;
  creditAmount: number | null;
  registerTime: string | null;
  registerTimeStr: string | null;
  dealAuth: number | null;
  usedAdvance: number | null;
  usableAdvance: number | null;
  advanceScale: number | null;
  status: number | null;
  initialAmount: number | null;
  currency: string | null;
  authority: string | null;
  directBroker: string | null;
  permissionJson: string | null;
  digits: number | null;
  hasClearAccount: string | null;
  buildRebateAccount: boolean | null;
  accountGroupList: string | null;
  accounts: string | null;
  accountIds: string | null;
  crmAuthority: number | null;
  source: string | null;
  roleName: string | null;
  triggeringEvent: string | null;
};

export type CrmUserDealAccountListRes = BasicRes<CrmUserDealAccountItem>;

export type CrmUserManageInfoRes = {
  code: number;
  data: {
    columns: Array<{
      columnName: string;
      columnValue: string;
    }>;
    verifyStatus: number;
    crmUser: CrmUser;
  };
};

export type CrmUserFinanceInfoRes = CrmUserManageInfoRes; // 需要的数据结构和CrmUserManageInfoRes一样，所以直接复用
export type CrmUserIdentityBasicInfoRes = {
  code: number;
  data: {
    columns: Array<{
      columnName: string;
      columnValue: string;
      columnType: number; // 5 是图片类型
    }>;
    verifyStatus: number;
    crmUser: CrmUser;
  };
};

export type CrmUserProtocolInfoRes = {
  code: number;
  data: {
    allProtocol: Array<{
      protocolName: string;
      status: number;
      createTime: string;
    }>;
  };
};

export type AagentVerifyParams = {
  id: string;
  verifyStatus: string;
  remark: string;
  verifyStep: string;
  /** 黑名单软提示确认后置 true 重试 */
  ignoreBlacklistCheck?: boolean;
};

export type column = {
  columnName: string;
  columnValue: string;
  columnType: number; // 5 是图片类型
};
export type KycReviewInfoItem = {
  infoName?: string;
  infoType: number | string;
  detail?: {
    status: KycStatus;
    remark?: string | null;
    subTime?: string;
    verifyTime?: string;
    userLastName?: string;
    userName?: string;
    verifyStep?: number;
  };
  columns: column[];
  verifyLogs: VerifyLogItem[];
};

export type CrmInfoVerifyDetailOneRes = {
  code: number;
  data: {
    infoName: string;
    /** 黑名单命中提示（仅展示）；无命中/开关关闭时为 null */
    blacklistHits?: BlacklistHitItem[] | null;
    columns: column[];
    detail: {
      status: KycStatus;
      remark?: string;
      infoType: number | string;
      verifyTime: string;
    };
  };
};

export type CrmInfoVerifyDetailTwoRes = {
  code: number;
  data: {
    info: {
      sumsubName: string;
      status: KycStatus;
      userLastName: string;
      userName: string;
      remark: string;
      subTime: string;
      verifyTime: string;
      infoType: number | string;
    };
  };
};

export type CrmInfoVerifyDetailThreeRes = {
  code: number;
  msg: string;
  data: {
    infoDetails: KycReviewInfoItem[];
    /** 黑名单命中提示（仅展示）；无命中/开关关闭时为 null */
    blacklistHits?: BlacklistHitItem[] | null;
    istatus: number;
    pstatus: number;
    fstatus: number;
    bstatus: number;
  };
};

export type CrmInfoVerifyParams = {
  id: string;
  infoType: string;
  isReVerify: string;
  status: string;
  remark: string;
  verifyStep: string;
  /** 黑名单软提示确认后置 true 重试 */
  ignoreBlacklistCheck?: boolean;
};

/* ---------------- 出金审核详情-风控计算 tab ---------------- */

/** 旧后端 Long/Decimal 统一序列化成字符串，这里统一按可转换的联合类型处理 */
export type RiskNumber = number | string | null;

export type RiskChainNode = {
  showId: string;
  name: string;
  email: string;
};

export type RiskAccountRow = {
  crmShowId: string;
  crmEmail?: string;
  customerName: string;
  relationLabel?: string;
  relationLevel?: RiskNumber;
  account: string;
  serverId: string | null;
  serverName: string;
  group: string | null;
  currency: string;
  balance: RiskNumber;
  directBroker: string | null;
  directChain: RiskChainNode[] | null;
  crmChain: RiskChainNode[] | null;
  walletDeposit: RiskNumber;
  walletWithdraw: RiskNumber;
  walletNetDeposit: RiskNumber;
  mtDeposit: RiskNumber;
  mtWithdraw: RiskNumber;
  mtNetDeposit: RiskNumber;
  overviewDeposit: RiskNumber;
  overviewWithdraw: RiskNumber;
  overviewNetDeposit: RiskNumber;
  totalClosedCount: RiskNumber;
  under1MinCount: RiskNumber;
  under1MinRate: RiskNumber;
  under3MinCount: RiskNumber;
  under3MinRate: RiskNumber;
  reverseCount: RiskNumber;
  reverseRate: RiskNumber;
  selfLockVolume: RiskNumber;
  selfLockRate: RiskNumber;
  agentLockVolume: RiskNumber;
  agentLockRate: RiskNumber;
  totalVolume: RiskNumber;
  profitOrderCount: RiskNumber;
  lossOrderCount: RiskNumber;
  breakEvenOrderCount: RiskNumber;
  totalTradeProfit: RiskNumber;
  totalTradeProfitUsd: RiskNumber;
  totalRebateCommission: RiskNumber;
  totalMargin: RiskNumber;
  profitRate: RiskNumber;
  profitRateWithCommission: RiskNumber;
  selfRebateCommission: RiskNumber;
  bonusToReal: RiskNumber;
  isWalletWithdrawal?: boolean;
};

export type RiskStatParams = {
  startTime: string;
  endTime: string;
  selfThresholdSeconds: number;
  agentThresholdSeconds: number;
};

export type RiskCurrentStatParams = RiskStatParams & {
  login: string;
  serverId: string;
  walletCurrency: string;
};

export type RiskUmbrellaStatParams = RiskStatParams & {
  hierarchy: 'direct' | 'all' | 'custom';
  depth?: number;
};

export type RiskResultFilter = 'all' | 'profit' | 'loss' | 'breakeven';

export type RiskOrderDetailParams = {
  serverId: string;
  account: string;
  startTime: string;
  endTime: string;
  resultFilter: RiskResultFilter;
};

export type RiskOrderItem = {
  ticket: string;
  symbol: string;
  direction: 'BUY' | 'SELL' | string;
  volume: RiskNumber;
  openTime: string | null;
  closeTime: string | null;
  durationSeconds: RiskNumber;
  profit: RiskNumber;
  rebate: RiskNumber;
};

export type RiskOrderDetailRes = {
  crmShowId: string;
  customerName: string;
  account: string;
  currency: string;
  rebateCurrency: string;
  orderCount: RiskNumber;
  totalProfit: RiskNumber;
  totalRebate: RiskNumber;
  totalCount: RiskNumber;
  shownCount: RiskNumber;
  orders: RiskOrderItem[];
};
