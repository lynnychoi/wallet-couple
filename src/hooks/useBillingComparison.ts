/**
 * 청구금액 비교 데이터 훅
 */

'use client';

import { useQuery } from '@tanstack/react-query';
import {
  buildBillingComparisonRows,
  type BillingComparisonRow,
  type CardBilling,
  type MonthlyBilling,
} from '@/lib/dashboard/billingComparison';
import type { Owner } from '@/types';

interface BillingComparisonResponse {
  success: boolean;
  data: MonthlyBilling[];
  error?: string;
}

async function fetchBillingComparison(months: number, owner?: Owner): Promise<MonthlyBilling[]> {
  const params = new URLSearchParams({ months: String(months) });
  if (owner) {
    params.set('owner', owner);
  }
  const res = await fetch(`/api/billing-comparison?${params}`);
  if (!res.ok) {
    throw new Error('청구금액 데이터를 불러오는데 실패했습니다.');
  }
  const json: BillingComparisonResponse = await res.json();
  if (!json.success) {
    throw new Error(json.error || '데이터 조회 실패');
  }
  return json.data;
}

export function useBillingComparison(months: number = 12, owner?: Owner) {
  return useQuery({
    queryKey: ['billing-comparison', months, owner],
    queryFn: () => fetchBillingComparison(months, owner),
    staleTime: 1000 * 60 * 5, // 5분
    select: buildBillingComparisonRows,
  });
}

export type { BillingComparisonRow, CardBilling, MonthlyBilling };
