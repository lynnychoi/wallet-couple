/**
 * POST /api/upload-vestmail
 * VestMail 브라우저 복호화 후 파싱된 데이터 업로드 API
 *
 * 클라이언트에서 VestMail HTML을 브라우저로 복호화한 후
 * 파싱된 거래 데이터를 받아 AI 분류 및 저장
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  createUploadedFile,
  createTransactionsWithFileId,
  updateFileTransactionCount,
  deleteUploadedFile,
} from '@/lib/supabase/queries';
import { createActionHistory } from '@/lib/repositories/action-history.repo';
import { classifyTransactions, classifyIncomeTransactions, applyMerchantNameMappings } from '@/lib/classifier';
import type { ParsedTransaction, Owner, Category } from '@/types';
import { OWNER_NAMES } from '@/lib/ingestion/constants';
import {
  extractBillingMonthFromTransactions,
  generateDisplayName,
} from '@/lib/ingestion/billing';
import {
  prepareClassificationInputs,
  mergeCategoryMaps,
} from '@/lib/ingestion/classify';
import { buildTransactionsWithFileId } from '@/lib/ingestion/transform';
import { filterTransactionsByThreshold, recordThresholdSkips } from '@/lib/ingestion/threshold';
import { filterTransactionsByIgnorePatterns } from '@/lib/patterns/ignore';

interface VestmailUploadRequest {
  transactions: ParsedTransaction[];
  owner: Owner;
  fileName: string;
  totalAmount: number;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body: VestmailUploadRequest = await request.json();
    const { transactions, owner, fileName, totalAmount } = body;

    if (!transactions || transactions.length === 0) {
      return NextResponse.json(
        { success: false, error: '거래 내역이 없습니다.' },
        { status: 400 }
      );
    }

    const sourceType = '우리은행';
    const billingMonth = extractBillingMonthFromTransactions(transactions);
    const displayName = generateDisplayName(
      fileName || 'vestmail.html',
      sourceType,
      owner,
      billingMonth
    );

    // 1. 파일 정보 저장
    // 우리은행은 카드가 아니므로 청구금액(billing_total)이 없음
    const fileResult = await createUploadedFile({
      original_filename: fileName || 'vestmail.html',
      display_name: displayName,
      owner,
      source_type: sourceType,
      billing_month: billingMonth || undefined,
      transaction_count: 0,
      billing_total: undefined, // 은행은 청구금액 없음
    });

    if (fileResult.error || !fileResult.data) {
      return NextResponse.json(
        { success: false, error: fileResult.error || '파일 정보 저장 실패' },
        { status: 500 }
      );
    }

    const fileId = fileResult.data.id;

    try {
      // 2. 이용처명 매핑 적용
      const mappedData = await applyMerchantNameMappings(transactions);

      // 2.5. 무시 패턴 필터링
      const ignoreResult = await filterTransactionsByIgnorePatterns(mappedData, owner);
      let filtered = ignoreResult.filtered;

      // 2.6. 금액 임계값 필터링
      const thresholdResult = await filterTransactionsByThreshold(filtered, owner);
      filtered = thresholdResult.filtered;

      // 임계값으로 건너뛴 거래 기록
      if (thresholdResult.skippedTransactions.length > 0) {
        const incomeSkipped = thresholdResult.skippedTransactions.filter(
          tx => tx.transaction_type === 'income'
        );
        const expenseSkipped = thresholdResult.skippedTransactions.filter(
          tx => tx.transaction_type !== 'income'
        );

        await Promise.all([
          recordThresholdSkips(incomeSkipped, 'income', thresholdResult.incomeThreshold, owner),
          recordThresholdSkips(expenseSkipped, 'expense', thresholdResult.expenseThreshold, owner),
        ]);
      }

      // 3. AI 분류 준비
      const prep = prepareClassificationInputs(filtered, 'defaultOnly');
      const { expenseInputs, incomeInputs, installmentIndices } = prep;

      // 4. AI 분류 실행
      let categoryMap: Map<number, Category> = new Map();

      try {
        let expenseMap: Map<number, Category> = new Map();
        let incomeMap: Map<number, Category> = new Map();

        if (expenseInputs.length > 0) {
          expenseMap = await classifyTransactions(expenseInputs);
        }

        if (incomeInputs.length > 0) {
          incomeMap = await classifyIncomeTransactions(incomeInputs);
        }

        categoryMap = mergeCategoryMaps(expenseMap, incomeMap);
      } catch (error) {
        console.error('AI 분류 실패, 기본 카테고리 사용:', error);
      }

      // 5. DB에 저장할 데이터 준비
      const transactionsToInsert = buildTransactionsWithFileId({
        mappedData: filtered,
        originalData: transactions,
        categoryMap,
        installmentIndices,
        billingMonth,
        sourceType,
        owner,
        fileId,
      });

      // 6. DB에 저장
      const insertResult = await createTransactionsWithFileId(transactionsToInsert);

      if (insertResult.error) {
        // 롤백: 파일 삭제
        await deleteUploadedFile(fileId);
        return NextResponse.json(
          { success: false, error: insertResult.error },
          { status: 500 }
        );
      }

      const { inserted, duplicates } = insertResult.data!;

      // 7. 0건이어도 파일 유지 (팝업에서 결과 표시 필요)
      if (inserted === 0) {
        await updateFileTransactionCount(fileId, 0);
        return NextResponse.json({
          success: true,
          inserted: 0,
          duplicates,
          displayName,
          sourceType,
          fileId,
        });
      }

      // 8. 파일의 실제 거래 건수 업데이트
      await updateFileTransactionCount(fileId, inserted);

      // 9. 히스토리 기록
      const ownerName = OWNER_NAMES[owner];
      await createActionHistory({
        action_type: 'upload',
        entity_type: 'file',
        entity_id: fileId,
        description: `"${displayName}" 업로드 (${inserted}건, VestMail)`,
        new_data: {
          file_id: fileId,
          display_name: displayName,
          source_type: sourceType,
          inserted,
          duplicates,
          method: 'browser_decrypt',
        },
        owner,
      });

      return NextResponse.json({
        success: true,
        inserted,
        duplicates,
        displayName,
        sourceType,
        fileId,
      });

    } catch (error) {
      // 롤백: 파일 삭제
      await deleteUploadedFile(fileId);
      throw error;
    }

  } catch (err) {
    console.error('VestMail 업로드 오류:', err);
    return NextResponse.json(
      { success: false, error: String(err) },
      { status: 500 }
    );
  }
}
