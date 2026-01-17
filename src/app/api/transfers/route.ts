/**
 * GET /api/transfers - 이체 후보 조회
 * POST /api/transfers - 이체 쌍 연결
 * DELETE /api/transfers - 이체 연결 해제
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  findTransferCandidatesInPeriod,
  linkTransferPair,
  unlinkTransferPair,
  autoLinkTransfers,
} from '@/lib/rules';
import type { Owner } from '@/types';

/**
 * GET /api/transfers
 * 쿼리 파라미터:
 * - owner: Owner (필수)
 * - startDate: string (필수, YYYY-MM-DD)
 * - endDate: string (필수, YYYY-MM-DD)
 * - minAmount: number (선택, 기본: 10000)
 * - minConfidence: number (선택, 기본: 50)
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);

    const owner = searchParams.get('owner') as Owner;
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');

    if (!owner) {
      return NextResponse.json(
        { success: false, error: 'owner 파라미터가 필요합니다.' },
        { status: 400 }
      );
    }

    if (!startDate || !endDate) {
      return NextResponse.json(
        { success: false, error: 'startDate와 endDate 파라미터가 필요합니다.' },
        { status: 400 }
      );
    }

    const minAmount = parseInt(searchParams.get('minAmount') || '10000', 10);
    const minConfidence = parseInt(searchParams.get('minConfidence') || '50', 10);

    const result = await findTransferCandidatesInPeriod(
      owner,
      startDate,
      endDate,
      { minAmount, minConfidence }
    );

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result.candidates,
    });
  } catch (error) {
    console.error('GET /api/transfers error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * POST /api/transfers
 * 바디:
 * - withdrawalId: string (필수) - 출금 거래 ID
 * - depositId: string (필수) - 입금 거래 ID
 *
 * 또는 자동 연결:
 * - auto: true
 * - owner: Owner (필수)
 * - startDate: string (필수)
 * - endDate: string (필수)
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();

    // 자동 연결 모드
    if (body.auto === true) {
      const { owner, startDate, endDate, minAmount, minConfidence } = body;

      if (!owner || !startDate || !endDate) {
        return NextResponse.json(
          { success: false, error: 'owner, startDate, endDate가 필요합니다.' },
          { status: 400 }
        );
      }

      const result = await autoLinkTransfers(
        owner as Owner,
        startDate,
        endDate,
        { minAmount, minConfidence }
      );

      if (!result.success) {
        return NextResponse.json(
          { success: false, error: result.error },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        data: {
          linkedCount: result.linkedCount,
          candidates: result.candidates,
        },
      });
    }

    // 수동 연결 모드
    const { withdrawalId, depositId } = body;

    if (!withdrawalId || !depositId) {
      return NextResponse.json(
        { success: false, error: 'withdrawalId와 depositId가 필요합니다.' },
        { status: 400 }
      );
    }

    const result = await linkTransferPair(withdrawalId, depositId);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        transferGroupKey: result.transferGroupKey,
      },
    }, { status: 201 });
  } catch (error) {
    console.error('POST /api/transfers error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/transfers
 * 바디:
 * - transferGroupKey: string (필수) - 이체 그룹 키
 */
export async function DELETE(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const { transferGroupKey } = body;

    if (!transferGroupKey) {
      return NextResponse.json(
        { success: false, error: 'transferGroupKey가 필요합니다.' },
        { status: 400 }
      );
    }

    const result = await unlinkTransferPair(transferGroupKey);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error('DELETE /api/transfers error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}
