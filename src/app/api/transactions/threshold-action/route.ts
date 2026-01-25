/**
 * POST /api/transactions/threshold-action
 *
 * 임계값 기반 거래 일괄 삭제/복원 API
 */

import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';
import type { ThresholdActionRequest, ThresholdActionPreview } from '@/types';

/**
 * POST /api/transactions/threshold-action
 *
 * Body:
 * - action: 'delete' | 'restore' | 'preview'
 * - owner: Owner
 * - oldIncomeThreshold: number (이전 소득 임계값)
 * - oldExpenseThreshold: number (이전 지출 임계값)
 * - newIncomeThreshold: number (새 소득 임계값)
 * - newExpenseThreshold: number (새 지출 임계값)
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body: ThresholdActionRequest = await request.json();
    const {
      action,
      owner,
      oldIncomeThreshold,
      oldExpenseThreshold,
      newIncomeThreshold,
      newExpenseThreshold,
    } = body;

    if (!action || !owner) {
      return NextResponse.json(
        { success: false, error: 'action과 owner가 필요합니다.' },
        { status: 400 }
      );
    }

    // 소득 임계값 변경 여부
    const incomeIncreased = newIncomeThreshold > oldIncomeThreshold;
    const incomeDecreased = newIncomeThreshold < oldIncomeThreshold;

    // 지출 임계값 변경 여부
    const expenseIncreased = newExpenseThreshold > oldExpenseThreshold;
    const expenseDecreased = newExpenseThreshold < oldExpenseThreshold;

    if (action === 'preview') {
      // 미리보기: 삭제/복원 대상 건수 반환
      const preview = await getPreviewCounts(
        owner,
        oldIncomeThreshold,
        oldExpenseThreshold,
        newIncomeThreshold,
        newExpenseThreshold,
        incomeIncreased,
        incomeDecreased,
        expenseIncreased,
        expenseDecreased
      );

      return NextResponse.json({
        success: true,
        data: preview,
      });
    }

    if (action === 'delete') {
      // 임계값 증가 시: 새 임계값 미만 거래 삭제
      const result = await deleteByThreshold(
        owner,
        newIncomeThreshold,
        newExpenseThreshold,
        incomeIncreased,
        expenseIncreased
      );

      return NextResponse.json({
        success: true,
        data: result,
      });
    }

    if (action === 'restore') {
      // 임계값 감소 시: 이전에 임계값으로 삭제된 거래 중 복원 대상 복원
      const result = await restoreByThreshold(
        owner,
        oldIncomeThreshold,
        oldExpenseThreshold,
        newIncomeThreshold,
        newExpenseThreshold,
        incomeDecreased,
        expenseDecreased
      );

      return NextResponse.json({
        success: true,
        data: result,
      });
    }

    return NextResponse.json(
      { success: false, error: '유효하지 않은 action입니다.' },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(err)}` },
      { status: 500 }
    );
  }
}

/**
 * 미리보기: 삭제/복원 대상 건수 조회
 */
async function getPreviewCounts(
  owner: string,
  oldIncomeThreshold: number,
  oldExpenseThreshold: number,
  newIncomeThreshold: number,
  newExpenseThreshold: number,
  incomeIncreased: boolean,
  incomeDecreased: boolean,
  expenseIncreased: boolean,
  expenseDecreased: boolean
): Promise<ThresholdActionPreview> {
  let incomeCount = 0;
  let expenseCount = 0;

  // 소득 임계값 증가 → 삭제 대상 (현재 활성 거래 중 새 임계값 미만)
  if (incomeIncreased) {
    const { count } = await supabase
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .eq('owner', owner)
      .eq('transaction_type', 'income')
      .eq('is_deleted', false)
      .lt('amount', newIncomeThreshold);

    incomeCount = count || 0;
  }

  // 소득 임계값 감소 → 복원 대상 (임계값으로 삭제된 거래 중 새 임계값 이상)
  if (incomeDecreased) {
    const { count } = await supabase
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .eq('owner', owner)
      .eq('transaction_type', 'income')
      .eq('is_deleted', true)
      .eq('deleted_reason', 'threshold')
      .gte('amount', newIncomeThreshold)
      .lt('amount', oldIncomeThreshold);

    incomeCount = count || 0;
  }

  // 지출 임계값 증가 → 삭제 대상
  if (expenseIncreased) {
    const { count } = await supabase
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .eq('owner', owner)
      .eq('transaction_type', 'expense')
      .eq('is_deleted', false)
      .lt('amount', newExpenseThreshold);

    expenseCount = count || 0;
  }

  // 지출 임계값 감소 → 복원 대상
  if (expenseDecreased) {
    const { count } = await supabase
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .eq('owner', owner)
      .eq('transaction_type', 'expense')
      .eq('is_deleted', true)
      .eq('deleted_reason', 'threshold')
      .gte('amount', newExpenseThreshold)
      .lt('amount', oldExpenseThreshold);

    expenseCount = count || 0;
  }

  return {
    incomeCount,
    expenseCount,
    totalCount: incomeCount + expenseCount,
  };
}

