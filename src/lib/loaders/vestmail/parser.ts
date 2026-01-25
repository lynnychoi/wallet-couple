/**
 * VestMail 복호화된 HTML에서 우리은행 거래 테이블 파싱
 *
 * 테이블 구조:
 * - No., 거래일시, 적요, 기재내용, 찾으신금액, 맡기신금액, 거래후 잔액, 취급기관, 메모
 *
 * 기존 우리은행 XLS 파서와 동일한 출력 형식 생성
 *
 * NOTE: 이 파서는 브라우저에서 실행됩니다 (DOMParser 사용)
 */

import type { ParsedTransaction, FlowType } from '@/types';

/** 우리은행 XLS 컬럼 인덱스 (No. 포함) */
const COLUMNS_XLS = {
  NO: 0,
  DATE_TIME: 1,
  SUMMARY: 2, // 적요
  DESCRIPTION: 3, // 기재내용
  WITHDRAWAL: 4, // 찾으신금액 (출금)
  DEPOSIT: 5, // 맡기신금액 (입금)
  BALANCE: 6, // 거래후 잔액
  BRANCH: 7, // 취급기관
  MEMO: 8, // 메모
} as const;

/** VestMail HTML 컬럼 인덱스 (No. 없음, 7개 컬럼) */
const COLUMNS_VESTMAIL = {
  DATE_TIME: 0,
  SUMMARY: 1, // 적요
  DESCRIPTION: 2, // 기재내용
  WITHDRAWAL: 3, // 찾으신금액 (출금)
  DEPOSIT: 4, // 맡기신금액 (입금)
  BALANCE: 5, // 거래후 잔액
  BRANCH: 6, // 취급기관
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

  // "2025-12-31" 형식
  const match2 = dateStr.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (match2) {
    return `${match2[1]}-${match2[2]}-${match2[3]}`;
  }

  return '';
}

/**
 * 금액 파싱 (쉼표 제거, 숫자 추출)
 */
function parseAmount(amountStr: string): number {
  if (!amountStr) return 0;
  const cleaned = String(amountStr).replace(/[,\s원]/g, '');
  return Number(cleaned) || 0;
}

/**
 * 적요(summary)에서 이용처 이름 결정
 */
function getMerchantName(summary: string, description: string): string {
  if (summary.toUpperCase().includes('CD')) {
    return 'ATM 인출';
  }
  return description || summary;
}

/**
 * 헤더 셀인지 확인 (th 또는 td에서 직접 "거래일시" 텍스트 포함)
 * 실제 헤더 행은 6~15개의 셀을 가져야 함
 */
function isHeaderRow(row: Element): boolean {
  const cells = row.querySelectorAll('th, td');
  // 셀 수가 너무 적거나 너무 많으면 헤더가 아님
  if (cells.length < 6 || cells.length > 20) return false;

  let hasDateTime = false;
  let hasDescription = false;

  for (const cell of cells) {
    const text = cell.textContent?.trim() || '';
    // 셀 텍스트가 짧아야 함 (헤더는 보통 짧은 텍스트)
    if (text.length > 50) continue;

    if (text === '거래일시' || text === '거래일') hasDateTime = true;
    if (text === '기재내용') hasDescription = true;
  }

  return hasDateTime && hasDescription;
}

/**
 * 복호화된 HTML에서 거래 테이블 파싱
 *
 * 브라우저의 DOMParser를 사용하여 HTML 파싱
 */
