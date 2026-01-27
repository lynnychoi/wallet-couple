/**
 * 토스뱅크 파서 테스트
 */

import { describe, it, expect } from 'vitest';
import { TossBankParser } from '@/lib/loaders/tossbank';

describe('TossBankParser', () => {
  const parser = new TossBankParser();

  describe('canParse', () => {
    it('파일명에 "토스뱅크"가 포함되면 인식', () => {
      expect(parser.canParse('토스뱅크거래내역_from250901_Lynn.xlsx', [])).toBe(true);
    });

    it('파일명에 "tossbank"가 포함되면 인식 (대소문자 무관)', () => {
      expect(parser.canParse('TossBank_history.xlsx', [])).toBe(true);
    });

    it('파일명에 "toss bank"가 포함되면 인식', () => {
      expect(parser.canParse('toss bank_거래내역.xlsx', [])).toBe(true);
    });

    it('헤더에 식별 키워드가 있으면 인식', () => {
      const headers = ['거래 일시', '적요', '거래 유형', '거래 금액'];
      expect(parser.canParse('거래내역.xlsx', headers)).toBe(true);
    });

    it('일부 키워드만 있으면 인식 불가', () => {
      const headers = ['거래일시', '가맹점명', '금액'];
      expect(parser.canParse('거래내역.xlsx', headers)).toBe(false);
    });
  });

  describe('parse', () => {
    // 토스뱅크 실제 파일 구조를 반영한 테스트 데이터
    // 헤더 전에 메타 정보가 있고, 헤더는 9행에 B열부터 시작
    const createFullData = (transactions: unknown[][]) => {
      return [
        ['', '', '', '', '', '', '', '', ''],  // 1행
        ['', '', '', '', '', '', '', '', ''],  // 2행
        ['', '', '', '', '', '', '', '', ''],  // 3행
        ['', '', '', '', '', '', '', '', ''],  // 4행
        ['', '', '', '', '', '', '', '', ''],  // 5행
        ['', '', '', '', '', '', '', '', ''],  // 6행
        ['', '', '', '', '', '', '', '', ''],  // 7행
        ['', '', '', '', '', '', '', '', ''],  // 8행
        // 헤더 행 (index 8, 실제 9행, B열부터)
        ['', '거래 일시', '적요', '거래 유형', '거래 기관', '계좌번호', '거래 금액', '거래 후 잔액', '메모'],
        // 데이터 행
        ...transactions,
      ];
    };

    it('입금(소득) 거래 파싱 - 양수 금액', () => {
      const data = createFullData([
        ['', '2026.01.01 02:16:19', '통장 이자', '이자입금', '', '', 5, 100005, ''],
      ]);

      const result = parser.parse([data], '토스뱅크거래내역.xlsx');

      expect(result.success).toBe(true);
      expect(result.data.length).toBe(1);
      expect(result.source_type).toBe('토스뱅크');
      expect(result.data[0].transaction_type).toBe('income');
      expect(result.data[0].amount).toBe(5);
      expect(result.data[0].category).toBe('기타소득');
    });

    it('출금(지출) 거래 파싱 - 음수 금액', () => {
      const data = createFullData([
        ['', '2025.12.31 11:38:08', '잔돈모으기', '출금', '', '', -645, 99355, ''],
      ]);

      const result = parser.parse([data], '토스뱅크거래내역.xlsx');

      expect(result.success).toBe(true);
      expect(result.data.length).toBe(1);
      expect(result.data[0].transaction_type).toBe('expense');
      expect(result.data[0].amount).toBe(645);  // 절대값
      expect(result.data[0].category).toBe('기타');
    });

    it('소득과 지출 거래 혼합 파싱', () => {
      const data = createFullData([
        ['', '2026.01.01 02:16:19', '통장 이자', '이자입금', '', '', 5, 100005, ''],
        ['', '2025.12.31 11:38:08', '잔돈모으기', '출금', '', '', -645, 99355, ''],
        ['', '2025.12.30 19:25:03', '최유경', '입금', '', '', 200000, 300000, ''],
        ['', '2025.12.30 19:42:06', '당근페이', '펌뱅킹출금', '', '', -24000, 276000, '유모차라이너 보냇모자'],
      ]);

      const result = parser.parse([data], '토스뱅크거래내역.xlsx');

      expect(result.success).toBe(true);
      expect(result.data.length).toBe(4);

      // 소득 거래 확인
      const incomeTransactions = result.data.filter(t => t.transaction_type === 'income');
      expect(incomeTransactions.length).toBe(2);

      // 지출 거래 확인
      const expenseTransactions = result.data.filter(t => t.transaction_type === 'expense');
      expect(expenseTransactions.length).toBe(2);

      // 총액 확인 (5 + 645 + 200000 + 24000)
      expect(result.total_amount).toBe(224650);
    });

    it('날짜 형식 변환 확인 (YYYY.MM.DD HH:MM:SS -> YYYY-MM-DD)', () => {
      const data = createFullData([
        ['', '2025.12.31 11:38:08', '잔돈모으기', '출금', '', '', -645, 99355, ''],
      ]);

      const result = parser.parse([data], '토스뱅크거래내역.xlsx');

      expect(result.data[0].date).toBe('2025-12-31');
    });

    it('적요가 이용처(merchant)로 사용됨', () => {
      const data = createFullData([
        ['', '2025.12.30 19:42:06', '당근페이', '펌뱅킹출금', '', '', -24000, 276000, '유모차라이너 보냇모자'],
      ]);

      const result = parser.parse([data], '토스뱅크거래내역.xlsx');

      expect(result.data[0].merchant).toBe('당근페이');
    });

    it('메모가 rawMemo 필드에 저장됨', () => {
      const data = createFullData([
        ['', '2025.12.30 19:42:06', '당근페이', '펌뱅킹출금', '', '', -24000, 276000, '유모차라이너 보냇모자'],
      ]);

      const result = parser.parse([data], '토스뱅크거래내역.xlsx');

      expect(result.data[0].rawMemo).toBe('유모차라이너 보냇모자');
    });

    it('금액 0인 거래는 제외', () => {
      const data = createFullData([
        ['', '2025.12.31 11:38:08', '테스트', '출금', '', '', 0, 100000, ''],
        ['', '2025.12.30 19:25:03', '입금테스트', '입금', '', '', 1000, 101000, ''],
      ]);

      const result = parser.parse([data], '토스뱅크거래내역.xlsx');

      expect(result.data.length).toBe(1);
      expect(result.data[0].merchant).toBe('입금테스트');
    });

    it('flowType 필드가 올바르게 설정됨', () => {
      const data = createFullData([
        ['', '2026.01.01 02:16:19', '통장 이자', '이자입금', '', '', 5, 100005, ''],
        ['', '2025.12.31 11:38:08', '잔돈모으기', '출금', '', '', -645, 99355, ''],
      ]);

      const result = parser.parse([data], '토스뱅크거래내역.xlsx');

      expect(result.data[0].flowType).toBe('INCOME');
      expect(result.data[1].flowType).toBe('EXPENSE');
    });

    it('amountSigned 필드가 부호를 유지함', () => {
      const data = createFullData([
        ['', '2026.01.01 02:16:19', '통장 이자', '이자입금', '', '', 5, 100005, ''],
        ['', '2025.12.31 11:38:08', '잔돈모으기', '출금', '', '', -645, 99355, ''],
      ]);

      const result = parser.parse([data], '토스뱅크거래내역.xlsx');

      expect(result.data[0].amountSigned).toBe(5);   // 양수 유지
      expect(result.data[1].amountSigned).toBe(-645);  // 음수 유지
    });

    it('은행은 할부 없음 (is_installment 항상 false)', () => {
      const data = createFullData([
        ['', '2025.12.31 11:38:08', '잔돈모으기', '출금', '', '', -645, 99355, ''],
      ]);

      const result = parser.parse([data], '토스뱅크거래내역.xlsx');

      expect(result.data[0].is_installment).toBe(false);
    });

    it('데이터가 없으면 에러 반환', () => {
      const result = parser.parse([[]], '토스뱅크거래내역.xlsx');

      expect(result.success).toBe(false);
      expect(result.error).toContain('데이터가 없습니다');
    });

    it('헤더를 찾을 수 없으면 에러 반환', () => {
      const data = [
        ['잘못된', '헤더', '형식'],
        ['20251008', '테스트', '결제'],
      ];

      const result = parser.parse([data], '토스뱅크거래내역.xlsx');

      expect(result.success).toBe(false);
      expect(result.error).toContain('헤더를 찾을 수 없습니다');
    });

    it('문자열 금액도 파싱 가능 (콤마 포함)', () => {
      const data = createFullData([
        ['', '2025.12.30 19:25:03', '최유경', '입금', '', '', '200,000', '300,000', ''],
      ]);

      const result = parser.parse([data], '토스뱅크거래내역.xlsx');

      expect(result.success).toBe(true);
      expect(result.data[0].amount).toBe(200000);
    });
  });
});
