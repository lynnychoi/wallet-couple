/**
 * POST /api/upload
 * 파일 업로드 및 파싱 API
 * AI 카테고리 분류 포함
 * 파일 정보를 uploaded_files 테이블에 저장
 */

import { NextRequest, NextResponse } from 'next/server';
import { parseFile } from '@/lib/loaders';
import {
  createUploadedFile,
  createTransactionsWithFileId,
  updateFileTransactionCount,
} from '@/lib/supabase/queries';
import { createActionHistory } from '@/lib/repositories/action-history.repo';
import { createManualEntries } from '@/lib/repositories/manual-entries.repo';
import { classifyTransactions, classifyIncomeTransactions, applyMerchantNameMappings } from '@/lib/classifier';
import { filterTransactionsByIgnorePatterns } from '@/lib/patterns/ignore';
import { filterTransactionsByThreshold } from '@/lib/ingestion/threshold';
import { supabase } from '@/lib/supabase/client';
import { applyRules } from '@/lib/rules';
import type { CreateTransactionDto, Owner, Category } from '@/types';
import { OWNER_NAMES } from '@/lib/ingestion/constants';
import {
  extractBillingMonthFromFilename,
  extractBillingMonthFromTransactions,
  generateDisplayName,
} from '@/lib/ingestion/billing';
import { buildManualTransactions } from '@/lib/ingestion/manual';
import {
  prepareClassificationInputs,
  mergeCategoryMaps,
} from '@/lib/ingestion/classify';
import { buildTransactionsWithFileId } from '@/lib/ingestion/transform';

/**
 * 금액 임계값으로 건너뛴 거래의 ignore_patterns + action_history 기록
 */
async function recordThresholdSkips(
  skippedTransactions: import('@/types').ParsedTransaction[],
  thresholdType: 'income' | 'expense',
  thresholdValue: number,
  owner: Owner
): Promise<void> {
  if (skippedTransactions.length === 0 || thresholdValue === 0) return;

  const label = thresholdType === 'income' ? '소득' : '지출';
  const formattedAmount = thresholdValue.toLocaleString('ko-KR');
  const patternText = `${label} ${formattedAmount}원 미만`;

  try {
    // 기존 ignore_pattern 찾기 (동일 패턴 + owner)
    const { data: existing } = await supabase
      .from('ignore_patterns')
      .select('id, match_count')
      .eq('pattern', patternText)
      .eq('pattern_type', 'amount')
      .eq('owner', owner)
      .single();

    let ignorePatternId: string;

    if (existing) {
      // 기존 패턴의 match_count 증가
      const newCount = (existing.match_count || 0) + skippedTransactions.length;
      await supabase
        .from('ignore_patterns')
        .update({ match_count: newCount })
        .eq('id', existing.id);
      ignorePatternId = existing.id;
    } else {
      // 새 ignore_pattern 생성
      const { data: newPattern, error } = await supabase
        .from('ignore_patterns')
        .insert({
          pattern: patternText,
          description: `업로드 시 ${label} ${formattedAmount}원 미만 거래 자동 무시`,
          pattern_type: 'amount',
          owner,
          match_count: skippedTransactions.length,
        })
        .select()
        .single();

      if (error || !newPattern) {
        console.error('임계값 ignore_pattern 생성 실패:', error?.message);
        return;
      }
      ignorePatternId = newPattern.id;
    }

    // action_history 기록 (건너뛴 거래들)
    const historyRecords = skippedTransactions.map(tx => ({
      action_type: 'mapping_apply',
      entity_type: 'transaction',
      entity_id: null,
      description: `금액 기준 미만 무시: "${patternText}"`,
      previous_data: {
        merchant_name: tx.merchant,
        category: tx.category || '미분류',
        amount: tx.amount,
        transaction_date: tx.date,
        transaction_type: tx.transaction_type || 'expense',
      },
      new_data: { is_skipped: true },
      mapping_id: ignorePatternId,
      owner,
    }));

    const { error: historyError } = await supabase
      .from('action_history')
      .insert(historyRecords);

    if (historyError) {
      console.error('임계값 action_history 저장 실패:', historyError.message);
    }
  } catch (err) {
    console.error('임계값 건너뛰기 기록 예외:', err);
  }
}

/** 업로드 응답 타입 */
interface UploadResponse {
  success: boolean;
  message: string;
  results: {
    fileName: string;
    displayName: string;
    sourceType: string;
    parsed: number;
    inserted: number;
    duplicates: number;
    error?: string;
    error_code?: string;
  }[];
  totalInserted: number;
  totalDuplicates: number;
}


