/**
 * /api/mappings/history
 * 매핑 관련 히스토리 조회 API
 */

import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';

interface TransactionDetail {
  id: string;
  transaction_date: string;
  merchant_name: string;
  category: string;
  amount: number;
}

interface AffectedTransaction {
  historyId: string;
  transactionId: string;
  transactionDate: string;
  originalMerchantName: string;
  originalCategory: string;
  newMerchantName: string;
  newCategory: string;
  amount: number;
  createdAt: string;
}

/**
 * GET /api/mappings/history
 * 특정 매핑의 히스토리 조회 (영향받은 트랜잭션 상세 포함)
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const mappingId = searchParams.get('mappingId');
    const type = searchParams.get('type') as 'category' | 'merchant' | 'ignore' | null;

    if (!mappingId || !type) {
      return NextResponse.json(
        { success: false, error: 'mappingId와 type이 필요합니다.' },
        { status: 400 }
      );
    }

    // 1. 이 매핑으로 인해 영향받은 트랜잭션 히스토리 조회
    const { data: transactionHistory, error: txError } = await supabase
      .from('action_history')
      .select('*')
      .eq('action_type', 'mapping_apply')
      .eq('mapping_id', mappingId)
      .order('created_at', { ascending: false });

    if (txError) {
      console.error('트랜잭션 히스토리 조회 오류:', txError.message);
    }

    // 2. 트랜잭션 상세 정보 조회 (금액, 날짜 포함)
    const transactionIds = (transactionHistory || [])
      .map(h => h.entity_id)
      .filter(Boolean);

    let transactionDetails: Record<string, TransactionDetail> = {};
    if (transactionIds.length > 0) {
      const { data: transactions } = await supabase
        .from('transactions')
        .select('id, transaction_date, merchant_name, category, amount')
        .in('id', transactionIds);

      if (transactions) {
        transactionDetails = transactions.reduce((acc, tx) => {
          acc[tx.id] = tx as TransactionDetail;
          return acc;
        }, {} as Record<string, TransactionDetail>);
      }
    }

    // 3. 영향받은 트랜잭션 목록 구성
    // DB에 없는 거래(임계값 건너뛰기 등)는 previous_data에서 정보 추출
    const affectedTransactions: AffectedTransaction[] = (transactionHistory || []).map(history => {
      const prevData = history.previous_data as Record<string, unknown> | null;
      const newData = history.new_data as Record<string, unknown> | null;
      const txDetail = transactionDetails[history.entity_id || ''];

      return {
        historyId: history.id,
        transactionId: history.entity_id || '',
        transactionDate: txDetail?.transaction_date
          || (prevData?.transaction_date as string) || '',
        originalMerchantName: (prevData?.merchant_name as string) || '',
        originalCategory: (prevData?.category as string) || '',
        newMerchantName: (newData?.merchant_name as string) || txDetail?.merchant_name || '',
        newCategory: (newData?.category as string) || txDetail?.category || '',
        amount: txDetail?.amount || (prevData?.amount as number) || 0,
        createdAt: history.created_at,
      };
    });

    // 4. 매핑 생성 시간 (첫 번째 적용 시간)
    const mappingCreatedAt = transactionHistory?.[transactionHistory.length - 1]?.created_at || '';

    return NextResponse.json({
      success: true,
      data: {
        affectedTransactions,
        totalCount: affectedTransactions.length,
        mappingCreatedAt,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(err)}` },
      { status: 500 }
    );
  }
}
