/**
 * GET /api/rules - 룰 목록 조회
 * POST /api/rules - 새 룰 생성
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  getRules,
  createNewRule,
} from '@/lib/rules';
import type { CreateBankRuleDto, Owner, SourceType } from '@/types';

/**
 * GET /api/rules
 * 쿼리 파라미터:
 * - owner: Owner (필수)
 * - enabledOnly: boolean (기본: true)
 * - sourceType: SourceType (선택)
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

    const enabledOnly = searchParams.get('enabledOnly') !== 'false';
    const sourceType = searchParams.get('sourceType') as SourceType | undefined;

    const result = await getRules(owner, { enabledOnly, sourceType });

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
    console.error('GET /api/rules error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * POST /api/rules
 * 바디: CreateBankRuleDto
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json() as CreateBankRuleDto;

    // 필수 필드 검증
    if (!body.owner) {
      return NextResponse.json(
        { success: false, error: 'owner는 필수입니다.' },
        { status: 400 }
      );
    }

    if (!body.name) {
      return NextResponse.json(
        { success: false, error: 'name은 필수입니다.' },
        { status: 400 }
      );
    }

    if (!body.match_field || !body.match_type || !body.match_value) {
      return NextResponse.json(
        { success: false, error: 'match_field, match_type, match_value는 필수입니다.' },
        { status: 400 }
      );
    }

    const result = await createNewRule(body);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result.data,
    }, { status: 201 });
  } catch (error) {
    console.error('POST /api/rules error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}
