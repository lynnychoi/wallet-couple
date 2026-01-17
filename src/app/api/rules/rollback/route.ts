/**
 * POST /api/rules/rollback - 실행 롤백
 * GET /api/rules/rollback/[runId] - 실행 상세 조회
 */

import { NextRequest, NextResponse } from 'next/server';
import { rollbackRun, getRunDetails } from '@/lib/rules';

/**
 * POST /api/rules/rollback
 * 바디:
 * - runId: string (필수) - 롤백할 실행 ID
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const { runId } = body;

    if (!runId) {
      return NextResponse.json(
        { success: false, error: 'runId가 필요합니다.' },
        { status: 400 }
      );
    }

    const result = await rollbackRun(runId);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result.data,
    });
  } catch (error) {
    console.error('POST /api/rules/rollback error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * GET /api/rules/rollback
 * 쿼리 파라미터:
 * - runId: string (필수) - 조회할 실행 ID
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const runId = searchParams.get('runId');

    if (!runId) {
      return NextResponse.json(
        { success: false, error: 'runId 파라미터가 필요합니다.' },
        { status: 400 }
      );
    }

    const result = await getRunDetails(runId);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result.data,
    });
  } catch (error) {
    console.error('GET /api/rules/rollback error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}
