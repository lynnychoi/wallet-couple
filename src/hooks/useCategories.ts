/**
 * 카테고리 관리 React Query 훅
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { clearCategoryCache } from '@/lib/classifier';
import { updateCategoryColorCache } from '@/constants/colors';
import type { Owner, TransactionType } from '@/types';

/** 카테고리 DB 레코드 (API 응답 타입) */
export interface DynamicCategory {
  id: string;
  name: string;
  description: string | null;
  transaction_type: TransactionType;
  classification_type: 'ai' | 'manual';
  chart_color: string;
  badge_class: string;
  is_system: boolean;
  is_active: boolean;
  display_order: number;
  owner: Owner | null;
  created_at: string;
  updated_at: string;
  transactionCount?: number;
}

/** 카테고리 생성 DTO */
export interface CreateCategoryInput {
  name: string;
  description?: string;
  transaction_type: TransactionType;
  classification_type?: 'ai' | 'manual';
  chart_color: string;
  badge_class: string;
  owner?: Owner | null;
}

/** 카테고리 수정 DTO */
export interface UpdateCategoryInput {
  name?: string;
  description?: string;
  classification_type?: 'ai' | 'manual';
  chart_color?: string;
  badge_class?: string;
  is_active?: boolean;
  display_order?: number;
}

export const categoryQueryKeys = {
  all: ['categories'] as const,
  list: (transactionType?: TransactionType, owner?: Owner | null) =>
    ['categories', 'list', transactionType, owner] as const,
  expense: (owner?: Owner | null) => ['categories', 'expense', owner] as const,
  income: (owner?: Owner | null) => ['categories', 'income', owner] as const,
  detail: (id: string) => ['categories', 'detail', id] as const,
  byName: (name: string, owner?: Owner | null) => ['categories', 'name', name, owner] as const,
};

/**
 * 카테고리 목록 조회
 */
export function useCategories(options?: {
  transactionType?: TransactionType;
  owner?: Owner | null;
  activeOnly?: boolean;
}) {
  return useQuery({
    queryKey: categoryQueryKeys.list(options?.transactionType, options?.owner),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (options?.transactionType) params.set('transactionType', options.transactionType);
      if (options?.owner) params.set('owner', options.owner);
      if (options?.activeOnly === false) params.set('activeOnly', 'false');

      const res = await fetch(`/api/categories?${params}`);
      if (!res.ok) {
        throw new Error('Failed to fetch categories');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to fetch categories');
      }
      const categories = json.data as DynamicCategory[];

      // 색상 캐시 자동 업데이트 (transaction_type 포함)
      if (categories.length > 0) {
        updateCategoryColorCache(categories);
      }

      return categories;
    },
    staleTime: 10 * 60 * 1000, // 10분 (카테고리는 자주 변경되지 않음)
  });
}

/**
 * 지출 카테고리 조회
 */
export function useExpenseCategories(owner?: Owner | null) {
  return useCategories({ transactionType: 'expense', owner });
}

/**
 * 소득 카테고리 조회
 */
export function useIncomeCategories(owner?: Owner | null) {
  return useCategories({ transactionType: 'income', owner });
}

/**
 * 단일 카테고리 조회
 */
export function useCategory(id: string, includeCount = false) {
  return useQuery({
    queryKey: categoryQueryKeys.detail(id),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (includeCount) params.set('includeCount', 'true');

      const res = await fetch(`/api/categories/${id}?${params}`);
      if (!res.ok) {
        throw new Error('Failed to fetch category');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to fetch category');
      }
      return json.data as DynamicCategory;
    },
    enabled: !!id,
  });
}

/**
 * 카테고리명으로 정보 조회
 */
export function useCategoryInfo(name: string, owner?: Owner | null) {
  return useQuery({
    queryKey: categoryQueryKeys.byName(name, owner),
    queryFn: async () => {
      // 전체 카테고리에서 찾기
      const params = new URLSearchParams();
      if (owner) params.set('owner', owner);

      const res = await fetch(`/api/categories?${params}`);
      if (!res.ok) {
        throw new Error('Failed to fetch categories');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to fetch categories');
      }

      const categories = json.data as DynamicCategory[];
      const category = categories.find((c) => c.name === name);

      if (!category) {
        throw new Error('Category not found');
      }

      return category;
    },
    enabled: !!name,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * 카테고리 생성
 */
export function useCreateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateCategoryInput) => {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to create category');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to create category');
      }
      return json.data as DynamicCategory;
    },
    onSuccess: () => {
      // AI 분류기 캐시 초기화 (새 카테고리가 AI 분류에 반영되도록)
      clearCategoryCache();
      queryClient.invalidateQueries({ queryKey: categoryQueryKeys.all });
    },
  });
}

/**
 * 카테고리 수정
 */
export function useUpdateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateCategoryInput }) => {
      const res = await fetch(`/api/categories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to update category');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to update category');
      }
      return json.data as DynamicCategory;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: categoryQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: categoryQueryKeys.detail(variables.id) });
    },
  });
}

/**
 * 카테고리 삭제
 */
export function useDeleteCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      replacementCategory,
      hard = false,
    }: {
      id: string;
      replacementCategory: string;
      hard?: boolean;
    }) => {
      const params = new URLSearchParams();
      params.set('replacementCategory', replacementCategory);
      if (hard) params.set('hard', 'true');

      const res = await fetch(`/api/categories/${id}?${params}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to delete category');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to delete category');
      }
      return json.data as { deletedId: string; migratedCount: number };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryQueryKeys.all });
    },
  });
}

/**
 * 카테고리 병합
 */
export function useMergeCategories() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      sourceIds,
      targetCategoryName,
      owner,
    }: {
      sourceIds: string[];
      targetCategoryName: string;
      owner?: Owner;
    }) => {
      const res = await fetch('/api/categories/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation: 'merge',
          sourceIds,
          targetCategoryName,
          owner,
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to merge categories');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to merge categories');
      }
      return json.data as { mergedCount: number; totalMigrated: number };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryQueryKeys.all });
    },
  });
}

/**
 * 카테고리 분할
 */
export function useSplitCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      sourceId,
      newCategories,
    }: {
      sourceId: string;
      newCategories: {
        name: string;
        description?: string;
        chart_color: string;
        badge_class: string;
        classification_type?: 'ai' | 'manual';
      }[];
    }) => {
      const res = await fetch('/api/categories/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation: 'split',
          sourceId,
          newCategories,
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to split category');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to split category');
      }
      return json.data as { createdCategories: DynamicCategory[] };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryQueryKeys.all });
    },
  });
}

/**
 * 카테고리 순서 변경
 */
export function useReorderCategories() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (orders: { id: string; display_order: number }[]) => {
      const res = await fetch('/api/categories/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation: 'reorder',
          orders,
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to reorder categories');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to reorder categories');
      }
      return json.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryQueryKeys.all });
    },
  });
}

/**
 * 거래 카테고리 일괄 변경
 */
export function useMigrateTransactions() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      fromCategory,
      toCategory,
      owner,
    }: {
      fromCategory: string;
      toCategory: string;
      owner?: Owner;
    }) => {
      const res = await fetch('/api/categories/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation: 'migrate',
          fromCategory,
          toCategory,
          owner,
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to migrate transactions');
      }
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to migrate transactions');
      }
      return json.data as { migratedCount: number };
    },
    onSuccess: () => {
      // 거래 목록도 갱신
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: categoryQueryKeys.all });
    },
  });
}
