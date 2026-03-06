/**
 * POST /api/upload/check-owner
 * 업로드 전 owner 불일치 감지 경량 엔드포인트
 * 파일을 파싱하여 identifier 추출 후 fingerprint DB와 비교
 */

import { NextRequest, NextResponse } from 'next/server';
import { parseFile } from '@/lib/loaders';
import {
  checkOwnerFingerprints,
  checkSourceTypeOwner,
} from '@/lib/repositories/fingerprints.repo';
import { matchOwnerByName } from '@/lib/upload/ownerNameMatcher';
import type { Owner, OwnerMismatchWarning } from '@/types';
import { OWNER_NAMES } from '@/lib/ingestion/constants';

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const owner = (formData.get('owner') as Owner) || 'husband';
    const password = formData.get('password') as string | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: '파일이 없습니다.' },
        { status: 400 }
      );
    }

    // 파일 파싱 (identifier 추출용)
    const buffer = await file.arrayBuffer();
    const parseResult = await parseFile(buffer, {
      fileName: file.name,
      owner,
      password: password || undefined,
    });

    if (!parseResult.success) {
      // 파싱 실패 시 경고 없이 통과 (업로드 단계에서 에러 처리)
      return NextResponse.json({ success: true, warning: null });
    }

    let warning: OwnerMismatchWarning | null = null;

    // 1. identifier 기반 체크
    if (parseResult.identifiers && parseResult.identifiers.length > 0) {
      const mismatch = await checkOwnerFingerprints(
        parseResult.identifiers,
        parseResult.source_type,
        owner
      );

      if (mismatch) {
        warning = {
          detectedOwner: mismatch.mismatchOwner,
          currentOwner: owner,
          sourceType: parseResult.source_type,
          identifierDisplay: mismatch.identifierDisplay,
        };
      }
    }

    // 2. identifier가 없거나 일치하면 source_type fallback 체크
    if (!warning && (!parseResult.identifiers || parseResult.identifiers.length === 0)) {
      const fallbackOwner = await checkSourceTypeOwner(parseResult.source_type, owner);
      if (fallbackOwner) {
        warning = {
          detectedOwner: fallbackOwner,
          currentOwner: owner,
          sourceType: parseResult.source_type,
          identifierDisplay: parseResult.source_type,
        };
      }
    }

    // 3. 이름 기반 체크 (Step 1, 2에서 warning 없을 때만)
    if (!warning && parseResult.names && parseResult.names.length > 0) {
      const nameMismatch = matchOwnerByName(parseResult.names, owner);
      if (nameMismatch) {
        warning = {
          detectedOwner: nameMismatch.detectedOwner,
          currentOwner: owner,
          sourceType: parseResult.source_type,
          identifierDisplay: `이름: ${nameMismatch.matchedName}`,
        };
      }
    }

    return NextResponse.json({ success: true, warning });
  } catch (error) {
    console.error('Owner check failed:', error);
    // 에러 시 경고 없이 통과 (업로드를 차단하면 안 됨)
    return NextResponse.json({ success: true, warning: null });
  }
}
