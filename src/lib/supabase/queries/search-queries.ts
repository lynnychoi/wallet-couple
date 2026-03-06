/**
 * 검색 관련 쿼리
 */

import { supabase } from '../client';
import type {
  Transaction,
  TransactionSearchParams,
  SearchResult,
} from '@/types';
import type { QueryResult } from './types';

/**
 * 거래 내역 검색 (고급 필터링)
 */
export async function searchTransactions(
  params: TransactionSearchParams
): Promise<QueryResult<SearchResult>> {
  try {
    const {
      startDate,
      endDate,
      merchantSearch,
      categories,
      sourceTypes,
      amountMin,
      amountMax,
      owner,
      transactionType = 'expense',
      sort = 'date_desc',
      limit = 100,
      offset = 0,
    } = params;

    let query = supabase
      .from('transactions')
      .select('*', { count: 'exact' })
      .eq('is_deleted', false);

    if (startDate) {
      query = query.gte('transaction_date', startDate);
    }
    if (endDate) {
      query = query.lte('transaction_date', endDate);
    }

    if (merchantSearch && merchantSearch.trim()) {
      query = query.ilike('merchant_name', `%${merchantSearch.trim()}%`);
    }

    if (categories && categories.trim()) {
      const categoryList = categories.split(',').map(c => c.trim());
      query = query.in('category', categoryList);
    }

    if (sourceTypes && sourceTypes.trim()) {
      const sourceList = sourceTypes.split(',').map(s => s.trim());
      query = query.in('source_type', sourceList);
    }

    if (amountMin !== undefined && amountMin > 0) {
      query = query.gte('amount', amountMin);
    }
    if (amountMax !== undefined && amountMax > 0) {
      query = query.lte('amount', amountMax);
    }

    if (owner) {
      query = query.eq('owner', owner);
    }

    if (transactionType !== 'all') {
      query = query.eq('transaction_type', transactionType);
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

    query = query.range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    const totalCount = count || 0;
    const hasMore = offset + limit < totalCount;

    return {
      data: {
        data: data as Transaction[],
        count: totalCount,
        hasMore,
      },
      error: null,
    };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}
