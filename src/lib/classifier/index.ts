/**
 * AI 카테고리 분류 서비스
 * 실제 구현은 분할된 모듈에 위치
 * 이 파일은 기존 import 호환성을 위한 barrel re-export
 */

// Types
export type { ClassifyInput, ClassifyResult, ProgressCallback, SaveMappingResult } from './types';

// Client
export { createClient } from './client';

// Mappings
export {
  extractPattern,
  saveManualMapping,
  lookupMerchantNameMappings,
  applyMerchantNameMappings,
} from './mappings';

// Expense classifier
export {
  classifyTransactions,
  classifySingle,
  clearCategoryCache,
  getDynamicCategories,
} from './expense-classifier';

// Income classifier
export {
  classifyIncomeTransactions,
  clearIncomeCategoryCache,
} from './income-classifier';