/**
 * 임계값 기반 삭제
 */
async function deleteByThreshold(
  owner: string,
  newIncomeThreshold: number,
  newExpenseThreshold: number,
  incomeIncreased: boolean,
  expenseIncreased: boolean
): Promise<{ incomeDeleted: number; expenseDeleted: number; totalDeleted: number }> {
  let incomeDeleted = 0;
  let expenseDeleted = 0;

  // 소득 거래 삭제
  if (incomeIncreased && newIncomeThreshold > 0) {
    const { data } = await supabase
      .from('transactions')
      .update({ is_deleted: true, deleted_reason: 'threshold' })
      .eq('owner', owner)
      .eq('transaction_type', 'income')
      .eq('is_deleted', false)
      .lt('amount', newIncomeThreshold)
      .select('id');

    incomeDeleted = data?.length || 0;
  }

  // 지출 거래 삭제
  if (expenseIncreased && newExpenseThreshold > 0) {
    const { data } = await supabase
      .from('transactions')
      .update({ is_deleted: true, deleted_reason: 'threshold' })
      .eq('owner', owner)
      .eq('transaction_type', 'expense')
      .eq('is_deleted', false)
      .lt('amount', newExpenseThreshold)
      .select('id');

    expenseDeleted = data?.length || 0;
  }

  return {
    incomeDeleted,
    expenseDeleted,
    totalDeleted: incomeDeleted + expenseDeleted,
  };
}

/**
 * 임계값 기반 복원
 */
async function restoreByThreshold(
  owner: string,
  oldIncomeThreshold: number,
  oldExpenseThreshold: number,
  newIncomeThreshold: number,
  newExpenseThreshold: number,
  incomeDecreased: boolean,
  expenseDecreased: boolean
): Promise<{ incomeRestored: number; expenseRestored: number; totalRestored: number }> {
  let incomeRestored = 0;
  let expenseRestored = 0;

  // 소득 거래 복원 (임계값으로 삭제된 것 중 새 임계값 이상인 것)
  if (incomeDecreased) {
    const { data } = await supabase
      .from('transactions')
      .update({ is_deleted: false, deleted_reason: null })
      .eq('owner', owner)
      .eq('transaction_type', 'income')
      .eq('is_deleted', true)
      .eq('deleted_reason', 'threshold')
      .gte('amount', newIncomeThreshold)
      .lt('amount', oldIncomeThreshold)
      .select('id');

    incomeRestored = data?.length || 0;
  }

  // 지출 거래 복원
  if (expenseDecreased) {
    const { data } = await supabase
      .from('transactions')
      .update({ is_deleted: false, deleted_reason: null })
      .eq('owner', owner)
      .eq('transaction_type', 'expense')
      .eq('is_deleted', true)
      .eq('deleted_reason', 'threshold')
      .gte('amount', newExpenseThreshold)
      .lt('amount', oldExpenseThreshold)
      .select('id');

    expenseRestored = data?.length || 0;
  }

  return {
    incomeRestored,
    expenseRestored,
    totalRestored: incomeRestored + expenseRestored,
  };
}
