/**
 * 전체 초기화 API
 * DELETE /api/reset - 모든 데이터를 초기 상태로 복원
 *
 * Query params:
 * - preserveCustomizations: 'true' | 'false' (default: 'false')
 *   사용자 커스텀 설정 유지 여부 (카테고리 매핑, 이용처명 매핑 등)
 * - preserveOwner: 'husband' | 'wife' (optional)
 *   지정 시 해당 owner의 데이터/설정은 유지
 *
 * 하위 호환성을 위해 preserveMappings 파라미터도 지원합니다.
 */

import { NextResponse } from 'next/server';
import { resetAllData } from '@/lib/supabase/queries';
import { OWNER_NAMES } from '@/lib/ingestion/constants';
import type { Owner } from '@/types';

export async function DELETE(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);

    // 새로운 파라미터명 우선, 하위 호환성을 위해 기존 파라미터도 지원
    const preserveCustomizations =
      searchParams.get('preserveCustomizations') === 'true' ||
      searchParams.get('preserveMappings') === 'true';

    // preserveOwner 파라미터 (계정별 선택적 초기화)
    const preserveOwnerParam = searchParams.get('preserveOwner');
    const preserveOwner: Owner | undefined =
      preserveOwnerParam === 'husband' || preserveOwnerParam === 'wife'
        ? preserveOwnerParam
        : undefined;

    const result = await resetAllData(preserveCustomizations, preserveOwner);

    if (result.error) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    let message = '모든 데이터가 초기화되었습니다.';
    if (preserveOwner) {
      const deletedOwnerName = preserveOwner === 'husband' ? OWNER_NAMES.wife : OWNER_NAMES.husband;
      message = `${deletedOwnerName} 계정 데이터가 초기화되었습니다.`;
    }
    if (preserveCustomizations) {
      message += ' (사용자 설정 유지)';
    }

    return NextResponse.json({
      success: true,
      message,
      deleted: result.data?.deleted,
      preservedCustomizations: preserveCustomizations,
      preservedOwner: preserveOwner,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: String(err) },
      { status: 500 }
    );
  }
}
