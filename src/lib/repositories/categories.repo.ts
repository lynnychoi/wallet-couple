/**
 * 카테고리 리포지토리
 * 동적 카테고리 CRUD 및 조회
 */

import { supabase } from '@/lib/supabase/client';
import type { Owner, TransactionType } from '@/types';

/** 카테고리 DB 레코드 */
export interface CategoryRecord {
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
}

/** 카테고리 생성 DTO */
export interface CreateCategoryDto {
  name: string;
  description?: string;
  transaction_type: TransactionType;
  classification_type?: 'ai' | 'manual';
  chart_color: string;
  badge_class: string;
  is_system?: boolean;
  display_order?: number;
  owner?: Owner | null;
}

/** 카테고리 수정 DTO */
export interface UpdateCategoryDto {
  name?: string;
  description?: string;
  classification_type?: 'ai' | 'manual';
  chart_color?: string;
  badge_class?: string;
  is_active?: boolean;
  display_order?: number;
}

/** 결과 타입 */
interface RepoResult<T> {
  data: T | null;
  error: string | null;
}

/**
 * 전체 카테고리 조회
 */
export async function fetchCategories(
  options?: {
    transactionType?: TransactionType;
    activeOnly?: boolean;
    owner?: Owner | null;
  }
): Promise<RepoResult<CategoryRecord[]>> {
  try {
    let query = supabase
      .from('categories')
      .select('*')
      .order('display_order', { ascending: true });

    if (options?.transactionType) {
      query = query.eq('transaction_type', options.transactionType);
    }

    if (options?.activeOnly !== false) {
      query = query.eq('is_active', true);
    }

    // owner가 null인 경우 전역 카테고리 조회
    // owner가 지정된 경우 해당 owner + 전역 카테고리 조회
    if (options?.owner !== undefined) {
      if (options.owner === null) {
        query = query.is('owner', null);
      } else {
        query = query.or(`owner.is.null,owner.eq.${options.owner}`);
      }
    }

    const { data, error } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: (data || []) as CategoryRecord[], error: null };
  } catch (error) {
    return { data: null, error: String(error) };
  }
}

/**
 * 지출 카테고리 조회
 */
export async function fetchExpenseCategories(
  owner?: Owner | null,
  activeOnly = true
): Promise<RepoResult<CategoryRecord[]>> {
  return fetchCategories({
    transactionType: 'expense',
    activeOnly,
    owner,
  });
}

/**
 * 소득 카테고리 조회
 */
export async function fetchIncomeCategories(
  owner?: Owner | null,
  activeOnly = true
): Promise<RepoResult<CategoryRecord[]>> {
  return fetchCategories({
    transactionType: 'income',
    activeOnly,
    owner,
  });
}

/**
 * 카테고리 ID로 조회
 */
export async function getCategoryById(id: string): Promise<RepoResult<CategoryRecord>> {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as CategoryRecord, error: null };
  } catch (error) {
    return { data: null, error: String(error) };
  }
}

/**
 * 카테고리명으로 조회
 */
export async function getCategoryByName(
  name: string,
  owner?: Owner | null,
  transactionType?: TransactionType
): Promise<RepoResult<CategoryRecord>> {
  try {
    let query = supabase
      .from('categories')
      .select('*')
      .eq('name', name);

    // transaction_type 필터 (지출/소득 구분)
    if (transactionType) {
      query = query.eq('transaction_type', transactionType);
    }

    if (owner === null || owner === undefined) {
      query = query.is('owner', null);
    } else {
      query = query.or(`owner.is.null,owner.eq.${owner}`);
    }

    const { data, error } = await query.limit(1).single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as CategoryRecord, error: null };
  } catch (error) {
    return { data: null, error: String(error) };
  }
}

/**
 * 새 카테고리 생성
 */
export async function createCategory(
  dto: CreateCategoryDto
): Promise<RepoResult<CategoryRecord>> {
  try {
    const { data, error } = await supabase
      .from('categories')
      .insert({
        name: dto.name,
        description: dto.description || null,
        transaction_type: dto.transaction_type,
        classification_type: dto.classification_type || 'manual',
        chart_color: dto.chart_color,
        badge_class: dto.badge_class,
        is_system: dto.is_system || false,
        display_order: dto.display_order || 0,
        owner: dto.owner || null,
      })
      .select()
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as CategoryRecord, error: null };
  } catch (error) {
    return { data: null, error: String(error) };
  }
}

/**
 * 카테고리 수정
 */
export async function updateCategory(
  id: string,
  dto: UpdateCategoryDto
): Promise<RepoResult<CategoryRecord>> {
  try {
    const updateData: Record<string, unknown> = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.classification_type !== undefined) updateData.classification_type = dto.classification_type;
    if (dto.chart_color !== undefined) updateData.chart_color = dto.chart_color;
    if (dto.badge_class !== undefined) updateData.badge_class = dto.badge_class;
    if (dto.is_active !== undefined) updateData.is_active = dto.is_active;
    if (dto.display_order !== undefined) updateData.display_order = dto.display_order;

    const { data, error } = await supabase
      .from('categories')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as CategoryRecord, error: null };
  } catch (error) {
    return { data: null, error: String(error) };
  }
}

/**
 * 카테고리 삭제 (soft delete - is_active=false)
 */
export async function deactivateCategory(id: string): Promise<RepoResult<boolean>> {
  try {
    const { error } = await supabase
      .from('categories')
      .update({ is_active: false })
      .eq('id', id);

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: true, error: null };
  } catch (error) {
    return { data: null, error: String(error) };
  }
}

/**
 * 카테고리 완전 삭제 (hard delete)
 */
export async function deleteCategory(id: string): Promise<RepoResult<boolean>> {
  try {
    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', id);

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: true, error: null };
  } catch (error) {
    return { data: null, error: String(error) };
  }
}

/**
 * 카테고리 순서 일괄 업데이트
 */
export async function updateCategoryOrders(
  orders: { id: string; display_order: number }[]
): Promise<RepoResult<boolean>> {
  try {
    for (const order of orders) {
      const { error } = await supabase
        .from('categories')
        .update({ display_order: order.display_order })
        .eq('id', order.id);

      if (error) {
        return { data: null, error: error.message };
      }
    }

    return { data: true, error: null };
  } catch (error) {
    return { data: null, error: String(error) };
  }
}

/**
 * 특정 카테고리의 거래 수 조회
 */
export async function countTransactionsByCategory(
  categoryName: string,
  owner?: Owner
): Promise<RepoResult<number>> {
  try {
    let query = supabase
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .eq('category', categoryName)
      .eq('is_deleted', false);

    if (owner) {
      query = query.eq('owner', owner);
    }

    const { count, error } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: count || 0, error: null };
  } catch (error) {
    return { data: null, error: String(error) };
  }
}

/**
 * 거래의 카테고리 일괄 변경
 */
export async function migrateTransactionsCategory(
  fromCategory: string,
  toCategory: string,
  owner?: Owner
): Promise<RepoResult<number>> {
  try {
    let query = supabase
      .from('transactions')
      .update({ category: toCategory })
      .eq('category', fromCategory)
      .eq('is_deleted', false);

    if (owner) {
      query = query.eq('owner', owner);
    }

    const { data, error } = await query.select();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data?.length || 0, error: null };
  } catch (error) {
    return { data: null, error: String(error) };
  }
}
