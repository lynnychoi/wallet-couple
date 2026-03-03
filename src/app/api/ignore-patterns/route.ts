/**
 * 무시 패턴 CRUD API
 * GET: 무시 패턴 조회
 * POST: 무시 패턴 추가
 * PATCH: 무시 패턴 수정
 * DELETE: 무시 패턴 삭제
 */

import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';
import { clearIgnorePatternsCache } from '@/lib/patterns/ignore';
import type { CreateIgnorePatternDto } from '@/types';

// GET: 무시 패턴 조회
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const owner = searchParams.get('owner');


    let query = supabase
      .from('ignore_patterns')
      .select('*')
      .order('created_at', { ascending: false });

    if (owner) {
      query = query.or(`owner.is.null,owner.eq.${owner}`);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Failed to fetch ignore patterns:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('GET /api/ignore-patterns error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST: 무시 패턴 추가
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CreateIgnorePatternDto;
    const { pattern, description, pattern_type, owner, affected_transaction_ids } = body;

    if (!pattern || !pattern_type) {
      return NextResponse.json(
        { error: 'pattern and pattern_type are required' },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from('ignore_patterns')
      .insert({
        pattern,
        description: description || null,
        pattern_type,
        owner: owner || null,
        match_count: affected_transaction_ids?.length || 0,
      })
      .select()
      .single();

    if (error) {
      console.error('Failed to create ignore pattern:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 영향받은 거래들의 action_history 기록
    if (affected_transaction_ids && affected_transaction_ids.length > 0 && data) {
      try {
        const { data: txData } = await supabase
          .from('transactions')
          .select('id, transaction_date, merchant_name, category, amount, owner')
          .in('id', affected_transaction_ids);

        if (txData && txData.length > 0) {
          const historyRecords = txData.map(tx => ({
            action_type: 'mapping_apply',
            entity_type: 'transaction',
            entity_id: tx.id,
            description: `무시패턴으로 삭제: "${pattern}"`,
            previous_data: { merchant_name: tx.merchant_name, category: tx.category, amount: tx.amount },
            new_data: { is_deleted: true },
            mapping_id: data.id,
            owner: tx.owner || owner || null,
          }));
          const { error: historyError } = await supabase.from('action_history').insert(historyRecords);
          if (historyError) {
            console.error('무시패턴 히스토리 저장 실패:', historyError.message);
          }
        }
      } catch (historyErr) {
        console.error('무시패턴 히스토리 기록 예외:', historyErr);
      }
    }

    // 캐시 무효화
    clearIgnorePatternsCache();

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('POST /api/ignore-patterns error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH: 무시 패턴 수정
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, pattern, description } = body;

    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }


    const updateData: { pattern?: string; description?: string | null } = {};
    if (pattern !== undefined) updateData.pattern = pattern;
    if (description !== undefined) updateData.description = description;

    const { data, error } = await supabase
      .from('ignore_patterns')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Failed to update ignore pattern:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 캐시 무효화
    clearIgnorePatternsCache();

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('PATCH /api/ignore-patterns error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE: 무시 패턴 삭제
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }


    const { error } = await supabase
      .from('ignore_patterns')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Failed to delete ignore pattern:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 캐시 무효화
    clearIgnorePatternsCache();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/ignore-patterns error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
