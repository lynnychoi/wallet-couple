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
    const { pattern, description, pattern_type, owner } = body;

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
      })
      .select()
      .single();

    if (error) {
      console.error('Failed to create ignore pattern:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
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
