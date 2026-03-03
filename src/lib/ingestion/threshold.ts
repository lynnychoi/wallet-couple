/**
 * 금액 임계값 기반 필터링
 */

import type { ParsedTransaction, Owner } from '@/types';
import { supabase } from '@/lib/supabase/client';

interface ThresholdFilterResult {
  filtered: ParsedTransaction[];
  incomeSkipped: number;
  expenseSkipped: number;
  /** 임계값 미만으로 건너뛴 거래 목록 */
  skippedTransactions: ParsedTransaction[];
  /** 적용된 소득 임계값 */
  incomeThreshold: number;
  /** 적용된 지출 임계값 */
  expenseThreshold: number;
}

/**
 * Owner의 임계값 설정 조회
 */
export async function getAmountThresholds(
  owner: Owner
): Promise<{ incomeThreshold: number; expenseThreshold: number }> {
  try {
    const { data, error } = await supabase
      .from('amount_thresholds')
      .select('income_threshold, expense_threshold')
      .eq('owner', owner)
      .single();

    if (error || !data) {
      return { incomeThreshold: 0, expenseThreshold: 0 };
    }

    return {
      incomeThreshold: data.income_threshold || 0,
      expenseThreshold: data.expense_threshold || 0,
    };
  } catch {
    return { incomeThreshold: 0, expenseThreshold: 0 };
  }
}

/**
 * 금액 임계값 기반 거래 필터링
 * 임계값 미만 거래는 제외
 */
export async function filterTransactionsByThreshold(
  transactions: ParsedTransaction[],
  owner: Owner
): Promise<ThresholdFilterResult> {
  const { incomeThreshold, expenseThreshold } = await getAmountThresholds(owner);

  // 임계값이 둘 다 0이면 필터링 없이 반환
  if (incomeThreshold === 0 && expenseThreshold === 0) {
    return {
      filtered: transactions,
      incomeSkipped: 0,
      expenseSkipped: 0,
      skippedTransactions: [],
      incomeThreshold: 0,
      expenseThreshold: 0,
    };
  }

  const filtered: ParsedTransaction[] = [];
  const skippedTransactions: ParsedTransaction[] = [];
  let incomeSkipped = 0;
  let expenseSkipped = 0;

  for (const tx of transactions) {
    const isIncome = tx.transaction_type === 'income';
    const threshold = isIncome ? incomeThreshold : expenseThreshold;

    if (threshold > 0 && tx.amount < threshold) {
      // 임계값 미만 → 제외
      skippedTransactions.push(tx);
      if (isIncome) {
        incomeSkipped++;
      } else {
        expenseSkipped++;
      }
    } else {
      // 임계값 이상 → 포함
      filtered.push(tx);
    }
  }

  return {
    filtered,
    incomeSkipped,
    expenseSkipped,
    skippedTransactions,
    incomeThreshold,
    expenseThreshold,
  };
}
