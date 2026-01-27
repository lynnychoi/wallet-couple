/**
 * 우리은행 PDF 거래내역 로더
 *
 * PDF 파일에서 추출한 텍스트를 파싱하여 거래내역 생성
 * pdfjs-dist를 사용하여 PDF 텍스트 추출
 *
 * 헤더: 거래일시, 거래구분, 기재내용, 출금금액, 입금금액, 잔액
 *
 * 입금(소득): 입금금액 > 0, 출금금액 = 0
 * 출금(지출): 출금금액 > 0, 입금금액 = 0
 */

import type { ParsedTransaction, ParseResult, FlowType } from '@/types';

/**
 * 우리은행 PDF인지 확인
 */
export function isWooriPdf(pdfText: string): boolean {
  return (
    pdfText.includes('계좌거래내역') &&
    pdfText.includes('거래구분') &&
    pdfText.includes('출금금액') &&
    pdfText.includes('입금금액')
  );
}

/**
 * 날짜 파싱 (2026.01.26 03:17:37 -> 2026-01-26)
 */
function parseDate(dateStr: string): string {
  const match = dateStr.match(/(\d{4})\.(\d{2})\.(\d{2})/);
  if (match) {
    return `${match[1]}-${match[2]}-${match[3]}`;
  }
  return '';
}

/**
 * 금액 파싱 (10,000원 -> 10000, 0원 -> 0)
 */
function parseAmount(amountStr: string): number {
  const cleaned = amountStr.replace(/,/g, '').replace(/원/g, '').trim();
  return parseInt(cleaned, 10) || 0;
}

/**
 * 전각 문자를 반각으로 변환 (ＣＭＳ -> CMS)
 */
function normalizeFullWidth(str: string): string {
  return str.replace(/[\uFF01-\uFF5E]/g, (char) => {
    return String.fromCharCode(char.charCodeAt(0) - 0xFEE0);
  });
}

/**
 * PDF 텍스트에서 거래 행 추출
 *
 * 패턴: 날짜시간 + 거래구분 + 기재내용 + 출금금액 + 입금금액 + 잔액
 * 예: "2026.01.26 03:17:37   ＣＭＳ   유니세프 C01   10,000원   0원   7,836,258원"
 */
function extractTransactions(pdfText: string): ParsedTransaction[] {
  const transactions: ParsedTransaction[] = [];

  // 정규식: 날짜시간 + (텍스트) + 출금금액원 + 입금금액원 + 잔액원
  // 거래 행의 패턴을 더 유연하게 매칭
  const rowPattern =
    /(\d{4}\.\d{2}\.\d{2}\s+\d{2}:\d{2}:\d{2})\s+(.+?)\s+([\d,]+원)\s+([\d,]+원)\s+([\d,]+원)/g;

  let match;
  while ((match = rowPattern.exec(pdfText)) !== null) {
    const [, dateTime, middlePart, amount1, amount2, /* balance */] = match;

    // 날짜 파싱
    const date = parseDate(dateTime);
    if (!date) continue;

    // 중간 부분에서 거래구분과 기재내용 분리
    // "ＣＭＳ   유니세프 C01" 또는 "오픈뱅킹   토뱅 최유경"
    const parts = middlePart.split(/\s{2,}/);
    const transactionType = normalizeFullWidth(parts[0] || '').trim();
    const description = parts.slice(1).join(' ').trim() || transactionType;

    // 금액 파싱
    const withdrawal = parseAmount(amount1); // 출금금액
    const deposit = parseAmount(amount2);    // 입금금액

    // 이용처명 결정
    const merchant = description || transactionType;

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
        rawDescription: transactionType,
        rawCounterparty: description,
        rawMemo: '',
        flowType: 'INCOME' as FlowType,
      });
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
        rawDescription: transactionType,
        rawCounterparty: description,
        rawMemo: '',
        flowType: 'EXPENSE' as FlowType,
      });
    }
  }

  return transactions;
}

/**
 * 우리은행 PDF 파싱
 */
export function parseWooriPdf(pdfText: string): ParseResult {
  const transactions = extractTransactions(pdfText);

  if (transactions.length === 0) {
    return {
      success: false,
      data: [],
      source_type: '우리은행',
      total_amount: 0,
      error: 'PDF에서 거래 내역을 찾을 수 없습니다.',
    };
  }

  // 총액 계산 (지출 + 소득)
  const totalAmount = transactions.reduce((sum, t) => sum + t.amount, 0);

  return {
    success: true,
    data: transactions,
    source_type: '우리은행',
    total_amount: totalAmount,
  };
}