export function parseWooriHtmlTable(decryptedHtml: string): {
  transactions: ParsedTransaction[];
  totalAmount: number;
} {
  // 브라우저의 DOMParser 사용
  const parser = new DOMParser();
  const doc = parser.parseFromString(decryptedHtml, 'text/html');

  const transactions: ParsedTransaction[] = [];
  let totalAmount = 0;

  // 디버그: HTML 내용 일부 출력
  const bodyText = doc.body?.textContent || '';
  console.log('[Parser] body 텍스트 길이:', bodyText.length);
  console.log('[Parser] "거래일시" 포함:', bodyText.includes('거래일시'));
  console.log('[Parser] "기재내용" 포함:', bodyText.includes('기재내용'));

  // 테이블 찾기
  const tables = doc.querySelectorAll('table');
  console.log('[Parser] 테이블 수:', tables.length);

  for (let tableIdx = 0; tableIdx < tables.length; tableIdx++) {
    const table = tables[tableIdx];

    // 직접 자식 tr만 가져오기 (중첩 테이블 방지)
    // table > tbody > tr 또는 table > tr
    let rows: NodeListOf<Element> | Element[];
    const tbody = table.querySelector(':scope > tbody');
    if (tbody) {
      rows = tbody.querySelectorAll(':scope > tr');
    } else {
      rows = table.querySelectorAll(':scope > tr');
    }

    // NodeList를 배열로 변환
    const rowsArray = Array.from(rows);
    console.log('[Parser] 테이블', tableIdx, '직접 자식 행 수:', rowsArray.length);

    // 행이 많은 테이블은 첫 5개 행 구조 출력 (디버깅용)
    if (rowsArray.length > 10) {
      console.log('[Parser] 테이블', tableIdx, '첫 5개 행 분석:');
      for (let i = 0; i < Math.min(5, rowsArray.length); i++) {
        const row = rowsArray[i];
        const cells = row.querySelectorAll('th, td');
        const cellTexts = Array.from(cells).slice(0, 5).map(c => c.textContent?.trim().substring(0, 15)).join(' | ');
        console.log(`  행 ${i}: 셀 ${cells.length}개, 내용: ${cellTexts}`);
      }
    }

    let headerFound = false;
    let headerRowIndex = -1;

    // 헤더 행 찾기 - 셀 단위로 확인
    for (let i = 0; i < rowsArray.length; i++) {
      const row = rowsArray[i];
      if (isHeaderRow(row)) {
        const cells = row.querySelectorAll('th, td');
        const cellTexts = Array.from(cells).map(c => c.textContent?.trim()).join(' | ');
        console.log('[Parser] 헤더 행 발견! 인덱스:', i, '셀 수:', cells.length, '내용:', cellTexts.substring(0, 150));
        headerFound = true;
        headerRowIndex = i;
        break;
      }
    }

    // 컬럼 타입 결정 (헤더 유무에 따라)
    let useVestmailColumns = false;
    let startRowIndex = 0;

    if (!headerFound) {
      // 헤더가 없는 경우: 첫 번째 행이 데이터인지 확인
      console.log('[Parser] 테이블', tableIdx, 'VestMail 형식 감지 시도...');
      if (rowsArray.length > 0) {
        const firstRow = rowsArray[0];
        const cells = firstRow.querySelectorAll('td');
        const thCells = firstRow.querySelectorAll('th');
        console.log('[Parser] 첫 행 td 셀 수:', cells.length, 'th 셀 수:', thCells.length);

        if (cells.length >= 5 && cells.length <= 10) {
          const firstCell = cells[0]?.textContent?.trim() || '';
          console.log('[Parser] 첫 셀 내용:', firstCell.substring(0, 30));
          console.log('[Parser] 날짜 패턴 매칭:', /^\d{4}\.\d{2}\.\d{2}/.test(firstCell));

          // 첫 셀이 날짜 형식인지 확인 (2026.01.25 형식)
          if (/^\d{4}\.\d{2}\.\d{2}/.test(firstCell)) {
            console.log('[Parser] 테이블', tableIdx, '헤더 없는 데이터 테이블 감지 (VestMail 형식)');
            useVestmailColumns = true;
            startRowIndex = 0;
          }
        }
      }

      if (!useVestmailColumns) {
        console.log('[Parser] 테이블', tableIdx, '에서 헤더 못찾음');
        continue;
      }
    } else {
      startRowIndex = headerRowIndex + 1;
    }

    // 사용할 컬럼 인덱스 결정
    const COLS = useVestmailColumns ? COLUMNS_VESTMAIL : COLUMNS_XLS;
    console.log('[Parser] 컬럼 타입:', useVestmailColumns ? 'VestMail (No. 없음)' : 'XLS (No. 포함)');

    // 데이터 행 처리
    console.log('[Parser] 데이터 행 처리 시작, 시작 인덱스:', startRowIndex, '총 행 수:', rowsArray.length);

    for (let i = startRowIndex; i < rowsArray.length; i++) {
      const row = rowsArray[i];
      const cells = row.querySelectorAll('td');

      if (i <= startRowIndex + 5) {
        console.log('[Parser] 행', i, '셀 수:', cells.length);
        if (cells.length > 0) {
          const preview = Array.from(cells).slice(0, 5).map(c => c.textContent?.trim().substring(0, 20)).join(' | ');
          console.log('[Parser] 행', i, '미리보기:', preview);
        }
      }

      if (cells.length < 5) {
        if (i <= startRowIndex + 5) {
          console.log('[Parser] 행', i, '셀 수 부족으로 스킵');
        }
        continue;
      }

      const dateTime = cells[COLS.DATE_TIME]?.textContent?.trim() || '';
      const summary = cells[COLS.SUMMARY]?.textContent?.trim() || '';
      const description = cells[COLS.DESCRIPTION]?.textContent?.trim() || '';
      const withdrawal = parseAmount(cells[COLS.WITHDRAWAL]?.textContent || '');
      const deposit = parseAmount(cells[COLS.DEPOSIT]?.textContent || '');

      if (i <= startRowIndex + 5) {
        console.log('[Parser] 행', i, '파싱:', { dateTime, summary, description, withdrawal, deposit });
      }

      const date = parseDate(dateTime);
      if (!date) {
        if (i <= startRowIndex + 5) {
          console.log('[Parser] 행', i, '날짜 파싱 실패:', dateTime);
        }
        continue;
      }

      const merchant = getMerchantName(summary, description);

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
          rawDescription: summary,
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
          rawDescription: summary,
          rawCounterparty: description,
          flowType: 'EXPENSE' as FlowType,
        });
        totalAmount += withdrawal;
      }
    }

    // 거래 내역을 찾았으면 종료
    if (transactions.length > 0) {
      console.log('[Parser] 총', transactions.length, '건 파싱 완료');
      break;
    }
  }

  console.log('[Parser] 최종 결과:', transactions.length, '건, 총액:', totalAmount);
  return { transactions, totalAmount };
}
