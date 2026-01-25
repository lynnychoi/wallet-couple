/**
 * /api/mappings/restore
 * 개별 트랜잭션 복구 API
 */

import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';

interface RestoreRequest {
  historyId: string;
}

/**
 * POST /api/mappings/restore
 * 개별 트랜잭션을 원본 값으로 복구하고 히스토리에서 제거
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body: RestoreRequest = await request.json();
    const { historyId } = body;

    if (!historyId) {
      return NextResponse.json(
        { success: false, error: 'historyId가 필요합니다.' },
        { status: 400 }
      );
    }

    // 1. 히스토리 조회
    const { data: history, error: historyError } = await supabase
      .from('action_history')
      .select('*')
      .eq('id', historyId)
      .single();

    if (historyError || !history) {
      return NextResponse.json(
        { success: false, error: '히스토리를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    // 2. 이전 데이터로 트랜잭션 복구
    if (history.entity_id && history.previous_data) {
      const prevData = history.previous_data as Record<string, unknown>;
      const updateData: Record<string, unknown> = {};

      if (prevData.category) {
        updateData.category = prevData.category;
      }
      if (prevData.merchant_name) {
        updateData.merchant_name = prevData.merchant_name;
      }

      if (Object.keys(updateData).length > 0) {
        const { error: updateError } = await supabase
          .from('transactions')
          .update(updateData)
          .eq('id', history.entity_id);

        if (updateError) {
          return NextResponse.json(
            { success: false, error: `트랜잭션 복구 실패: ${updateError.message}` },
            { status: 500 }
          );
        }
      }
    }

    // 3. 히스토리에서 제거
    const { error: deleteError } = await supabase
      .from('action_history')
      .delete()
      .eq('id', historyId);

    if (deleteError) {
      console.error('히스토리 삭제 실패:', deleteError.message);
    }

    return NextResponse.json({
      success: true,
      message: '트랜잭션이 원본 값으로 복구되었습니다.',
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(err)}` },
      { status: 500 }
    );
  }
}
