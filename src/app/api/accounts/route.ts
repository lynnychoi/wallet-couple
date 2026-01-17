/**
 * GET /api/accounts - 계좌 목록 조회
 * POST /api/accounts - 새 계좌 생성
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  getAccounts,
  createNewAccount,
} from '@/lib/rules';
import type { CreateAccountDto, Owner } from '@/types';

/**
 * GET /api/accounts
 * 쿼리 파라미터:
 * - owner: Owner (필수)
 * - activeOnly: boolean (기본: true)
 * - internalOnly: boolean (기본: false)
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

    const activeOnly = searchParams.get('activeOnly') !== 'false';
    const internalOnly = searchParams.get('internalOnly') === 'true';

    const result = await getAccounts(owner, { activeOnly, internalOnly });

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
    console.error('GET /api/accounts error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * POST /api/accounts
 * 바디: CreateAccountDto
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json() as CreateAccountDto;

    // 필수 필드 검증
    if (!body.owner) {
      return NextResponse.json(
        { success: false, error: 'owner는 필수입니다.' },
        { status: 400 }
      );
    }

    if (!body.bank_name) {
      return NextResponse.json(
        { success: false, error: 'bank_name은 필수입니다.' },
        { status: 400 }
      );
    }

    if (!body.account_alias) {
      return NextResponse.json(
        { success: false, error: 'account_alias는 필수입니다.' },
        { status: 400 }
      );
    }

    const result = await createNewAccount(body);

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
    console.error('POST /api/accounts error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}
