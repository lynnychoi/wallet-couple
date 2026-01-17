/**
 * POST /api/rules/reapply - 룰 재적용
 * GET /api/rules/reapply - 실행 히스토리 조회
 */

import { NextRequest, NextResponse } from 'next/server';
import { reapplyRules, getRuns } from '@/lib/rules';
import type { Owner, SourceType } from '@/types';

/**
 * GET /api/rules/reapply
 * 쿼리 파라미터:
 * - owner: Owner (필수)
 * - limit: number (기본: 50)
 * - offset: number (기본: 0)
 * - status: 'completed' | 'failed' | 'rolled_back' (선택)
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);

    const owner = searchParams.get('owner') as Owner;
    if (!owner) {
      return NextResponse.json(
        { success: false, error: 'owner 파라미터가 필요합니다.' },
        { status: 400 }
      );
    }

    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);
    const status = searchParams.get('status') as 'completed' | 'failed' | 'rolled_back' | null;

    const result = await getRuns(owner, {
      limit,
      offset,
      status: status || undefined,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result.data,
    });
  } catch (error) {
    console.error('GET /api/rules/reapply error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * POST /api/rules/reapply
 * 바디:
 * - owner: Owner (필수)
 * - startDate: string (필수, YYYY-MM-DD)
 * - endDate: string (필수, YYYY-MM-DD)
 * - sourceType: SourceType (선택)
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const { owner, startDate, endDate, sourceType } = body;

    if (!owner) {
      return NextResponse.json(
        { success: false, error: 'owner가 필요합니다.' },
        { status: 400 }
      );
    }

    if (!startDate || !endDate) {
      return NextResponse.json(
        { success: false, error: 'startDate와 endDate가 필요합니다.' },
        { status: 400 }
      );
    }

    const result = await reapplyRules(
      owner as Owner,
      startDate,
      endDate,
      { sourceType: sourceType as SourceType }
    );

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result.data,
    });
  } catch (error) {
    console.error('POST /api/rules/reapply error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}
