/**
 * 우리은행 엑셀(.xlsx) 형식 거래내역 로더
 *
 * 파일 형식: 순수 엑셀 (.xlsx)
 * Row 0: "계좌거래내역 조회" (타이틀)
 * Row 2: "조회기간" + 기간
 * Row 7: 헤더 → 거래일시 | (null) | 거래구분 | 기재내용 | (null) | 출금금액 | 입금금액 | (null) | 잔액
 * Row 8+: 데이터
 *   - 거래일시 = Excel serial number (예: 46048.136806)
 *   - 출금금액/입금금액 = "10,000원", "0원" (문자열, "원" 접미사)
 *   - 거래구분 = CMS, 오픈뱅킹, F/B 출, 모바일 등
 *
 * 기존 woori.ts (HTML 테이블 형식)와 구분:
 *   - 기존: "찾으신금액", "맡기신금액" 키워드
 *   - 이 파서: "출금금액", "입금금액" 키워드
 */

import type { ParsedTransaction, ParseResult, FlowType } from '@/types';
import type { Parser } from './types';

/** 컬럼 인덱스 (null 컬럼 포함) */
const COLUMNS = {
  DATE_TIME: 0,      // 거래일시 (Excel serial number)
  TRADE_TYPE: 2,     // 거래구분
  DESCRIPTION: 3,    // 기재내용 (merchant)
  WITHDRAWAL: 5,     // 출금금액 ("10,000원")
  DEPOSIT: 6,        // 입금금액 ("0원")
} as const;

/**
 * Excel serial number → YYYY-MM-DD 변환
 * Excel epoch: 1900-01-01 (단, Excel의 1900 윤년 버그로 실제로는 1899-12-30)
 * serial 1 = 1900-01-01, serial 25569 = 1970-01-01
 */
function excelSerialToDate(serial: number): string {
  if (!serial || serial < 1) return '';
  const utcMs = (serial - 25569) * 86400 * 1000;
  const date = new Date(utcMs);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * "10,000원" → 10000 파싱
 * "0원" → 0
 */
function parseWonAmount(value: unknown): number {
  if (typeof value === 'number') return Math.abs(value);
  if (typeof value !== 'string') return 0;

  const cleaned = value
    .replace(/원$/, '')
    .replace(/,/g, '')
    .trim();

  const num = parseInt(cleaned, 10);
  return isNaN(num) ? 0 : Math.abs(num);
}

/**
 * 헤더 행 인덱스 찾기
 * "출금금액"과 "입금금액" 키워드로 식별
 */
function findHeaderRowIndex(data: unknown[][]): number {
  for (let i = 0; i < Math.min(15, data.length); i++) {
    const row = data[i];
    if (!row) continue;
    const rowStr = (row as (string | number | null)[])
      .map(c => String(c ?? ''))
      .join(' ');
    if (rowStr.includes('출금금액') && rowStr.includes('입금금액')) {
      return i;
    }
  }
  return -1;
}

export class WooriExcelParser implements Parser {
  sourceType = '우리은행' as const;

  canParse(fileName: string, headers: string[]): boolean {
    const headerStr = headers.join(' ');

    // "출금금액"과 "입금금액" 키워드로 식별 (기존 "찾으신금액"/"맡기신금액"과 구분)
    if (headerStr.includes('출금금액') && headerStr.includes('입금금액')) {
      return true;
    }

    // "계좌거래내역 조회" 타이틀로 식별
    if (headerStr.includes('계좌거래내역 조회') || headerStr.includes('계좌거래내역조회')) {
      return true;
    }

    return false;
  }

  parse(allData: unknown[][][], fileName: string): ParseResult {
    const transactions: ParsedTransaction[] = [];
    let totalAmount = 0;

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

    for (let i = headerRowIdx + 1; i < data.length; i++) {
      const row = data[i] as (string | number | null)[];
      if (!row || row.length < 7) continue;

      // 데이터 행 판별: 거래일시가 숫자(Excel serial)인 행만
      const dateValue = row[COLUMNS.DATE_TIME];
      if (typeof dateValue !== 'number') continue;

      const date = excelSerialToDate(dateValue);
      if (!date) continue;

      const tradeType = String(row[COLUMNS.TRADE_TYPE] ?? '');
      const description = String(row[COLUMNS.DESCRIPTION] ?? '');
      const withdrawal = parseWonAmount(row[COLUMNS.WITHDRAWAL]);
      const deposit = parseWonAmount(row[COLUMNS.DEPOSIT]);

      const merchant = description || tradeType;

      // 입금 (소득)
      if (deposit > 0 && withdrawal === 0) {
        transactions.push({
          date,
          merchant,
          amount: deposit,
          category: '기타소득',
          is_installment: false,
          transaction_type: 'income',
          amountSigned: deposit,
          rawDescription: tradeType,
          rawCounterparty: description,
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
          category: '기타',
          is_installment: false,
          transaction_type: 'expense',
          amountSigned: -withdrawal,
          rawDescription: tradeType,
          rawCounterparty: description,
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
