/**
 * 토스뱅크 거래내역 데이터 로더
 *
 * 파일 형식: xlsx (비밀번호 보호)
 * 시트명: 토스뱅크 거래내역
 * 헤더: 거래 일시, 적요, 거래 유형, 거래 기관, 계좌번호, 거래 금액, 거래 후 잔액, 메모
 * 포맷 A: A열 비어있음, 데이터 B열(offset 1)부터 시작
 * 포맷 B: A열부터 데이터 시작(offset 0)
 *
 * 날짜 형식: 2025.12.31 11:38:08
 * 금액: 부호 있음 (양수=입금/소득, 음수=출금/지출)
 *
 * 거래 유형 예시: 이자입금, 출금, 프로모션입금, 펌뱅킹출금, 입금 등
 */

import type { ParsedTransaction, ParseResult, FlowType } from '@/types';
import type { Parser, ExcelRow } from './types';

/** 컬럼 오프셋 적용한 인덱스 계산 */
function getColumns(offset: number) {
  return {
    DATE_TIME: offset,
    SUMMARY: offset + 1,
    TRANSACTION_TYPE: offset + 2,
    BANK: offset + 3,
    ACCOUNT_NO: offset + 4,
    AMOUNT: offset + 5,
    BALANCE: offset + 6,
    MEMO: offset + 7,
  };
}

/** 식별 키워드 */
const IDENTIFY_KEYWORDS = ['거래 일시', '거래 유형', '거래 금액'];

/**
 * 날짜 파싱 (2025.12.31 11:38:08 -> 2025-12-31)
 */
function parseDate(dateStr: string): string {
  if (!dateStr) return '';

  // "2025.12.31 11:38:08" 형식
  const match = dateStr.match(/(\d{4})\.(\d{2})\.(\d{2})/);
  if (match) {
    return `${match[1]}-${match[2]}-${match[3]}`;
  }

  return '';
}

/**
 * 금액 파싱 (부호 포함 숫자)
 */
function parseAmount(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    // 콤마 제거 후 숫자 변환
    const cleaned = value.replace(/,/g, '').trim();
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  }
  return 0;
}

interface HeaderLocation {
  rowIndex: number;
  columnOffset: number;  // '거래 일시'가 시작하는 컬럼 인덱스 (0 또는 1)
}

/**
 * 헤더 행 찾기 (행 인덱스 + 컬럼 오프셋 반환)
 */
function findHeader(data: ExcelRow[]): HeaderLocation | null {
  for (let i = 0; i < Math.min(15, data.length); i++) {
    const row = data[i];
    if (!row) continue;
    for (let c = 0; c < Math.min(3, row.length); c++) {
      if (String(row[c] || '').normalize('NFC').trim() === '거래 일시') {
        const remaining = row.slice(c).map(v => String(v || '').normalize('NFC')).join(' ');
        if (IDENTIFY_KEYWORDS.every(k => remaining.includes(k))) {
          return { rowIndex: i, columnOffset: c };
        }
      }
    }
  }
  return null;
}

/** ExcelRow 타입 alias */
type TossExcelRow = (string | number | null | undefined)[];

export class TossBankParser implements Parser {
  sourceType = '토스뱅크' as const;

  /**
   * 토스뱅크 파일인지 확인
   */
  canParse(fileName: string, headers: string[]): boolean {
    // 파일명으로 확인
    const fileNameLower = fileName.normalize('NFC').toLowerCase();
    if (
      fileNameLower.includes('토스뱅크') ||
      fileNameLower.includes('tossbank') ||
      fileNameLower.includes('toss bank')
    ) {
      return true;
    }

    // 헤더로 확인 - 모든 식별 키워드가 있어야 함
    const headerStr = headers.join(' ');
    const hasAllKeywords = IDENTIFY_KEYWORDS.every(keyword => headerStr.includes(keyword));

    // 토스뱅크 특유의 헤더 조합 확인
    if (hasAllKeywords && headerStr.includes('적요')) {
      return true;
    }

    return false;
  }

