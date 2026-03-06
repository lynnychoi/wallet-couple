/**
 * 금액 임계값 기반 필터링 및 건너뛰기 기록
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

/**
 * 금액 임계값으로 건너뛴 거래의 ignore_patterns + action_history 기록
 */
export async function recordThresholdSkips(
  skippedTransactions: ParsedTransaction[],
  thresholdType: 'income' | 'expense',
  thresholdValue: number,
  owner: Owner
): Promise<void> {
  if (skippedTransactions.length === 0 || thresholdValue === 0) return;

  const label = thresholdType === 'income' ? '소득' : '지출';
  const formattedAmount = thresholdValue.toLocaleString('ko-KR');
  const patternText = `${label} ${formattedAmount}원 미만`;

  try {
    // 기존 ignore_pattern 찾기 (동일 패턴 + owner)
    const { data: existing } = await supabase
      .from('ignore_patterns')
      .select('id, match_count')
      .eq('pattern', patternText)
      .eq('pattern_type', 'amount')
      .eq('owner', owner)
      .single();

    let ignorePatternId: string;

    if (existing) {
      // 기존 패턴의 match_count 증가
      const newCount = (existing.match_count || 0) + skippedTransactions.length;
      await supabase
        .from('ignore_patterns')
        .update({ match_count: newCount })
        .eq('id', existing.id);
      ignorePatternId = existing.id;
    } else {
      // 새 ignore_pattern 생성
      const { data: newPattern, error } = await supabase
        .from('ignore_patterns')
        .insert({
          pattern: patternText,
          description: `업로드 시 ${label} ${formattedAmount}원 미만 거래 자동 무시`,
          pattern_type: 'amount',
          owner,
          match_count: skippedTransactions.length,
        })
        .select()
        .single();

      if (error || !newPattern) {
        console.error('임계값 ignore_pattern 생성 실패:', error?.message);
        return;
      }
      ignorePatternId = newPattern.id;
    }

    // action_history 기록 (건너뛴 거래들)
    const historyRecords = skippedTransactions.map(tx => ({
      action_type: 'mapping_apply',
      entity_type: 'transaction',
      entity_id: null,
      description: `금액 기준 미만 무시: "${patternText}"`,
      previous_data: {
        merchant_name: tx.merchant,
        category: tx.category || '미분류',
        amount: tx.amount,
        transaction_date: tx.date,
        transaction_type: tx.transaction_type || 'expense',
      },
      new_data: { is_skipped: true },
      mapping_id: ignorePatternId,
      owner,
    }));

    const { error: historyError } = await supabase
      .from('action_history')
      .insert(historyRecords);

    if (historyError) {
      console.error('임계값 action_history 저장 실패:', historyError.message);
    }
  } catch (err) {
    console.error('임계값 건너뛰기 기록 예외:', err);
  }
}
