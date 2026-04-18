/**
 * GET /api/transactions/by-file/[fileId]  특정 파일의 거래 내역 조회
 * DELETE /api/transactions/by-file/[fileId] 특정 파일의 거래 내역 전체 삭제
 */

import { NextRequest, NextResponse } from 'next/server';
import { getTransactionsByFileId } from '@/lib/supabase/queries';
import { supabase } from '@/lib/supabase/client';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fileId: string }> }
): Promise<NextResponse> {
  try {
    const { fileId } = await params;

    if (!fileId) {
      return NextResponse.json(
        { error: 'fileId가 필요합니다.' },
        { status: 400 }
      );
    }

    const result = await getTransactionsByFileId(fileId);

    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: 500 }
      );
    }

    return NextResponse.json({ data: result.data });
  } catch (err) {
    return NextResponse.json(
      { error: String(err) },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/transactions/by-file/[fileId]
 * 업로드 취소 시 해당 파일의 거래 내역 전체 삭제
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ fileId: string }> }
): Promise<NextResponse> {
  try {
    const { fileId } = await params;

    if (!fileId) {
      return NextResponse.json({ error: 'fileId가 필요합니다.' }, { status: 400 });
    }

    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('file_id', fileId)
      .eq('is_deleted', false);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
