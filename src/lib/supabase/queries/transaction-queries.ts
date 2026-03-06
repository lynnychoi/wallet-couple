/**
 * 거래 내역 CRUD + 집계 쿼리
 */

import { supabase } from '../client';
import type {
  Transaction,
  CreateTransactionDto,
  UpdateTransactionDto,
  TransactionQueryParams,
  Category,
  Owner,
} from '@/types';
import type { QueryResult, TransactionQueryResult } from './types';
import { getMonthDateRange } from './helpers';

/**
 * 거래 내역 조회 (월별)
 */
export async function getTransactions(
  params: TransactionQueryParams
): Promise<QueryResult<TransactionQueryResult>> {
  try {
    const {
      month,
      sort = 'date_desc',
      category,
      owner,
      transactionType = 'expense',
      limit,
      offset = 0,
    } = params;

    const { startDate, endDate } = getMonthDateRange(month);

    let query = supabase
      .from('transactions')
      .select('*', { count: 'exact' })
      .eq('is_deleted', false)
      .gte('transaction_date', startDate)
      .lte('transaction_date', endDate);

    if (transactionType !== 'all') {
      query = query.eq('transaction_type', transactionType);
    }
    if (category) {
      query = query.eq('category', category);
    }
    if (owner) {
      query = query.eq('owner', owner);
    }

    switch (sort) {
      case 'date_asc':
        query = query.order('transaction_date', { ascending: true });
        break;
      case 'date_desc':
        query = query.order('transaction_date', { ascending: false });
        break;
      case 'amount_asc':
        query = query.order('amount', { ascending: true });
        break;
      case 'amount_desc':
        query = query.order('amount', { ascending: false });
        break;
    }

    if (limit !== undefined && limit > 0) {
      query = query.range(offset, offset + limit - 1);
    }

    const { data, error, count } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    const totalCount = count || 0;
    const hasMore = limit !== undefined ? offset + limit < totalCount : false;

    return {
      data: {
        data: data as Transaction[],
        totalCount,
        hasMore,
      },
      error: null,
    };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 단일 거래 내역 조회
 */
export async function getTransactionById(
  id: string,
  owner?: Owner
): Promise<QueryResult<Transaction>> {
  try {
    let query = supabase
      .from('transactions')
      .select('*')
      .eq('id', id);

    if (owner) {
      query = query.eq('owner', owner);
    }

    const { data, error } = await query.single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as Transaction, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 거래 내역 일괄 생성 (Bulk Insert)
 */
export async function createTransactions(
  transactions: CreateTransactionDto[]
): Promise<QueryResult<{ inserted: number; duplicates: number }>> {
  try {
    if (transactions.length === 0) {
      return { data: { inserted: 0, duplicates: 0 }, error: null };
    }

    let inserted = 0;
    let duplicates = 0;

    for (const t of transactions) {
      const { error: insertError } = await supabase
        .from('transactions')
        .insert({ ...t, is_deleted: false });

      if (insertError) {
        if (insertError.code === '23505') {
          duplicates++;
        } else {
          console.error('Insert error:', insertError.message);
          duplicates++;
        }
      } else {
        inserted++;
      }
    }

    return { data: { inserted, duplicates }, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 거래 내역 수정
 */
export async function updateTransaction(
  id: string,
  updates: UpdateTransactionDto,
  owner?: Owner
): Promise<QueryResult<Transaction>> {
  try {
    let query = supabase
      .from('transactions')
      .update(updates)
      .eq('id', id);

    if (owner) {
      query = query.eq('owner', owner);
    }

    const { data, error } = await query.select().single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as Transaction, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 거래 내역 삭제 (Soft Delete)
 */
export async function deleteTransaction(
  id: string,
  owner?: Owner
): Promise<QueryResult<boolean>> {
  try {
    let query = supabase
      .from('transactions')
      .update({ is_deleted: true, deleted_reason: 'manual' })
      .eq('id', id);

    if (owner) {
      query = query.eq('owner', owner);
    }

    const { error } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: true, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 월별 카테고리별 집계
 */
export async function getMonthlyAggregation(
  month: string,
  owner?: Owner,
  transactionType: 'expense' | 'income' | 'all' = 'expense'
): Promise<
  QueryResult<{ category: Category; total: number; count: number }[]>
> {
  try {
    const { startDate, endDate } = getMonthDateRange(month);

    let query = supabase
      .from('transactions')
      .select('category, amount')
      .eq('is_deleted', false)
      .gte('transaction_date', startDate)
      .lte('transaction_date', endDate);

    if (transactionType !== 'all') {
      query = query.eq('transaction_type', transactionType);
    }

    if (owner) {
      query = query.eq('owner', owner);
    }

    const { data, error } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    const aggregation = (data || []).reduce(
      (acc, item) => {
        const cat = item.category as Category;
        if (!acc[cat]) {
          acc[cat] = { total: 0, count: 0 };
        }
        acc[cat].total += (item.amount ?? 0);
        acc[cat].count += 1;
        return acc;
      },
      {} as Record<Category, { total: number; count: number }>
    );

    const result = Object.entries(aggregation).map(([category, stats]) => ({
      category: category as Category,
      total: stats.total,
      count: stats.count,
    }));

    result.sort((a, b) => b.total - a.total);

    return { data: result, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 월별 총액 조회
 */
export async function getMonthlyTotal(
  month: string,
  owner?: Owner,
  transactionType: 'expense' | 'income' | 'all' = 'expense'
): Promise<QueryResult<number>> {
  try {
    const { startDate, endDate } = getMonthDateRange(month);

    let query = supabase
      .from('transactions')
      .select('amount')
      .eq('is_deleted', false)
      .gte('transaction_date', startDate)
      .lte('transaction_date', endDate);

    if (transactionType !== 'all') {
      query = query.eq('transaction_type', transactionType);
    }

    if (owner) {
      query = query.eq('owner', owner);
    }

    const { data, error } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    const total = (data || []).reduce((sum, item) => sum + (item.amount ?? 0), 0);

    return { data: total, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}
