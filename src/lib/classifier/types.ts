/**
 * 분류기 관련 타입 정의
 */

import type { Category } from '@/types';

/** 분류 대상 거래 */
export interface ClassifyInput {
  index: number;
  merchant: string;
  amount: number;
}

/** 분류 결과 */
export interface ClassifyResult {
  index: number;
  category: Category;
}

/** 카테고리 매핑 */
export interface CategoryMapping {
  id: string;
  pattern: string;
  category: Category;
  source: 'ai' | 'manual';
  match_count: number;
  source_category: string | null;
}

/** 분류 진행 상황 콜백 */
export type ProgressCallback = (current: number, total: number, phase: 'cache' | 'ai') => void;

/** saveManualMapping 반환 타입 */
export interface SaveMappingResult {
  id: string | null;
  error: string | null;
}

/** 이용처명 매핑 */
export interface MerchantNameMapping {
  original_pattern: string;
  preferred_name: string;
  match_count: number;
}
