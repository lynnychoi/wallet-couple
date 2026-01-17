/**
 * GET /api/categories/[id] - 카테고리 단건 조회
 * PATCH /api/categories/[id] - 카테고리 수정
 * DELETE /api/categories/[id] - 카테고리 삭제
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  getCategory,
  updateExistingCategory,
  softDeleteCategory,
  hardDeleteCategory,
  getCategoryTransactionCount,
} from '@/lib/services/categories.service';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/categories/[id]
 * 쿼리 파라미터:
 * - includeCount: boolean (기본: false) - 거래 수 포함 여부
 */
export async function GET(
  request: NextRequest,
  context: RouteParams
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const includeCount = searchParams.get('includeCount') === 'true';

    const result = await getCategory(id);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 404 }
      );
    }

    let transactionCount: number | undefined;
    if (includeCount && result.data) {
      const countResult = await getCategoryTransactionCount(result.data.name);
      if (countResult.success) {
        transactionCount = countResult.data;
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        ...result.data,
        transactionCount,
      },
    });
  } catch (error) {
    console.error('GET /api/categories/[id] error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/categories/[id]
 * 바디: UpdateCategoryDto
 */
export async function PATCH(
  request: NextRequest,
  context: RouteParams
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const result = await updateExistingCategory(id, body);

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
    console.error('PATCH /api/categories/[id] error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/categories/[id]
 * 쿼리 파라미터:
 * - replacementCategory: string (필수) - 거래를 이동할 대체 카테고리명
 * - hard: boolean (기본: false) - true면 완전 삭제
 */
export async function DELETE(
  request: NextRequest,
  context: RouteParams
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);

    const replacementCategory = searchParams.get('replacementCategory');
    if (!replacementCategory) {
      return NextResponse.json(
        { success: false, error: 'replacementCategory 파라미터가 필요합니다.' },
        { status: 400 }
      );
    }

    const hard = searchParams.get('hard') === 'true';

    const result = hard
      ? await hardDeleteCategory(id, replacementCategory)
      : await softDeleteCategory(id, replacementCategory);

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
    console.error('DELETE /api/categories/[id] error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}
