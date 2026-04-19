/**
 * 매핑 상세 관련 타입 정의
 * 실제 UI는 MappingDetailView 컴포넌트에서 렌더링
 */

import type { Category } from '@/types';

/** 카테고리 매핑 타입 */
export interface CategoryMapping {
  id: string;
  pattern: string;
  category: Category;
  source: 'ai' | 'manual';
  match_count: number;
  owner: 'husband' | 'wife' | null;
  created_at: string;
}

/** 이용처명 매핑 타입 */
export interface MerchantNameMapping {
  id: string;
  original_pattern: string;
  preferred_name: string;
  match_count: number;
  owner: 'husband' | 'wife' | null;
  created_at: string;
}

/** 영향받은 트랜잭션 타입 */
export interface AffectedTransaction {
  historyId: string;
  transactionId: string;
  transactionDate: string;
  originalMerchantName: string;
  originalCategory: string;
  newMerchantName: string;
  newCategory: string;
  amount: number;
  createdAt: string;
}

/** 히스토리 데이터 타입 */
export interface MappingHistoryData {
  affectedTransactions: AffectedTransaction[];
  totalCount: number;
  mappingCreatedAt: string;
}

export type TabType = 'category' | 'merchant' | 'ignore' | 'upload' | 'bank_rule';
