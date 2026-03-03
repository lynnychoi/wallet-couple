/**
 * Parser identifier extraction tests
 * 각 파서의 extractIdentifiers 메서드 테스트
 */

import { describe, it, expect } from 'vitest';
import { HyundaiParser } from '@/lib/loaders/hyundai';
import { LotteParser } from '@/lib/loaders/lotte';
import { KBParser } from '@/lib/loaders/kb';
import { TossBankParser } from '@/lib/loaders/tossbank';
import { SamsungParser } from '@/lib/loaders/samsung';

describe('HyundaiParser.extractIdentifiers', () => {
  const parser = new HyundaiParser();

  it('CARD 컬럼에서 고유한 카드 식별자를 추출한다', () => {
    const data = [
      ['이용일', '이용카드', '이용가맹점', '이용금액', '할부/회차', '', '', '결제원금', '', ''],
      ['2025년 01월 15일', 'M포인트카드', '스타벅스', '', '', '', '', 5000, '', ''],
      ['', 'M포인트카드', '이마트', '', '', '', '', 3000, '', ''],
      ['2025년 01월 16일', 'the Green카드', 'GS편의점', '', '', '', '', 1500, '', ''],
    ];

    const identifiers = parser.extractIdentifiers!([data], 'hyundai_202501.xls');
    expect(identifiers).toContain('M포인트카드');
    expect(identifiers).toContain('the Green카드');
    expect(identifiers).toHaveLength(2);
  });

  it('합계/소계 행은 제외한다', () => {
    const data = [
      ['이용일', '이용카드', '이용가맹점', '이용금액', '할부/회차', '', '', '결제원금', '', ''],
      ['2025년 01월 15일', 'M포인트카드', '스타벅스', '', '', '', '', 5000, '', ''],
      ['', '합계', '', '', '', '', '', 8000, '', ''],
    ];

    const identifiers = parser.extractIdentifiers!([data], 'hyundai.xls');
    expect(identifiers).toEqual(['M포인트카드']);
  });

  it('데이터가 없으면 빈 배열을 반환한다', () => {
    const identifiers = parser.extractIdentifiers!([[]], 'hyundai.xls');
    expect(identifiers).toEqual([]);
  });
});

describe('LotteParser.extractIdentifiers', () => {
  const parser = new LotteParser();

  it('CARD 컬럼에서 고유한 카드 식별자를 추출한다', () => {
    // Sheet1 (요약) + Sheet2 (상세)
    const summaryData = [['요약']];
    const detailData = [
      ['이용일', '이용카드', '이용가맹점', '이용총액', '회차', '할부', '원금', '수수료'],
      [45678, '롯데카드(가족)', '스타벅스', 5000, '', '', 5000, 0],
      [45679, '롯데카드(본인)', '이마트', 3000, '', '', 3000, 0],
    ];

    const identifiers = parser.extractIdentifiers!([summaryData, detailData], 'lotte.xls');
    expect(identifiers).toContain('롯데카드(가족)');
    expect(identifiers).toContain('롯데카드(본인)');
    expect(identifiers).toHaveLength(2);
  });
});

describe('KBParser.extractIdentifiers', () => {
  const parser = new KBParser();

  it('CARD 컬럼에서 고유한 카드 식별자를 추출한다', () => {
    const data = [
      ['이용일자', '이용카드', '구분', '이용하신 가맹점', '', '이용금액', '할부개월', '회차', '원금', '수수료'],
      ['', '', '', '', '', '', '', '', '', ''],
      ['25.01.15', 'KB국민카드 1234', '일시불', '스타벅스', '', 5000, '', '', 5000, 0],
      ['25.01.16', 'KB국민카드 5678', '일시불', '이마트', '', 3000, '', '', 3000, 0],
    ];

    const identifiers = parser.extractIdentifiers!([data], 'kb.xls');
    expect(identifiers).toContain('KB국민카드 1234');
    expect(identifiers).toContain('KB국민카드 5678');
    expect(identifiers).toHaveLength(2);
  });
});

describe('TossBankParser.extractIdentifiers', () => {
  const parser = new TossBankParser();

  it('ACCOUNT_NO 컬럼에서 계좌번호를 추출한다', () => {
    const data = [
      // 9행까지 빈 행 (헤더는 보통 9행에 있음)
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '거래 일시', '적요', '거래 유형', '거래 기관', '계좌번호', '거래 금액', '거래 후 잔액', '메모'],
      ['', '2025.12.31 11:38:08', '스타벅스', '출금', '', '1000-1234-5678', -5000, 100000, ''],
      ['', '2025.12.31 12:00:00', '급여', '입금', '회사', '1000-1234-5678', 3000000, 3100000, ''],
    ];

    const identifiers = parser.extractIdentifiers!([data], 'tossbank.xlsx');
    expect(identifiers).toContain('1000-1234-5678');
    expect(identifiers).toHaveLength(1); // 같은 계좌번호는 중복 제거
  });

  it('데이터가 없으면 빈 배열을 반환한다', () => {
    const identifiers = parser.extractIdentifiers!([[]], 'tossbank.xlsx');
    expect(identifiers).toEqual([]);
  });
});

describe('extractIdentifiers가 없는 파서', () => {
  it('SamsungParser에는 extractIdentifiers가 없다', () => {
    const parser = new SamsungParser();
    // Parser 인터페이스에서 extractIdentifiers는 optional이므로
    // 구현하지 않은 파서에서는 undefined
    expect((parser as unknown as Record<string, unknown>).extractIdentifiers).toBeUndefined();
  });
});
