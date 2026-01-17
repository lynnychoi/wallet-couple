/**
 * GET /api/categories - 카테고리 목록 조회
 * POST /api/categories - 새 카테고리 생성
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  getCategories,
  createNewCategory,
} from '@/lib/services/categories.service';
import type { TransactionType, Owner } from '@/types';

/**
 * GET /api/categories
 * 쿼리 파라미터:
 * - transactionType: 'expense' | 'income' (선택)
 * - activeOnly: boolean (기본: true)
 * - owner: Owner (선택)
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);

    const transactionType = searchParams.get('transactionType') as TransactionType | null;
    const activeOnly = searchParams.get('activeOnly') !== 'false';
    const owner = searchParams.get('owner') as Owner | null;

    const result = await getCategories({
      transactionType: transactionType || undefined,
      activeOnly,
      owner,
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
    console.error('GET /api/categories error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * POST /api/categories
 * 바디: CreateCategoryDto
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();

    // 필수 필드 검증
    if (!body.name) {
      return NextResponse.json(
        { success: false, error: 'name은 필수입니다.' },
        { status: 400 }
      );
    }

    if (!body.transaction_type) {
      return NextResponse.json(
        { success: false, error: 'transaction_type은 필수입니다.' },
        { status: 400 }
      );
    }

    if (!body.chart_color) {
      return NextResponse.json(
        { success: false, error: 'chart_color는 필수입니다.' },
        { status: 400 }
      );
    }

    if (!body.badge_class) {
      return NextResponse.json(
        { success: false, error: 'badge_class는 필수입니다.' },
        { status: 400 }
      );
    }

    const result = await createNewCategory(body);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: true, data: result.data },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/categories error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}
