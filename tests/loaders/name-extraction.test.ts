import { describe, it, expect } from 'vitest';
import { TossBankParser } from '@/lib/loaders/tossbank';
import { SeongnamParser } from '@/lib/loaders/seongnam';

describe('TossBankParser.extractNames', () => {
  const parser = new TossBankParser();

  it('2번째 줄에 "성명"+"엄태웅" → ["엄태웅"]', () => {
    // allSheetData[0] = 첫 번째 시트의 행 배열
    const sheet = [
      ['토스뱅크 거래내역'],                                    // row 0
      ['계좌번호', '1234', '성명', '엄태웅'],                    // row 1
      ['거래 일시', '적요', '거래 유형', '거래 기관', '계좌번호', '거래 금액', '거래 후 잔액', '메모'],
    ];
    expect(parser.extractNames([sheet], 'tossbank.xlsx')).toEqual(['엄태웅']);
  });

  it('"성명" 라벨 없음 → []', () => {
    const sheet = [
      ['토스뱅크 거래내역'],
      ['계좌번호', '1234', '기타', '정보'],
    ];
    expect(parser.extractNames([sheet], 'tossbank.xlsx')).toEqual([]);
  });

  it('빈 데이터 → []', () => {
    expect(parser.extractNames([[]], 'tossbank.xlsx')).toEqual([]);
  });

  it('데이터 없음 → []', () => {
    expect(parser.extractNames([], 'tossbank.xlsx')).toEqual([]);
  });

  it('"성명" 옆 셀이 비어있으면 → []', () => {
    const sheet = [
      ['토스뱅크'],
      ['성명', ''],
    ];
    expect(parser.extractNames([sheet], 'tossbank.xlsx')).toEqual([]);
  });
});

describe('SeongnamParser.extractNames', () => {
  const parser = new SeongnamParser();

  it('3번째 줄에 "회원명"+"최유경" → ["최유경"]', () => {
    const sheet = [
      ['성남사랑상품권'],                        // row 0
      ['상품권 종류', '성남사랑상품권'],          // row 1
      ['카드번호', '1234', '회원명', '최유경'],   // row 2
    ];
    expect(parser.extractNames([sheet], 'chak.xlsx')).toEqual(['최유경']);
  });

  it('실제 파일 구조: ["회원명", "", "엄태웅"] → ["엄태웅"] (빈 칸 건너뜀)', () => {
    const sheet = [
      ['지역상품권 거래내역'],                                              // row 0
      [''],                                                               // row 1
      ['회원명', '', '엄태웅', '조회기간', '', '2025-10-01~2025-10-31'],  // row 2
    ];
    expect(parser.extractNames([sheet], 'chak.xlsx')).toEqual(['엄태웅']);
  });

  it('"회원명" 라벨 없음 → []', () => {
    const sheet = [
      ['성남사랑상품권'],
      ['상품권 종류', '성남사랑상품권'],
      ['카드번호', '1234', '기타', '정보'],
    ];
    expect(parser.extractNames([sheet], 'chak.xlsx')).toEqual([]);
  });

  it('빈 데이터 → []', () => {
    expect(parser.extractNames([[]], 'chak.xlsx')).toEqual([]);
  });

  it('데이터 없음 → []', () => {
    expect(parser.extractNames([], 'chak.xlsx')).toEqual([]);
  });

  it('"회원명" 옆 셀이 비어있으면 → []', () => {
    const sheet = [
      ['성남'],
      ['기타'],
      ['회원명', ''],
    ];
    expect(parser.extractNames([sheet], 'chak.xlsx')).toEqual([]);
  });
});
