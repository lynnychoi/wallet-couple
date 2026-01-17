/**
 * GET /api/rules/[id] - 룰 단건 조회
 * PATCH /api/rules/[id] - 룰 수정
 * DELETE /api/rules/[id] - 룰 삭제
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  getRule,
  updateExistingRule,
  deleteExistingRule,
  toggleRule,
} from '@/lib/rules';
import type { UpdateBankRuleDto } from '@/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/rules/[id]
 */
export async function GET(
  request: NextRequest,
  context: RouteParams
): Promise<NextResponse> {
  try {
    const { id } = await context.params;

    const result = await getRule(id);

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
    console.error('GET /api/rules/[id] error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/rules/[id]
 * 바디: UpdateBankRuleDto
 *
 * 특수 동작:
 * - { enabled: boolean } 만 보내면 활성화/비활성화 토글
 */
export async function PATCH(
  request: NextRequest,
  context: RouteParams
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const body = await request.json() as UpdateBankRuleDto;

    // enabled만 있으면 토글 처리
    if (Object.keys(body).length === 1 && 'enabled' in body && body.enabled !== undefined) {
      const result = await toggleRule(id, body.enabled);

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
    }

    // 일반 수정
    const result = await updateExistingRule(id, body);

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
    console.error('PATCH /api/rules/[id] error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/rules/[id]
 */
export async function DELETE(
  request: NextRequest,
  context: RouteParams
): Promise<NextResponse> {
  try {
    const { id } = await context.params;

    const result = await deleteExistingRule(id);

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
    console.error('DELETE /api/rules/[id] error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}
