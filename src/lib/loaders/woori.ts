/**
 * 우리은행 거래내역 데이터 로더
 *
 * 파일 형식: xls (HTML 테이블 형식)
 * 헤더: No., 거래일시, 적요, 기재내용, 찾으신금액, 맡기신금액, 거래후 잔액, 취급기관, 메모
 *
 * 입금(소득): 맡기신금액 > 0, 찾으신금액 = 0
 * 출금(지출): 찾으신금액 > 0, 맡기신금액 = 0
 *
 * 룰 엔진 연동:
 * - rawDescription: 원본 적요 (예: "체크카드", "CD인출")
 * - rawCounterparty: 원본 기재내용 (예: "스타벅스 강남점", "ATM 출금")
 * - rawMemo: 원본 메모
 * - amountSigned: 부호 있는 금액 (입금: +, 출금: -)
 */

import type { ParsedTransaction, ParseResult, FlowType } from '@/types';
import type { Parser } from './types';

/** 우리은행 컬럼 인덱스 */
const COLUMNS = {
  NO: 0,
  DATE_TIME: 1,
  SUMMARY: 2,        // 적요
  DESCRIPTION: 3,    // 기재내용
  WITHDRAWAL: 4,     // 찾으신금액 (출금)
  DEPOSIT: 5,        // 맡기신금액 (입금)
  BALANCE: 6,        // 거래후 잔액
  BRANCH: 7,         // 취급기관
  MEMO: 8,           // 메모
} as const;

/**
 * 날짜 파싱 (2025.12.31 08:39 -> 2025-12-31)
 */
function parseDate(dateStr: string): string {
  if (!dateStr) return '';

  // "2025.12.31 08:39" 형식
  const match = dateStr.match(/(\d{4})\.(\d{2})\.(\d{2})/);
  if (match) {
    return `${match[1]}-${match[2]}-${match[3]}`;
  }

  return '';
}

/**
 * 적요(summary)에서 이용처 이름 결정
 * - CD 거래(ATM 인출)인 경우 "ATM 인출"로 표시
 */
function getMerchantName(summary: string, description: string): string {
  // 적요에 "CD"가 포함되어 있으면 ATM 인출
  if (summary.toUpperCase().includes('CD')) {
    return 'ATM 인출';
  }
  return description || summary;
}

/**
 * 헤더 행 인덱스 찾기
 */
function findHeaderRowIndex(data: unknown[][]): number {
  for (let i = 0; i < Math.min(10, data.length); i++) {
    const row = data[i];
    if (!row) continue;
    const rowStr = (row as (string | number)[]).map(c => String(c)).join(' ');
    if (rowStr.includes('거래일시') && rowStr.includes('적요') && rowStr.includes('기재내용')) {
      return i;
    }
  }
  return -1;
}

export class WooriParser implements Parser {
  sourceType = '우리은행' as const;

  canParse(fileName: string, headers: string[]): boolean {
    // 파일명 체크
    const lowerFileName = fileName.toLowerCase();
    if (lowerFileName.includes('거래내역') && lowerFileName.includes('.xls')) {
      return true;
    }

    // 헤더 체크
    const headerStr = headers.join(' ');
    if (
      headerStr.includes('거래내역조회') ||
      (headerStr.includes('거래일시') && headerStr.includes('찾으신금액') && headerStr.includes('맡기신금액'))
    ) {
      return true;
    }

    return false;
  }

  parse(allData: unknown[][][], fileName: string): ParseResult {
    const transactions: ParsedTransaction[] = [];
    let totalAmount = 0;

    // 첫 번째 시트만 처리
    const data = allData[0];
    if (!data || data.length === 0) {
      return {
        success: false,
        data: [],
        source_type: this.sourceType,
        total_amount: 0,
        error: '데이터가 없습니다.',
      };
    }

    const headerRowIdx = findHeaderRowIndex(data as unknown[][]);
    if (headerRowIdx < 0) {
      return {
        success: false,
        data: [],
        source_type: this.sourceType,
        total_amount: 0,
        error: '헤더 행을 찾을 수 없습니다.',
      };
    }

    // 데이터 행 처리
    for (let i = headerRowIdx + 1; i < data.length; i++) {
      const row = data[i] as (string | number)[];
      if (!row || row.length < 6) continue;

      const dateTime = String(row[COLUMNS.DATE_TIME] || '');
      const summary = String(row[COLUMNS.SUMMARY] || '');
      const description = String(row[COLUMNS.DESCRIPTION] || '');
      const withdrawal = Number(row[COLUMNS.WITHDRAWAL]) || 0;
      const deposit = Number(row[COLUMNS.DEPOSIT]) || 0;
      const memo = String(row[COLUMNS.MEMO] || '');

      // 날짜 파싱
      const date = parseDate(dateTime);
      if (!date) continue;

      // 이용처 결정 (CD 거래 → ATM 인출) - 기본 로직, 룰 엔진이 덮어쓸 수 있음
      const merchant = getMerchantName(summary, description);

      // 입금 (소득)
      if (deposit > 0 && withdrawal === 0) {
        transactions.push({
          date,
          merchant,
          amount: deposit,
          category: '기타소득',  // 기본값, AI가 분류
          is_installment: false,
          transaction_type: 'income',
          // 룰 엔진용 raw 필드
          amountSigned: deposit,  // 입금은 양수
          rawDescription: summary,
          rawCounterparty: description,
          rawMemo: memo,
          flowType: 'INCOME' as FlowType,
        });

        totalAmount += deposit;
      }
      // 출금 (지출)
      else if (withdrawal > 0 && deposit === 0) {
        transactions.push({
          date,
          merchant,
          amount: withdrawal,
          category: '기타',  // 기본값, AI가 분류
          is_installment: false,
          transaction_type: 'expense',
          // 룰 엔진용 raw 필드
          amountSigned: -withdrawal,  // 출금은 음수
          rawDescription: summary,
          rawCounterparty: description,
          rawMemo: memo,
          flowType: 'EXPENSE' as FlowType,
        });

        totalAmount += withdrawal;
      }
    }

    return {
      success: true,
      data: transactions,
      source_type: this.sourceType,
      total_amount: totalAmount,
    };
  }
}
