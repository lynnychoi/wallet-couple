/**
 * 우리은행 엑셀(.xlsx) 파서 테스트
 */

import { describe, it, expect } from 'vitest';
import { WooriExcelParser } from '@/lib/loaders/woori-excel';

describe('WooriExcelParser', () => {
  const parser = new WooriExcelParser();

  // Excel serial date 헬퍼: YYYY-MM-DD → serial number
  function dateToSerial(dateStr: string): number {
    const [y, m, d] = dateStr.split('-').map(Number);
    const ms = Date.UTC(y, m - 1, d);
    return ms / 86400 / 1000 + 25569;
  }

  /**
   * 실제 파일 구조를 반영한 테스트 데이터 생성
   * Row 0: 타이틀, Row 2: 조회기간, Row 7: 헤더, Row 8+: 데이터
   */
  const createFullData = (transactions: unknown[][]) => {
    return [
      ['계좌거래내역 조회', null, null, null, null, null, null, null, null],  // Row 0
      [null, null, null, null, null, null, null, null, null],                 // Row 1
      ['조회기간', null, '2025.12.01 ~ 2025.12.31', null, null, null, null, null, null], // Row 2
      [null, null, null, null, null, null, null, null, null],                 // Row 3
      [null, null, null, null, null, null, null, null, null],                 // Row 4
      [null, null, null, null, null, null, null, null, null],                 // Row 5
      [null, null, null, null, null, null, null, null, null],                 // Row 6
      ['거래일시', null, '거래구분', '기재내용', null, '출금금액', '입금금액', null, '잔액'], // Row 7: 헤더
      ...transactions,
    ];
  };

  describe('canParse', () => {
    it('헤더에 "출금금액"과 "입금금액"이 있으면 인식', () => {
      const headers = ['계좌거래내역 조회', '거래일시', '거래구분', '기재내용', '출금금액', '입금금액', '잔액'];
      expect(parser.canParse('거래내역.xlsx', headers)).toBe(true);
    });

    it('"계좌거래내역 조회" 타이틀로 인식', () => {
      const headers = ['계좌거래내역 조회'];
      expect(parser.canParse('거래내역.xlsx', headers)).toBe(true);
    });

    it('기존 우리은행 형식 키워드는 매칭 안 됨 ("찾으신금액"/"맡기신금액")', () => {
      const headers = ['거래일시', '적요', '기재내용', '찾으신금액', '맡기신금액', '거래후잔액'];
      expect(parser.canParse('거래내역.xls', headers)).toBe(false);
    });

    it('관련 없는 헤더면 매칭 안 됨', () => {
      const headers = ['이용일', '가맹점명', '결제원금'];
      expect(parser.canParse('현대카드명세서.xls', headers)).toBe(false);
    });
  });

  describe('parse', () => {
    it('출금(지출) 거래 파싱', () => {
      const serial = dateToSerial('2025-12-15');
      const data = createFullData([
        [serial, null, 'CMS', '국민건강보험', null, '10,000원', '0원', null, '1,000,000원'],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.success).toBe(true);
      expect(result.data.length).toBe(1);
      expect(result.source_type).toBe('우리은행');
      expect(result.data[0].transaction_type).toBe('expense');
      expect(result.data[0].amount).toBe(10000);
      expect(result.data[0].merchant).toBe('국민건강보험');
      expect(result.data[0].category).toBe('기타');
    });

    it('입금(소득) 거래 파싱', () => {
      const serial = dateToSerial('2025-12-25');
      const data = createFullData([
        [serial, null, '오픈뱅킹', '급여', null, '0원', '3,000,000원', null, '4,000,000원'],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.success).toBe(true);
      expect(result.data.length).toBe(1);
      expect(result.data[0].transaction_type).toBe('income');
      expect(result.data[0].amount).toBe(3000000);
      expect(result.data[0].category).toBe('기타소득');
    });

    it('금액 "원" 접미사 + 콤마 제거 파싱', () => {
      const serial = dateToSerial('2025-12-10');
      const data = createFullData([
        [serial, null, '모바일', '스타벅스', null, '5,500원', '0원', null, '994,500원'],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.data[0].amount).toBe(5500);
    });

    it('Excel serial date → YYYY-MM-DD 변환', () => {
      // 2026-01-15 = serial 46032 (approximate)
      const serial = dateToSerial('2026-01-15');
      const data = createFullData([
        [serial, null, 'F/B 출', '이체', null, '50,000원', '0원', null, '950,000원'],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.data[0].date).toBe('2026-01-15');
    });

    it('소득과 지출 거래 혼합 파싱', () => {
      const serial1 = dateToSerial('2025-12-10');
      const serial2 = dateToSerial('2025-12-15');
      const serial3 = dateToSerial('2025-12-25');
      const data = createFullData([
        [serial1, null, 'CMS', '국민건강보험', null, '10,000원', '0원', null, '990,000원'],
        [serial2, null, '모바일', '스타벅스', null, '5,500원', '0원', null, '984,500원'],
        [serial3, null, '오픈뱅킹', '급여', null, '0원', '3,000,000원', null, '3,984,500원'],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.success).toBe(true);
      expect(result.data.length).toBe(3);

      const expenses = result.data.filter(t => t.transaction_type === 'expense');
      const incomes = result.data.filter(t => t.transaction_type === 'income');
      expect(expenses.length).toBe(2);
      expect(incomes.length).toBe(1);

      // 총액 (10000 + 5500 + 3000000)
      expect(result.total_amount).toBe(3015500);
    });

    it('flowType 필드 올바르게 설정', () => {
      const serial = dateToSerial('2025-12-10');
      const data = createFullData([
        [serial, null, 'CMS', '보험료', null, '10,000원', '0원', null, '990,000원'],
        [serial, null, '오픈뱅킹', '급여', null, '0원', '100,000원', null, '1,090,000원'],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.data[0].flowType).toBe('EXPENSE');
      expect(result.data[1].flowType).toBe('INCOME');
    });

    it('amountSigned 필드에 부호 올바르게 설정', () => {
      const serial = dateToSerial('2025-12-10');
      const data = createFullData([
        [serial, null, 'CMS', '출금', null, '50,000원', '0원', null, '950,000원'],
        [serial, null, '오픈뱅킹', '입금', null, '0원', '100,000원', null, '1,050,000원'],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.data[0].amountSigned).toBe(-50000);  // 출금은 음수
      expect(result.data[1].amountSigned).toBe(100000);   // 입금은 양수
    });

    it('rawDescription에 거래구분, rawCounterparty에 기재내용 저장', () => {
      const serial = dateToSerial('2025-12-10');
      const data = createFullData([
        [serial, null, 'CMS', '국민건강보험', null, '10,000원', '0원', null, '990,000원'],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.data[0].rawDescription).toBe('CMS');
      expect(result.data[0].rawCounterparty).toBe('국민건강보험');
    });

    it('기재내용이 비면 거래구분을 merchant로 사용', () => {
      const serial = dateToSerial('2025-12-10');
      const data = createFullData([
        [serial, null, 'CMS', '', null, '10,000원', '0원', null, '990,000원'],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.data[0].merchant).toBe('CMS');
    });

    it('숫자 형태 금액도 파싱 가능', () => {
      const serial = dateToSerial('2025-12-10');
      const data = createFullData([
        [serial, null, 'CMS', '테스트', null, 10000, 0, null, 990000],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.data[0].amount).toBe(10000);
    });

    it('출금/입금 모두 0인 행은 스킵', () => {
      const serial = dateToSerial('2025-12-10');
      const data = createFullData([
        [serial, null, 'CMS', '테스트', null, '0원', '0원', null, '1,000,000원'],
        [serial, null, '모바일', '실제거래', null, '5,000원', '0원', null, '995,000원'],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.data.length).toBe(1);
      expect(result.data[0].merchant).toBe('실제거래');
    });

    it('거래일시가 숫자가 아닌 행은 스킵', () => {
      const serial = dateToSerial('2025-12-10');
      const data = createFullData([
        ['합계', null, '', '', null, '100,000원', '50,000원', null, ''],
        [serial, null, 'CMS', '정상거래', null, '10,000원', '0원', null, '990,000원'],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.data.length).toBe(1);
      expect(result.data[0].merchant).toBe('정상거래');
    });

    it('is_installment 항상 false', () => {
      const serial = dateToSerial('2025-12-10');
      const data = createFullData([
        [serial, null, 'CMS', '테스트', null, '10,000원', '0원', null, '990,000원'],
      ]);

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.data[0].is_installment).toBe(false);
    });

    it('데이터가 없으면 에러 반환', () => {
      const result = parser.parse([[]], '거래내역.xlsx');

      expect(result.success).toBe(false);
      expect(result.error).toContain('데이터가 없습니다');
    });

    it('헤더를 찾을 수 없으면 에러 반환', () => {
      const data = [
        ['잘못된', '헤더', '형식'],
        ['데이터', '행', '...'],
      ];

      const result = parser.parse([data], '거래내역.xlsx');

      expect(result.success).toBe(false);
      expect(result.error).toContain('헤더 행을 찾을 수 없습니다');
    });
  });
});
