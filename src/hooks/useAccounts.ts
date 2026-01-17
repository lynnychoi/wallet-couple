/**
 * 계좌 관리 React Query 훅
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Account, CreateAccountDto, UpdateAccountDto, Owner } from '@/types';

export const accountQueryKeys = {
  all: ['accounts'] as const,
  list: (owner?: Owner) => ['accounts', 'list', owner] as const,
  detail: (id: string) => ['accounts', 'detail', id] as const,
  byBank: (bankName: string, owner?: Owner) => ['accounts', 'bank', bankName, owner] as const,
};

/**
 * 계좌 목록 조회
 */
export function useAccounts(owner?: Owner) {
  return useQuery({
    queryKey: accountQueryKeys.list(owner),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (owner) params.set('owner', owner);

      const res = await fetch(`/api/accounts?${params}`);
      if (!res.ok) {
        throw new Error('Failed to fetch accounts');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to fetch accounts');
      }
      return json.data as Account[];
    },
    staleTime: 5 * 60 * 1000, // 5분
  });
}

/**
 * 단일 계좌 조회
 */
export function useAccount(id: string) {
  return useQuery({
    queryKey: accountQueryKeys.detail(id),
    queryFn: async () => {
      const res = await fetch(`/api/accounts/${id}`);
      if (!res.ok) {
        throw new Error('Failed to fetch account');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to fetch account');
      }
      return json.data as Account;
    },
    enabled: !!id,
  });
}

/**
 * 계좌 생성
 */
export function useCreateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateAccountDto) => {
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to create account');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to create account');
      }
      return json.data as Account;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: accountQueryKeys.all });
    },
  });
}

/**
 * 계좌 수정
 */
export function useUpdateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateAccountDto }) => {
      const res = await fetch(`/api/accounts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to update account');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to update account');
      }
      return json.data as Account;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: accountQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: accountQueryKeys.detail(variables.id) });
    },
  });
}

/**
 * 계좌 삭제
 */
export function useDeleteAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/accounts/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to delete account');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: accountQueryKeys.all });
    },
  });
}

/**
 * 계좌 비활성화 (소프트 삭제)
 */
export function useDisableAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/accounts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: false }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to disable account');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: accountQueryKeys.all });
    },
  });
}

/**
 * 은행별 계좌 목록 조회
 */
export function useAccountsByBank(bankName: string, owner?: Owner) {
  return useQuery({
    queryKey: accountQueryKeys.byBank(bankName, owner),
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('bank', bankName);
      if (owner) params.set('owner', owner);

      const res = await fetch(`/api/accounts?${params}`);
      if (!res.ok) {
        throw new Error('Failed to fetch accounts');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to fetch accounts');
      }
      return json.data as Account[];
    },
    enabled: !!bankName,
    staleTime: 5 * 60 * 1000,
  });
}
