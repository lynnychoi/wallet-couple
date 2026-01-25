/**
 * GET /api/amount-thresholds
 * PUT /api/amount-thresholds
 *
 * 금액 임계값 조회/수정 API
 */

import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';
import type { AmountThreshold, Owner } from '@/types';

/**
 * GET /api/amount-thresholds?owner=husband
 * Owner별 임계값 조회 (없으면 기본값 0, 0 반환)
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const owner = searchParams.get('owner') as Owner | null;

    if (!owner) {
      return NextResponse.json(
        { success: false, error: 'owner 파라미터가 필요합니다.' },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from('amount_thresholds')
      .select('*')
      .eq('owner', owner)
      .single();

    if (error && error.code !== 'PGRST116') {
      // PGRST116 = no rows returned (정상 케이스)
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    // 없으면 기본값 반환
    const threshold: AmountThreshold = data || {
      id: '',
      owner,
      income_threshold: 0,
      expense_threshold: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    return NextResponse.json({
      success: true,
      data: threshold,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(err)}` },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/amount-thresholds
 * 임계값 업데이트 (upsert)
 *
 * Body:
 * - owner: Owner
 * - income_threshold: number
 * - expense_threshold: number
 */
export async function PUT(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const { owner, income_threshold, expense_threshold } = body;

    if (!owner) {
      return NextResponse.json(
        { success: false, error: 'owner가 필요합니다.' },
        { status: 400 }
      );
    }

    if (typeof income_threshold !== 'number' || typeof expense_threshold !== 'number') {
      return NextResponse.json(
        { success: false, error: '임계값은 숫자여야 합니다.' },
        { status: 400 }
      );
    }

    if (income_threshold < 0 || expense_threshold < 0) {
      return NextResponse.json(
        { success: false, error: '임계값은 0 이상이어야 합니다.' },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from('amount_thresholds')
      .upsert(
        {
          owner,
          income_threshold,
          expense_threshold,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'owner' }
      )
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: data as AmountThreshold,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(err)}` },
      { status: 500 }
    );
  }
}
