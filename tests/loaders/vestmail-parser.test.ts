/**
 * VestMail Parser 테스트
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { JSDOM } from 'jsdom';

// 브라우저 환경 시뮬레이션
beforeAll(() => {
  const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
  global.DOMParser = dom.window.DOMParser;
});

// 파서 함수들을 직접 테스트
describe('VestMail Parser', () => {
  // 날짜 파싱 테스트
  describe('parseDate', () => {
    const parseDate = (dateStr: string): string => {
      if (!dateStr) return '';
      const match = dateStr.match(/(\d{4})\.(\d{2})\.(\d{2})/);
      if (match) return `${match[1]}-${match[2]}-${match[3]}`;
      const match2 = dateStr.match(/(\d{4})-(\d{2})-(\d{2})/);
      if (match2) return `${match2[1]}-${match2[2]}-${match2[3]}`;
      return '';
    };

    it('2026.01.25 19:59:41 형식 파싱', () => {
      expect(parseDate('2026.01.25 19:59:41')).toBe('2026-01-25');
    });

    it('2026-01-25 형식 파싱', () => {
      expect(parseDate('2026-01-25')).toBe('2026-01-25');
    });
  });

  // 금액 파싱 테스트
  describe('parseAmount', () => {
    const parseAmount = (amountStr: string): number => {
      if (!amountStr) return 0;
      const cleaned = String(amountStr).replace(/[,\s원]/g, '');
      return Number(cleaned) || 0;
    };

    it('쉼표 포함 금액 파싱', () => {
      expect(parseAmount('7,500,000원')).toBe(7500000);
    });

    it('0원 파싱', () => {
      expect(parseAmount('0원')).toBe(0);
    });

    it('빈 문자열', () => {
      expect(parseAmount('')).toBe(0);
    });
  });

  // VestMail HTML 테이블 파싱 테스트
  describe('parseWooriHtmlTable', () => {
    // 간단한 파서 구현 (테스트용)
    const COLUMNS_VESTMAIL = {
      DATE_TIME: 0,
      SUMMARY: 1,
      DESCRIPTION: 2,
      WITHDRAWAL: 3,
      DEPOSIT: 4,
      BALANCE: 5,
      BRANCH: 6,
    };

    const parseAmount = (amountStr: string): number => {
      if (!amountStr) return 0;
      const cleaned = String(amountStr).replace(/[,\s원]/g, '');
      return Number(cleaned) || 0;
    };

    const parseDate = (dateStr: string): string => {
      if (!dateStr) return '';
      const match = dateStr.match(/(\d{4})\.(\d{2})\.(\d{2})/);
      if (match) return `${match[1]}-${match[2]}-${match[3]}`;
      return '';
    };

    it('VestMail 형식 테이블 파싱 (헤더 없는 tbody)', () => {
      const html = `
        <table>
          <thead>
            <tr>
              <th>거래일시</th>
              <th>거래구분</th>
              <th>기재내용</th>
              <th>출금금액</th>
              <th>입금금액</th>
              <th>잔액</th>
              <th>취급점</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>2026.01.25 19:59:41</td>
              <td>타행건별</td>
              <td>9018 신한카드</td>
              <td>0원</td>
              <td>1원</td>
              <td>371,210원</td>
              <td>신한은행</td>
            </tr>
            <tr>
              <td>2026.01.24 03:54:08</td>
              <td>모바일</td>
              <td>한국엄태웅</td>
              <td>7,500,000원</td>
              <td>0원</td>
              <td>371,209원</td>
              <td>우리뱅크</td>
            </tr>
            <tr>
              <td>2026.01.24 03:54:08</td>
              <td>B-Swing</td>
              <td>1002798840223</td>
              <td>0원</td>
              <td>6,871,209원</td>
              <td>7,871,209원</td>
              <td>우리뱅크</td>
            </tr>
          </tbody>
        </table>
      `;

      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const table = doc.querySelector('table');
      expect(table).not.toBeNull();

      // tbody에서 데이터 행 가져오기
      const tbody = table!.querySelector('tbody');
      const rows = tbody ? Array.from(tbody.querySelectorAll('tr')) : [];
      expect(rows.length).toBe(3);

      // 첫 번째 행 파싱
      const firstRow = rows[0];
      const cells = firstRow.querySelectorAll('td');
      expect(cells.length).toBe(7);

      const dateTime = cells[COLUMNS_VESTMAIL.DATE_TIME]?.textContent?.trim() || '';
      const summary = cells[COLUMNS_VESTMAIL.SUMMARY]?.textContent?.trim() || '';
      const description = cells[COLUMNS_VESTMAIL.DESCRIPTION]?.textContent?.trim() || '';
      const withdrawal = parseAmount(cells[COLUMNS_VESTMAIL.WITHDRAWAL]?.textContent || '');
      const deposit = parseAmount(cells[COLUMNS_VESTMAIL.DEPOSIT]?.textContent || '');

      expect(dateTime).toBe('2026.01.25 19:59:41');
      expect(parseDate(dateTime)).toBe('2026-01-25');
      expect(summary).toBe('타행건별');
      expect(description).toBe('9018 신한카드');
      expect(withdrawal).toBe(0);
      expect(deposit).toBe(1);

      // 두 번째 행 파싱 (출금)
      const secondRow = rows[1];
      const cells2 = secondRow.querySelectorAll('td');
      const withdrawal2 = parseAmount(cells2[COLUMNS_VESTMAIL.WITHDRAWAL]?.textContent || '');
      const deposit2 = parseAmount(cells2[COLUMNS_VESTMAIL.DEPOSIT]?.textContent || '');
      expect(withdrawal2).toBe(7500000);
      expect(deposit2).toBe(0);

      // 세 번째 행 파싱 (입금)
      const thirdRow = rows[2];
      const cells3 = thirdRow.querySelectorAll('td');
      const withdrawal3 = parseAmount(cells3[COLUMNS_VESTMAIL.WITHDRAWAL]?.textContent || '');
      const deposit3 = parseAmount(cells3[COLUMNS_VESTMAIL.DEPOSIT]?.textContent || '');
      expect(withdrawal3).toBe(0);
      expect(deposit3).toBe(6871209);
    });

    it('헤더 행 감지 - thead 사용', () => {
      const html = `
        <table>
          <thead>
            <tr>
              <th>거래일시</th>
              <th>거래구분</th>
              <th>기재내용</th>
              <th>출금금액</th>
              <th>입금금액</th>
              <th>잔액</th>
              <th>취급점</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>2026.01.25 19:59:41</td><td>타행건별</td><td>신한카드</td><td>0원</td><td>1원</td><td>371,210원</td><td>신한은행</td></tr>
          </tbody>
        </table>
      `;

      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const table = doc.querySelector('table');

      // thead 존재 확인
      const thead = table!.querySelector('thead');
      expect(thead).not.toBeNull();

      // thead의 th 확인
      const headerCells = thead!.querySelectorAll('th');
      expect(headerCells.length).toBe(7);
      expect(headerCells[0].textContent?.trim()).toBe('거래일시');
      expect(headerCells[2].textContent?.trim()).toBe('기재내용');
    });

    it('직접 자식 행만 선택 (중첩 테이블 무시)', () => {
      const html = `
        <table id="outer">
          <tr>
            <td>
              <table id="inner">
                <tr><td>inner1</td></tr>
                <tr><td>inner2</td></tr>
              </table>
            </td>
          </tr>
          <tr><td>outer row</td></tr>
        </table>
      `;

      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const outerTable = doc.querySelector('#outer');

      // :scope > tr 사용시 직접 자식만 선택
      const directRows = outerTable!.querySelectorAll(':scope > tbody > tr, :scope > tr');
      // Note: 브라우저가 자동으로 tbody를 추가하므로 :scope > tbody > tr 사용
      expect(directRows.length).toBe(2);
    });
  });

  // 실제 파서 함수 테스트
  describe('parseWooriHtmlTable (실제 모듈)', async () => {
    // 동적 import로 실제 모듈 로드
    const { parseWooriHtmlTable } = await import('../../src/lib/loaders/vestmail/parser');

    it('thead/tbody 구조 테이블 파싱', () => {
      const html = `
        <html><body>
        <table>
          <thead>
            <tr>
              <th>거래일시</th>
              <th>거래구분</th>
              <th>기재내용</th>
              <th>출금금액</th>
              <th>입금금액</th>
              <th>잔액</th>
              <th>취급점</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>2026.01.25 19:59:41</td>
              <td>타행건별</td>
              <td>9018 신한카드</td>
              <td>0원</td>
              <td>1원</td>
              <td>371,210원</td>
              <td>신한은행</td>
            </tr>
            <tr>
              <td>2026.01.24 03:54:08</td>
              <td>모바일</td>
              <td>한국엄태웅</td>
              <td>7,500,000원</td>
              <td>0원</td>
              <td>371,209원</td>
              <td>우리뱅크</td>
            </tr>
            <tr>
              <td>2026.01.24 03:54:08</td>
              <td>B-Swing</td>
              <td>1002798840223</td>
              <td>0원</td>
              <td>6,871,209원</td>
              <td>7,871,209원</td>
              <td>우리뱅크</td>
            </tr>
          </tbody>
        </table>
        </body></html>
      `;

      const result = parseWooriHtmlTable(html);

      expect(result.transactions.length).toBe(3);

      // 첫 번째 거래 (입금 1원)
      expect(result.transactions[0].date).toBe('2026-01-25');
      expect(result.transactions[0].merchant).toBe('9018 신한카드');
      expect(result.transactions[0].amount).toBe(1);
      expect(result.transactions[0].transaction_type).toBe('income');

      // 두 번째 거래 (출금 750만원)
      expect(result.transactions[1].date).toBe('2026-01-24');
      expect(result.transactions[1].merchant).toBe('한국엄태웅');
      expect(result.transactions[1].amount).toBe(7500000);
      expect(result.transactions[1].transaction_type).toBe('expense');

      // 세 번째 거래 (입금 687만원)
      expect(result.transactions[2].date).toBe('2026-01-24');
      expect(result.transactions[2].amount).toBe(6871209);
      expect(result.transactions[2].transaction_type).toBe('income');
    });
  });
});
