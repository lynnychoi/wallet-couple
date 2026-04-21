/**
 * /api/mappings
 * 카테고리 및 이용처명 매핑 관리 API
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  fetchAllMappings,
  saveCategoryMapping,
  createMerchantMappingWithHistory,
  updateCategoryMappingWithHistory,
  updateMerchantMappingWithHistory,
  updateMappingOwnerWithHistory,
  deleteMappingByType,
} from '@/lib/services/mappings.service';
import { isValidCategory } from '@/lib/utils/validation';
import type { Category, Owner } from '@/types';

/**
 * GET /api/mappings
 * 모든 매핑 조회
 * @query owner - 소유자 필터 (husband | wife | 미지정시 전체)
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const ownerParam = searchParams.get('owner');
    const owner: Owner | undefined = ownerParam ? ownerParam as Owner : undefined;

    const result = await fetchAllMappings(owner);

    if (result.error || !result.data) {
      return NextResponse.json(
        { success: false, error: result.error || '매핑 조회 실패' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        categoryMappings: result.data.categoryMappings,
        merchantMappings: result.data.merchantMappings,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(err)}` },
      { status: 500 }
    );
  }
}

interface SaveMappingRequest {
  type?: 'category' | 'merchant';
  // 카테고리 매핑
  merchantName?: string;
  category?: Category;
  // 이용처명 매핑 신규 생성
  originalPattern?: string;
  preferredName?: string;
  owner?: Owner;
}

/**
 * POST /api/mappings
 * 카테고리 매핑 저장 또는 이용처명 매핑 신규 생성
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body: SaveMappingRequest = await request.json();
    const { type, owner } = body;

    if (type === 'merchant') {
      const { originalPattern, preferredName } = body;
      if (!originalPattern || !preferredName) {
        return NextResponse.json(
          { success: false, error: 'originalPattern과 preferredName이 필요합니다.' },
          { status: 400 }
        );
      }
      const result = await createMerchantMappingWithHistory(originalPattern, preferredName, owner ?? null);
      if (result.error) {
        return NextResponse.json({ success: false, error: result.error }, { status: 500 });
      }
      return NextResponse.json({ success: true, data: result.data });
    }

    // 기존 카테고리 매핑 저장
    const { merchantName, category } = body;
    if (!merchantName || !category) {
      return NextResponse.json(
        { success: false, error: 'merchantName과 category가 필요합니다.' },
        { status: 400 }
      );
    }
    if (!isValidCategory(category)) {
      return NextResponse.json(
        { success: false, error: '유효하지 않은 카테고리입니다.' },
        { status: 400 }
      );
    }
    await saveCategoryMapping(merchantName, category, owner);
    return NextResponse.json({ success: true, message: '매핑이 저장되었습니다.' });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(err)}` },
      { status: 500 }
    );
  }
}

interface UpdateMappingRequest {
  type: 'category' | 'merchant';
  id: string;
  category?: Category;
  preferredName?: string;
  newOwner?: Owner | null; // undefined = 변경 안 함, null = 공통
  owner?: Owner;
}

/**
 * PATCH /api/mappings
 * 매핑 수정 (카테고리, 이용처명, owner)
 */
export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    const body: UpdateMappingRequest = await request.json();
    const { type, id, category, preferredName, newOwner } = body;

    if (!type || !id) {
      return NextResponse.json(
        { success: false, error: 'type과 id가 필요합니다.' },
        { status: 400 }
      );
    }

    // owner 변경
    if (newOwner !== undefined) {
      const ownerResult = await updateMappingOwnerWithHistory(type, id, newOwner);
      if (ownerResult.error) {
        return NextResponse.json({ success: false, error: ownerResult.error }, { status: 500 });
      }
    }

    if (type === 'category' && category) {
      if (!isValidCategory(category)) {
        return NextResponse.json(
          { success: false, error: '유효한 category가 필요합니다.' },
          { status: 400 }
        );
      }
      const updateResult = await updateCategoryMappingWithHistory(id, category);
      if (updateResult.error) {
        return NextResponse.json({ success: false, error: updateResult.error }, { status: 500 });
      }
    } else if (type === 'merchant' && preferredName !== undefined) {
      if (!preferredName) {
        return NextResponse.json(
          { success: false, error: 'preferredName이 필요합니다.' },
          { status: 400 }
        );
      }
      const updateResult = await updateMerchantMappingWithHistory(id, preferredName);
      if (updateResult.error) {
        return NextResponse.json({ success: false, error: updateResult.error }, { status: 500 });
      }
    }

    return NextResponse.json({ success: true, message: '매핑이 수정되었습니다.' });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(err)}` },
      { status: 500 }
    );
  }
}

interface DeleteMappingRequest {
  type: 'category' | 'merchant';
  id: string;
  owner?: Owner;
}

/**
 * DELETE /api/mappings
 * 매핑 삭제 (영향받은 트랜잭션 복구 포함)
 * @query owner - 삭제 요청 owner (다른 owner의 매핑은 삭제 불가)
 */
export async function DELETE(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') as 'category' | 'merchant' | null;
    const id = searchParams.get('id');
    const restore = searchParams.get('restore') !== 'false'; // 기본값 true
    const owner = searchParams.get('owner') as Owner | null;

    if (!type || !id) {
      return NextResponse.json(
        { success: false, error: 'type과 id가 필요합니다.' },
        { status: 400 }
      );
    }

    const result = await deleteMappingByType(type, id, restore, owner);
    if (result.error) {
      // 권한 에러 구분
      if (result.error.includes('다른 사용자')) {
        return NextResponse.json(
          { success: false, error: result.error },
          { status: 403 }
        );
      }
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: result.restored > 0
        ? `매핑이 삭제되고 ${result.restored}건의 거래가 복구되었습니다.`
        : '매핑이 삭제되었습니다.',
      restored: result.restored,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(err)}` },
      { status: 500 }
    );
  }
}
