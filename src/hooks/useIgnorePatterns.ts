/**
 * 무시 패턴 React Query 훅
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { IgnorePattern, CreateIgnorePatternDto, Owner } from '@/types';

/**
 * 무시 패턴 조회
 */
export function useIgnorePatterns(owner?: Owner | null) {
  return useQuery({
    queryKey: ['ignore-patterns', owner],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (owner) params.set('owner', owner);

      const res = await fetch(`/api/ignore-patterns?${params}`);
      if (!res.ok) {
        throw new Error('Failed to fetch ignore patterns');
      }
      const json = await res.json();
      return json.data as IgnorePattern[];
    },
    staleTime: 5 * 60 * 1000, // 5분
  });
}

/**
 * 무시 패턴 추가
 */
export function useAddIgnorePattern() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateIgnorePatternDto) => {
      const res = await fetch('/api/ignore-patterns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to add ignore pattern');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ignore-patterns'] });
    },
  });
}

/**
 * 무시 패턴 수정
 */
export function useUpdateIgnorePattern() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { id: string; pattern?: string; description?: string | null }) => {
      const res = await fetch('/api/ignore-patterns', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to update ignore pattern');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ignore-patterns'] });
    },
  });
}

/**
 * 무시 패턴 삭제
 */
export function useDeleteIgnorePattern() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/ignore-patterns?id=${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to delete ignore pattern');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ignore-patterns'] });
    },
  });
}
