/**
 * 手续费三列域：三列字段由审核列表 / 审核详情接口一并返回，没有独立接口端点，
 * 因此本域只提供类型与计算工具，不设空壳 api.ts。
 */
export {
  FEE_CALC_SCALE,
  FEE_EMPTY_PLACEHOLDER,
  calculateActualFee,
  calculateActualFeeByCurrency,
  calculateFeeReduction,
  convertFeeAmount,
  formatFeeValue,
  normalizeFeeAmount,
  resolveFeeTriple,
  type FeeActualInput,
  type FeeAmount,
  type FeeReductionInput,
  type FeeTriple,
  type FeeTripleSource,
} from './types';