  /**
   * 계좌번호 식별자 추출 (ACCOUNT_NO 컬럼에서 고유 값)
   */
  extractIdentifiers(allSheetData: unknown[][], _fileName: string): string[] {
    const data = allSheetData[0] as TossExcelRow[];
    if (!data) return [];

    const header = findHeader(data as ExcelRow[]);
    if (!header) return [];

    const cols = getColumns(header.columnOffset);
    const identifiers = new Set<string>();
    for (let i = header.rowIndex + 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length < 6) continue;
      const accountCell = String(row[cols.ACCOUNT_NO] || '').trim();
      if (accountCell) {
        identifiers.add(accountCell);
      }
    }
    return Array.from(identifiers);
  }

  /**
   * 성명 추출 (2번째 줄에서 "성명" 라벨 옆 셀)
   */
  extractNames(allSheetData: unknown[][], _fileName: string): string[] {
    const data = allSheetData[0] as TossExcelRow[];
    if (!data || data.length < 2) return [];

    const row = data[1]; // 2번째 줄 (index 1)
    if (!row) return [];

    for (let c = 0; c < row.length - 1; c++) {
      const cell = String(row[c] || '').normalize('NFC').trim();
      if (cell.includes('성명')) {
        const nameCell = String(row[c + 1] || '').trim();
        if (nameCell) return [nameCell];
      }
    }
    return [];
  }

  /**
   * 토스뱅크 거래내역 파싱
   */
  parse(allSheetData: unknown[][], fileName: string): ParseResult {
    const transactions: ParsedTransaction[] = [];
    let totalAmount = 0;

    // 첫 번째 시트 사용 (토스뱅크 거래내역)
    const data = allSheetData[0] as ExcelRow[];
    if (!data || data.length === 0) {
      return {
        success: false,
        data: [],
        source_type: this.sourceType,
        total_amount: 0,
        error: '데이터가 없습니다.',
      };
    }

    // 헤더 행 찾기
    const header = findHeader(data);
    if (!header) {
      return {
        success: false,
        data: [],
        source_type: this.sourceType,
        total_amount: 0,
        error: '헤더를 찾을 수 없습니다.',
      };
    }

    const cols = getColumns(header.columnOffset);

    // 데이터 행 처리 (헤더 다음 행부터)
    for (let i = header.rowIndex + 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length < 7) continue;

      // 거래 일시 추출
      const dateTimeCell = String(row[cols.DATE_TIME] || '').trim();
      if (!dateTimeCell) continue;

      const date = parseDate(dateTimeCell);
      if (!date) continue;

      // 적요 (이용처로 사용)
      const summary = String(row[cols.SUMMARY] || '').trim();
      if (!summary) continue;

      // 거래 유형 (참고용)
      const transactionType = String(row[cols.TRANSACTION_TYPE] || '').trim();

      // 거래 기관
      const bank = String(row[cols.BANK] || '').trim();

      // 메모
      const memo = String(row[cols.MEMO] || '').trim();

      // 금액 (부호 있음)
      const amountSigned = parseAmount(row[cols.AMOUNT]);
      if (amountSigned === 0) continue;

      // 이용처 결정: 적요 사용 (메모가 있으면 참고용으로 보관)
      const merchant = summary;

      // 금액 부호로 소득/지출 구분
      if (amountSigned > 0) {
        // 입금 (소득)
        transactions.push({
          date,
          merchant,
          amount: amountSigned,
          category: '기타소득',  // 기본값, AI가 분류
          is_installment: false,
          transaction_type: 'income',
          // 룰 엔진용 raw 필드
          amountSigned,
          rawDescription: summary,
          rawCounterparty: bank,
          rawMemo: memo,
          flowType: 'INCOME' as FlowType,
        });

        totalAmount += amountSigned;
      } else {
        // 출금 (지출)
        const absAmount = Math.abs(amountSigned);
        transactions.push({
          date,
          merchant,
          amount: absAmount,
          category: '기타',  // 기본값, AI가 분류
          is_installment: false,
          transaction_type: 'expense',
          // 룰 엔진용 raw 필드
          amountSigned,  // 음수 유지
          rawDescription: summary,
          rawCounterparty: bank,
          rawMemo: memo,
          flowType: 'EXPENSE' as FlowType,
        });

        totalAmount += absAmount;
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