export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const formData = await request.formData();
    const files = formData.getAll('files') as File[];
    const owner = (formData.get('owner') as Owner) || 'husband';
    const password = formData.get('password') as string | null;

    if (!files || files.length === 0) {
      return NextResponse.json(
        { success: false, message: '파일이 없습니다.' },
        { status: 400 }
      );
    }

    if (owner !== 'husband' && owner !== 'wife') {
      return NextResponse.json(
        { success: false, message: 'owner는 husband 또는 wife여야 합니다.' },
        { status: 400 }
      );
    }

    const results: UploadResponse['results'] = [];
    let totalInserted = 0;
    let totalDuplicates = 0;

    for (const file of files) {
      const fileName = file.name;

      try {
        const buffer = await file.arrayBuffer();

        // 파일 내용을 base64로 인코딩 (다운로드용)
        const fileContentBase64 = Buffer.from(buffer).toString('base64');

        const parseResult = await parseFile(buffer, {
          fileName,
          owner,
          password: password || undefined,
        });

        if (!parseResult.success) {
          results.push({
            fileName,
            displayName: fileName,
            sourceType: parseResult.source_type,
            parsed: 0,
            inserted: 0,
            duplicates: 0,
            error: parseResult.error,
            error_code: parseResult.error_code,
          });
          continue;
        }

        // 직접입력 파일 처리 (별도 로직)
        if (parseResult.source_type === '직접입력') {
          const ownerName = OWNER_NAMES[owner];
          const displayName = `${ownerName}_직접입력.xlsx`;

          // 직접입력은 파일 레코드 생성 없이 거래만 저장
          const transactionsToInsert: CreateTransactionDto[] = buildManualTransactions(
            parseResult.data,
            owner
          );

          const insertResult = await createManualEntries(transactionsToInsert);

          if (insertResult.error) {
            results.push({
              fileName,
              displayName,
              sourceType: '직접입력',
              parsed: parseResult.data.length,
              inserted: 0,
              duplicates: 0,
              error: insertResult.error,
            });
            continue;
          }

          const { inserted, duplicates } = insertResult.data!;

          // 히스토리 기록
          if (inserted > 0) {
            await createActionHistory({
              action_type: 'upload',
              entity_type: 'transactions',
              description: `직접입력 업로드 (${ownerName}, ${inserted}건)`,
              new_data: {
                source_type: '직접입력',
                inserted,
                duplicates,
              },
              owner,
            });
          }

          totalInserted += inserted;
          totalDuplicates += duplicates;

          results.push({
            fileName,
            displayName,
            sourceType: '직접입력',
            parsed: parseResult.data.length,
            inserted,
            duplicates,
          });
          continue;
        }

        // 청구월 추출 (거래 내역 기준 최신 월 우선, 없으면 파일명에서 추출)
        // 10-11월 내용이 있으면 11월이 되어야 함
        const billingMonth =
          extractBillingMonthFromTransactions(parseResult.data) ||
          extractBillingMonthFromFilename(fileName);

        // 표시용 파일 이름 생성
        const displayName = generateDisplayName(
          fileName,
          parseResult.source_type,
          owner,
          billingMonth
        );

        // 파일 정보 저장
        const fileResult = await createUploadedFile({
          original_filename: fileName,
          display_name: displayName,
          owner,
          source_type: parseResult.source_type,
          billing_month: billingMonth || undefined,
          transaction_count: 0,
          billing_total: parseResult.billing_total, // 이용대금명세서상의 청구 총액
          file_content: fileContentBase64, // 다운로드용 파일 내용
        });

        if (fileResult.error || !fileResult.data) {
          results.push({
            fileName,
            displayName,
            sourceType: parseResult.source_type,
            parsed: parseResult.data.length,
            inserted: 0,
            duplicates: 0,
            error: fileResult.error || '파일 정보 저장 실패',
          });
          continue;
        }

        const fileId = fileResult.data.id;

        // 이용처명 매핑 적용 (owner별 필터링)
        const mappedData = await applyMerchantNameMappings(parseResult.data, owner);

        // 은행 소스인 경우 룰 엔진 적용
        const isBankSource = parseResult.source_type === '우리은행';
        let filtered = mappedData;
        let ruleAppliedCategories: Map<number, Category> = new Map();
        let ruleAppliedMerchants: Map<number, string> = new Map();

        if (isBankSource) {
          // 은행 거래: 룰 엔진으로 분류
          const ruleResults = await applyRules(mappedData, owner, parseResult.source_type);

          // 무시되지 않은 거래만 필터링
          filtered = [];
          for (let i = 0; i < ruleResults.length; i++) {
            const result = ruleResults[i];
            if (!result.isIgnored) {
              // 원본 거래에 룰 결과 반영
              const tx = { ...result.transaction };

              // 룰이 카테고리를 결정했으면 저장
              if (result.appliedRules.some(r => r.action_category)) {
                ruleAppliedCategories.set(i, result.finalCategory!);
              }

              // 룰이 이용처명을 결정했으면 저장
              if (result.appliedRules.some(r => r.action_merchant_name)) {
                ruleAppliedMerchants.set(i, result.finalMerchantName!);
                tx.merchant = result.finalMerchantName!;
              }

              filtered.push(tx);
            }
          }
        } else {
          // 카드 등 다른 소스: 기존 무시 패턴 적용
          const ignoreResult = await filterTransactionsByIgnorePatterns(
            mappedData,
            owner
          );
          filtered = ignoreResult.filtered;
        }

        // 금액 임계값 필터링 (은행/카드 모두 적용)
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

        // 필터링된 거래만 AI 분류 대상으로
        const prep = prepareClassificationInputs(filtered, 'all');
        const { expenseInputs, incomeInputs, installmentIndices } = prep;

        // 지출/소득 각각 분류
        let categoryMap: Map<number, Category> = new Map();
        try {
          let expenseMap: Map<number, Category> = new Map();
          let incomeMap: Map<number, Category> = new Map();

          // 룰이 카테고리를 결정하지 않은 거래만 AI 분류
          const expenseInputsFiltered = expenseInputs.filter(
            (input) => !ruleAppliedCategories.has(input.index)
          );
          const incomeInputsFiltered = incomeInputs.filter(
            (input) => !ruleAppliedCategories.has(input.index)
          );

          if (expenseInputsFiltered.length > 0) {
            expenseMap = await classifyTransactions(expenseInputsFiltered, undefined, undefined, owner);
          }
          if (incomeInputsFiltered.length > 0) {
            incomeMap = await classifyIncomeTransactions(incomeInputsFiltered, undefined, undefined, owner);
          }

          // AI 분류 결과와 룰 적용 결과 병합
          categoryMap = mergeCategoryMaps(expenseMap, incomeMap);

          // 룰이 결정한 카테고리를 최종 결과에 반영
          for (const [index, category] of ruleAppliedCategories) {
            categoryMap.set(index, category);
          }
        } catch (error) {
          console.error('AI 분류 실패, 기본 카테고리 사용:', error);

          // AI 실패 시에도 룰 적용 카테고리는 유지
          for (const [index, category] of ruleAppliedCategories) {
            categoryMap.set(index, category);
          }
        }

        // DB에 저장할 데이터 준비 (file_id 포함)
        const transactionsToInsert = buildTransactionsWithFileId({
          mappedData: filtered, // 무시 패턴이 적용된 거래만
          originalData: parseResult.data,
          categoryMap,
          installmentIndices,
          billingMonth,
          sourceType: parseResult.source_type,
          owner,
          fileId,
        });

        // DB에 저장
        const insertResult = await createTransactionsWithFileId(transactionsToInsert);

        if (insertResult.error) {
          results.push({
            fileName,
            displayName,
            sourceType: parseResult.source_type,
            parsed: parseResult.data.length,
            inserted: 0,
            duplicates: 0,
            error: insertResult.error,
          });
          continue;
        }

        const { inserted, duplicates } = insertResult.data!;

        // 파일의 실제 거래 건수 업데이트
        await updateFileTransactionCount(fileId, inserted);

        // 히스토리 기록
        if (inserted > 0) {
          await createActionHistory({
            action_type: 'upload',
            entity_type: 'file',
            entity_id: fileId,
            description: `"${displayName}" 업로드 (${inserted}건)`,
            new_data: {
              file_id: fileId,
              display_name: displayName,
              source_type: parseResult.source_type,
              inserted,
              duplicates,
            },
            owner,
          });
        }

        totalInserted += inserted;
        totalDuplicates += duplicates;

        results.push({
          fileName,
          displayName,
          sourceType: parseResult.source_type,
          parsed: parseResult.data.length,
          inserted,
          duplicates,
        });
      } catch (err) {
        results.push({
          fileName,
          displayName: fileName,
          sourceType: '기타',
          parsed: 0,
          inserted: 0,
          duplicates: 0,
          error: String(err),
        });
      }
    }

    const response: UploadResponse = {
      success: true,
      message: `${files.length}개 파일 처리 완료: ${totalInserted}건 추가, ${totalDuplicates}건 중복`,
      results,
      totalInserted,
      totalDuplicates,
    };

    return NextResponse.json(response);
  } catch (err) {
    return NextResponse.json(
      { success: false, message: `서버 오류: ${String(err)}` },
      { status: 500 }
    );
  }
}
