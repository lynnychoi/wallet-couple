/**
 * 룰 매칭 테스트
 */

import { describe, it, expect } from 'vitest';
import {
  normalizeTransaction,
  matchRule,
  findMatchingRules,
  findFirstMatchingRule,
} from '@/lib/rules/core/matcher';
import type { BankRule, ParsedTransaction } from '@/types';

// 테스트용 샘플 데이터
const sampleTransaction: ParsedTransaction = {
  date: '2026-01-17',
  merchant: '스타벅스 강남점',
  amount: 5500,
  category: '기타',
  is_installment: false,
  transaction_type: 'expense',
  rawDescription: '체크카드',
  rawCounterparty: '스타벅스 강남점',
  rawMemo: '',
  amountSigned: -5500,
};

const sampleRule: BankRule = {
  id: 'test-rule-1',
  owner: 'husband',
  name: '스타벅스 룰',
  enabled: true,
  priority: 100,
  match_field: 'merchant',
  match_type: 'contains',
  match_value: '스타벅스',
  min_amount: null,
  max_amount: null,
  source_type: null,
  account_id: null,
  action_flow_type: null,
  action_category: '외식/커피',
  action_merchant_name: null,
  action_ignore: null,
  match_count: 0,
  created_at: '2026-01-17T00:00:00Z',
  updated_at: '2026-01-17T00:00:00Z',
};

describe('normalizeTransaction', () => {
  it('거래 정규화 - 소문자 변환', () => {
    const tx: ParsedTransaction = {
      ...sampleTransaction,
      merchant: 'STARBUCKS',
      rawDescription: 'CHECK CARD',
      rawCounterparty: 'STARBUCKS GANGNAM',
    };

    const normalized = normalizeTransaction(tx);

    expect(normalized.merchantNorm).toBe('starbucks');
    expect(normalized.descriptionNorm).toBe('check card');
    expect(normalized.counterpartyNorm).toBe('starbucks gangnam');
  });

  it('거래 정규화 - 공백 정리', () => {
    const tx: ParsedTransaction = {
      ...sampleTransaction,
      merchant: '  스타벅스   강남점  ',
      rawDescription: '체크   카드',
    };

    const normalized = normalizeTransaction(tx);

    expect(normalized.merchantNorm).toBe('스타벅스 강남점');
    expect(normalized.descriptionNorm).toBe('체크 카드');
  });

  it('거래 정규화 - undefined 필드 처리', () => {
    const tx: ParsedTransaction = {
      ...sampleTransaction,
      rawDescription: undefined,
      rawCounterparty: undefined,
      rawMemo: undefined,
    };

    const normalized = normalizeTransaction(tx);

    expect(normalized.descriptionNorm).toBe('');
    expect(normalized.counterpartyNorm).toBe('');
  });
});

