/**
 * Supabase 쿼리 공통 타입
 */

import type { Owner } from '@/types';

/** 쿼리 결과 타입 */
export interface QueryResult<T> {
  data: T | null;
  error: string | null;
}

/** 페이지네이션 포함 거래 내역 결과 */
export interface TransactionQueryResult {
  data: import('@/types').Transaction[];
  totalCount: number;
  hasMore: boolean;
}

/** 업로드된 파일 정보 타입 */
export interface UploadedFile {
  id: string;
  original_filename: string;
  display_name: string;
  owner: Owner;
  source_type: string;
  billing_month: string | null;
  transaction_count: number;
  billing_total: number | null;
  file_content: string | null;
  created_at: string;
}

/** 파일 생성 DTO */
export interface CreateFileDto {
  original_filename: string;
  display_name: string;
  owner: Owner;
  source_type: string;
  billing_month?: string;
  transaction_count?: number;
  billing_total?: number;
  file_content?: string;
}
