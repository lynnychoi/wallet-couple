/**
 * 은행 거래 룰 React Query 훅
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { BankRule, CreateBankRuleDto, UpdateBankRuleDto, Owner, SourceType } from '@/types';

export const ruleQueryKeys = {
  all: ['rules'] as const,
  list: (owner?: Owner, sourceType?: SourceType) => ['rules', 'list', owner, sourceType] as const,
  detail: (id: string) => ['rules', 'detail', id] as const,
  preview: () => ['rules', 'preview'] as const,
};

/**
 * 룰 목록 조회
 */
export function useRules(owner?: Owner, sourceType?: SourceType) {
  return useQuery({
    queryKey: ruleQueryKeys.list(owner, sourceType),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (owner) params.set('owner', owner);
      if (sourceType) params.set('sourceType', sourceType);

      const res = await fetch(`/api/rules?${params}`);
      if (!res.ok) {
        throw new Error('Failed to fetch rules');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to fetch rules');
      }
      return json.data as BankRule[];
    },
    staleTime: 5 * 60 * 1000, // 5분
  });
}

/**
 * 단일 룰 조회
 */
export function useRule(id: string) {
  return useQuery({
    queryKey: ruleQueryKeys.detail(id),
    queryFn: async () => {
      const res = await fetch(`/api/rules/${id}`);
      if (!res.ok) {
        throw new Error('Failed to fetch rule');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to fetch rule');
      }
      return json.data as BankRule;
    },
    enabled: !!id,
  });
}

/**
 * 룰 생성
 */
export function useCreateRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateBankRuleDto) => {
      const res = await fetch('/api/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to create rule');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to create rule');
      }
      return json.data as BankRule;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ruleQueryKeys.all });
    },
  });
}

/**
 * 룰 수정
 */
export function useUpdateRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateBankRuleDto }) => {
      const res = await fetch(`/api/rules/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to update rule');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to update rule');
      }
      return json.data as BankRule;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ruleQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: ruleQueryKeys.detail(variables.id) });
    },
  });
}

/**
 * 룰 삭제
 */
export function useDeleteRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/rules/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to delete rule');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ruleQueryKeys.all });
    },
  });
}

/**
 * 룰 토글 (활성화/비활성화)
 */
export function useToggleRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const res = await fetch(`/api/rules/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to toggle rule');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ruleQueryKeys.all });
    },
  });
}

/**
 * 룰 적용 미리보기
 */
export function usePreviewRule() {
  return useMutation({
    mutationFn: async (data: {
      owner: Owner;
      startDate: string;
      endDate: string;
      ruleId?: string;
      ruleData?: CreateBankRuleDto;
    }) => {
      const res = await fetch('/api/rules/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to preview rule');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to preview rule');
      }
      return json.data as {
        totalTransactions: number;
        matchedTransactions: number;
        sampleMatches: Array<{
          merchantName: string;
          amount: number;
          date: string;
        }>;
      };
    },
  });
}

/**
 * 룰 재적용
 */
export function useReapplyRules() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      owner: Owner;
      startDate: string;
      endDate: string;
      sourceType?: SourceType;
    }) => {
      const res = await fetch('/api/rules/reapply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to reapply rules');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to reapply rules');
      }
      return json.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

/**
 * 룰 롤백
 */
export function useRollbackRun() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (runId: string) => {
      const res = await fetch('/api/rules/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to rollback');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to rollback');
      }
      return json.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
