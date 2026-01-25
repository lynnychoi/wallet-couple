/**
 * 금액 임계값 React Query 훅
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  AmountThreshold,
  Owner,
  ThresholdActionRequest,
  ThresholdActionPreview,
} from '@/types';

/**
 * 금액 임계값 조회
 */
export function useAmountThreshold(owner: Owner | null) {
  return useQuery({
    queryKey: ['amount-threshold', owner],
    queryFn: async () => {
      if (!owner) return null;

      const res = await fetch(`/api/amount-thresholds?owner=${owner}`);
      if (!res.ok) {
        throw new Error('Failed to fetch amount threshold');
      }
      const json = await res.json();
      return json.data as AmountThreshold;
    },
    enabled: !!owner,
    staleTime: 5 * 60 * 1000, // 5분
  });
}

/**
 * 금액 임계값 업데이트
 */
export function useUpdateAmountThreshold() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      owner: Owner;
      income_threshold: number;
      expense_threshold: number;
    }) => {
      const res = await fetch('/api/amount-thresholds', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to update amount threshold');
      }
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['amount-threshold', variables.owner] });
    },
  });
}

/**
 * 임계값 액션 미리보기 (삭제/복원 대상 건수)
 */
export function useThresholdActionPreview() {
  return useMutation({
    mutationFn: async (
      data: Omit<ThresholdActionRequest, 'action'> & { action: 'preview' }
    ): Promise<ThresholdActionPreview> => {
      const res = await fetch('/api/transactions/threshold-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to get preview');
      }
      const json = await res.json();
      return json.data;
    },
  });
}

/**
 * 임계값 기반 삭제/복원 실행
 */
export function useThresholdAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ThresholdActionRequest) => {
      const res = await fetch('/api/transactions/threshold-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to perform threshold action');
      }
      return res.json();
    },
    onSuccess: () => {
      // 거래 관련 쿼리 무효화
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
