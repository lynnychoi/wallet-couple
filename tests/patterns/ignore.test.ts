/**
 * 무시 패턴 유틸리티 테스트
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { matchIgnorePattern, clearIgnorePatternsCache } from '@/lib/patterns/ignore';
import type { IgnorePattern, ParsedTransaction } from '@/types';

// 테스트용 샘플 데이터
const sampleTransaction: ParsedTransaction = {
  date: '2026-01-13',
  merchant: '네이버페이',
  amount: 15000,
  category: '기타',
  is_installment: false,
  transaction_type: 'expense',
};

const samplePattern: IgnorePattern = {
  id: 'test-id',
  pattern: '',
  description: null,
  pattern_type: 'text',
  owner: null,
  match_count: 0,
  created_at: '2026-01-13T00:00:00Z',
  updated_at: '2026-01-13T00:00:00Z',
};

beforeEach(() => {
  clearIgnorePatternsCache();
});

describe('matchIgnorePattern - 텍스트 패턴', () => {
  it('정확한 텍스트 매칭', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '네이버페이',
      pattern_type: 'text',
    };

    expect(matchIgnorePattern(sampleTransaction, pattern)).toBe(true);
  });

  it('대소문자 무시 텍스트 매칭', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '네이버페이',
      pattern_type: 'text',
    };

    const tx = { ...sampleTransaction, merchant: '네이버페이' };
    expect(matchIgnorePattern(tx, pattern)).toBe(true);
  });

  it('와일드카드 앞 매칭 (*네이버*)', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '*페이*',
      pattern_type: 'text',
    };

    expect(matchIgnorePattern(sampleTransaction, pattern)).toBe(true);
  });

  it('와일드카드 뒤 매칭 (네이버*)', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '네이버*',
      pattern_type: 'text',
    };

    expect(matchIgnorePattern(sampleTransaction, pattern)).toBe(true);
  });

  it('와일드카드 앞뒤 매칭 (*네이버페이*)', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '*이버페*',
      pattern_type: 'text',
    };

    expect(matchIgnorePattern(sampleTransaction, pattern)).toBe(true);
  });

  it('매칭 실패 - 다른 텍스트', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '카카오페이',
      pattern_type: 'text',
    };

    expect(matchIgnorePattern(sampleTransaction, pattern)).toBe(false);
  });
});

describe('matchIgnorePattern - 금액 패턴', () => {
  it('미만 매칭 (<5000)', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '<5000',
      pattern_type: 'amount',
    };

    const tx = { ...sampleTransaction, amount: 3000 };
    expect(matchIgnorePattern(tx, pattern)).toBe(true);

    const tx2 = { ...sampleTransaction, amount: 5000 };
    expect(matchIgnorePattern(tx2, pattern)).toBe(false);

    const tx3 = { ...sampleTransaction, amount: 6000 };
    expect(matchIgnorePattern(tx3, pattern)).toBe(false);
  });

  it('초과 매칭 (>100000)', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '>100000',
      pattern_type: 'amount',
    };

    const tx = { ...sampleTransaction, amount: 150000 };
    expect(matchIgnorePattern(tx, pattern)).toBe(true);

    const tx2 = { ...sampleTransaction, amount: 100000 };
    expect(matchIgnorePattern(tx2, pattern)).toBe(false);

    const tx3 = { ...sampleTransaction, amount: 50000 };
    expect(matchIgnorePattern(tx3, pattern)).toBe(false);
  });

  it('정확히 매칭 (=10000)', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '=10000',
      pattern_type: 'amount',
    };

    const tx = { ...sampleTransaction, amount: 10000 };
    expect(matchIgnorePattern(tx, pattern)).toBe(true);

    const tx2 = { ...sampleTransaction, amount: 10001 };
    expect(matchIgnorePattern(tx2, pattern)).toBe(false);
  });

  it('잘못된 금액 패턴', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: 'invalid',
      pattern_type: 'amount',
    };

    expect(matchIgnorePattern(sampleTransaction, pattern)).toBe(false);
  });
});

describe('matchIgnorePattern - 이용처 패턴', () => {
  it('이용처 정확 매칭', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '네이버페이',
      pattern_type: 'merchant',
    };

    expect(matchIgnorePattern(sampleTransaction, pattern)).toBe(true);
  });

  it('이용처 와일드카드 매칭', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '*카드*',
      pattern_type: 'merchant',
    };

    const tx = { ...sampleTransaction, merchant: '삼성카드결제' };
    expect(matchIgnorePattern(tx, pattern)).toBe(true);
  });

  it('이용처 매칭 실패', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '카카오페이',
      pattern_type: 'merchant',
    };

    expect(matchIgnorePattern(sampleTransaction, pattern)).toBe(false);
  });
});

describe('matchIgnorePattern - 우리은행 기존 패턴들', () => {
  it('본인 이름 패턴 (*엄태웅*)', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '*엄태웅*',
      pattern_type: 'text',
    };

    const tx1 = { ...sampleTransaction, merchant: '엄태웅' };
    const tx2 = { ...sampleTransaction, merchant: '한국엄태웅' };
    const tx3 = { ...sampleTransaction, merchant: '엄태웅청약' };

    expect(matchIgnorePattern(tx1, pattern)).toBe(true);
    expect(matchIgnorePattern(tx2, pattern)).toBe(true);
    expect(matchIgnorePattern(tx3, pattern)).toBe(true);
  });

  it('배우자 이름 패턴 (*최유경*)', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '*최유경*',
      pattern_type: 'text',
    };

    const tx = { ...sampleTransaction, merchant: '최유경' };
    expect(matchIgnorePattern(tx, pattern)).toBe(true);
  });

  it('카드 결제 패턴 (*카드*)', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '*카드*',
      pattern_type: 'text',
    };

    const tx1 = { ...sampleTransaction, merchant: '삼성카드' };
    const tx2 = { ...sampleTransaction, merchant: '현대카드결제' };
    const tx3 = { ...sampleTransaction, merchant: 'KB국민카드이용' };

    expect(matchIgnorePattern(tx1, pattern)).toBe(true);
    expect(matchIgnorePattern(tx2, pattern)).toBe(true);
    expect(matchIgnorePattern(tx3, pattern)).toBe(true);
  });

  it('5000원 이하 패턴 (<5000)', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '<5000',
      pattern_type: 'amount',
    };

    const tx1 = { ...sampleTransaction, amount: 1000 };
    const tx2 = { ...sampleTransaction, amount: 4999 };
    const tx3 = { ...sampleTransaction, amount: 5000 };
    const tx4 = { ...sampleTransaction, amount: 5001 };

    expect(matchIgnorePattern(tx1, pattern)).toBe(true);
    expect(matchIgnorePattern(tx2, pattern)).toBe(true);
    expect(matchIgnorePattern(tx3, pattern)).toBe(false);
    expect(matchIgnorePattern(tx4, pattern)).toBe(false);
  });

  it('예금 이자 패턴 (*예금결산이자*)', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '*예금결산이자*',
      pattern_type: 'text',
    };

    const tx = { ...sampleTransaction, merchant: '예금결산이자' };
    expect(matchIgnorePattern(tx, pattern)).toBe(true);
  });

  it('상품권 충전 패턴 (온누리충전)', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '온누리충전',
      pattern_type: 'text',
    };

    const tx1 = { ...sampleTransaction, merchant: '온누리충전' };
    const tx2 = { ...sampleTransaction, merchant: '온누리자동충전' };

    expect(matchIgnorePattern(tx1, pattern)).toBe(true);
    expect(matchIgnorePattern(tx2, pattern)).toBe(false); // 정확히 일치해야 함
  });
});

describe('matchIgnorePattern - 엣지 케이스', () => {
  it('빈 패턴', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '',
      pattern_type: 'text',
    };

    expect(matchIgnorePattern(sampleTransaction, pattern)).toBe(false);
  });

  it('빈 이용처', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '네이버페이',
      pattern_type: 'text',
    };

    const tx = { ...sampleTransaction, merchant: '' };
    expect(matchIgnorePattern(tx, pattern)).toBe(false);
  });

  it('공백만 있는 이용처', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '네이버페이',
      pattern_type: 'text',
    };

    const tx = { ...sampleTransaction, merchant: '   ' };
    expect(matchIgnorePattern(tx, pattern)).toBe(false);
  });

  it('금액 0', () => {
    const pattern: IgnorePattern = {
      ...samplePattern,
      pattern: '<1000',
      pattern_type: 'amount',
    };

    const tx = { ...sampleTransaction, amount: 0 };
    expect(matchIgnorePattern(tx, pattern)).toBe(true);
  });
});