describe('matchRule - 매칭 타입', () => {
  it('contains 매칭', () => {
    const rule: BankRule = {
      ...sampleRule,
      match_type: 'contains',
      match_value: '스타벅스',
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });

  it('startsWith 매칭', () => {
    const rule: BankRule = {
      ...sampleRule,
      match_type: 'startsWith',
      match_value: '스타벅스',
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });

  it('endsWith 매칭', () => {
    const rule: BankRule = {
      ...sampleRule,
      match_type: 'endsWith',
      match_value: '강남점',
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });

  it('equals 매칭', () => {
    const rule: BankRule = {
      ...sampleRule,
      match_type: 'equals',
      match_value: '스타벅스 강남점',
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });

  it('regex 매칭', () => {
    const rule: BankRule = {
      ...sampleRule,
      match_type: 'regex',
      match_value: '스타벅스.*점$',
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });

  it('regex 매칭 실패 - 잘못된 정규식', () => {
    const rule: BankRule = {
      ...sampleRule,
      match_type: 'regex',
      match_value: '[invalid',  // 잘못된 정규식
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(false);
  });
});

describe('matchRule - 매칭 필드', () => {
  it('merchant 필드 매칭', () => {
    const rule: BankRule = {
      ...sampleRule,
      match_field: 'merchant',
      match_value: '스타벅스',
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });

  it('rawDescription 필드 매칭', () => {
    const rule: BankRule = {
      ...sampleRule,
      match_field: 'rawDescription',
      match_value: '체크카드',
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });

  it('rawCounterparty 필드 매칭', () => {
    const rule: BankRule = {
      ...sampleRule,
      match_field: 'rawCounterparty',
      match_value: '강남점',
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });

  it('descriptionNorm 필드 매칭', () => {
    const rule: BankRule = {
      ...sampleRule,
      match_field: 'descriptionNorm',
      match_value: '체크카드',
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });
});

describe('matchRule - 금액 조건', () => {
  it('최소 금액 조건 통과', () => {
    const rule: BankRule = {
      ...sampleRule,
      min_amount: 5000,
      max_amount: null,
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });

  it('최소 금액 조건 실패', () => {
    const rule: BankRule = {
      ...sampleRule,
      min_amount: 10000,
      max_amount: null,
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(false);
  });

  it('최대 금액 조건 통과', () => {
    const rule: BankRule = {
      ...sampleRule,
      min_amount: null,
      max_amount: 10000,
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });

  it('최대 금액 조건 실패', () => {
    const rule: BankRule = {
      ...sampleRule,
      min_amount: null,
      max_amount: 5000,
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(false);
  });

  it('금액 범위 조건 통과', () => {
    const rule: BankRule = {
      ...sampleRule,
      min_amount: 5000,
      max_amount: 6000,
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });

  it('금액 범위 조건 실패', () => {
    const rule: BankRule = {
      ...sampleRule,
      min_amount: 6000,
      max_amount: 7000,
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(false);
  });
});

describe('matchRule - 소스 타입 조건', () => {
  it('소스 타입 없을 때 통과', () => {
    const rule: BankRule = {
      ...sampleRule,
      source_type: null,
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule, '우리은행');

    expect(result.matched).toBe(true);
  });

  it('소스 타입 일치', () => {
    const rule: BankRule = {
      ...sampleRule,
      source_type: '우리은행',
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule, '우리은행');

    expect(result.matched).toBe(true);
  });

  it('소스 타입 불일치', () => {
    const rule: BankRule = {
      ...sampleRule,
      source_type: '토스뱅크',
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule, '우리은행');

    expect(result.matched).toBe(false);
  });
});

describe('matchRule - 비활성화된 룰', () => {
  it('비활성화된 룰도 매칭됨 (필터링은 호출자 책임)', () => {
    const rule: BankRule = {
      ...sampleRule,
      enabled: false,
    };

    const normalized = normalizeTransaction(sampleTransaction);
    const result = matchRule(normalized, rule);

    expect(result.matched).toBe(true);
  });
});

describe('findMatchingRules', () => {
  it('여러 룰 중 매칭되는 룰만 반환', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'rule-1', match_value: '스타벅스' },
      { ...sampleRule, id: 'rule-2', match_value: '이디야' },
      { ...sampleRule, id: 'rule-3', match_value: '강남' },
    ];

    const normalized = normalizeTransaction(sampleTransaction);
    const matches = findMatchingRules(normalized, rules);

    expect(matches.length).toBe(2);
    expect(matches.map(r => r.id)).toContain('rule-1');
    expect(matches.map(r => r.id)).toContain('rule-3');
  });

  it('비활성화된 룰 필터링', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'rule-1', match_value: '스타벅스', enabled: true },
      { ...sampleRule, id: 'rule-2', match_value: '스타벅스', enabled: false },
    ];

    const normalized = normalizeTransaction(sampleTransaction);
    const matches = findMatchingRules(normalized, rules);

    expect(matches.length).toBe(1);
    expect(matches[0].id).toBe('rule-1');
  });
});

describe('findFirstMatchingRule', () => {
  it('첫 번째 매칭 룰 반환', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'rule-1', match_value: '스타벅스' },
      { ...sampleRule, id: 'rule-2', match_value: '강남' },
    ];

    const normalized = normalizeTransaction(sampleTransaction);
    const firstMatch = findFirstMatchingRule(normalized, rules);

    expect(firstMatch).not.toBeNull();
    expect(firstMatch?.id).toBe('rule-1');
  });

  it('매칭 룰 없으면 null 반환', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'rule-1', match_value: '이디야' },
    ];

    const normalized = normalizeTransaction(sampleTransaction);
    const firstMatch = findFirstMatchingRule(normalized, rules);

    expect(firstMatch).toBeNull();
  });
});
