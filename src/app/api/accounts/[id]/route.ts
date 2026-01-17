/**
 * GET /api/accounts/[id] - 계좌 단건 조회
 * PATCH /api/accounts/[id] - 계좌 수정
 * DELETE /api/accounts/[id] - 계좌 삭제
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  getAccount,
  updateExistingAccount,
  disableAccount,
  removeAccount,
} from '@/lib/rules';
import type { UpdateAccountDto } from '@/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/accounts/[id]
 */
export async function GET(
  request: NextRequest,
  context: RouteParams
): Promise<NextResponse> {
  try {
    const { id } = await context.params;

    const result = await getAccount(id);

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
    console.error('GET /api/accounts/[id] error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/accounts/[id]
 * 바디: UpdateAccountDto
 */
export async function PATCH(
  request: NextRequest,
  context: RouteParams
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const body = await request.json() as UpdateAccountDto;

    const result = await updateExistingAccount(id, body);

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
    console.error('PATCH /api/accounts/[id] error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/accounts/[id]
 * 쿼리 파라미터:
 * - hard: boolean (기본: false) - true면 완전 삭제, false면 비활성화
 */
export async function DELETE(
  request: NextRequest,
  context: RouteParams
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const hard = searchParams.get('hard') === 'true';

    const result = hard
      ? await removeAccount(id)
      : await disableAccount(id);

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
    console.error('DELETE /api/accounts/[id] error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}
