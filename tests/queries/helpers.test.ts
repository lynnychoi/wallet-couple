/**
 * queries/helpers.ts 단위 테스트
 */

import { describe, it, expect } from 'vitest';
import { getMonthDateRange, transactionKey, buildDuplicateKeySet } from '@/lib/supabase/queries/helpers';

describe('getMonthDateRange', () => {
  it('일반 월', () => {
    const { startDate, endDate } = getMonthDateRange('2025-03');
    expect(startDate).toBe('2025-03-01');
    expect(endDate).toBe('2025-03-31');
  });

  it('2월 (평년)', () => {
    const { startDate, endDate } = getMonthDateRange('2025-02');
    expect(startDate).toBe('2025-02-01');
    expect(endDate).toBe('2025-02-28');
  });

  it('2월 (윤년)', () => {
    const { startDate, endDate } = getMonthDateRange('2024-02');
    expect(startDate).toBe('2024-02-01');
    expect(endDate).toBe('2024-02-29');
  });

  it('30일 월', () => {
    const { endDate } = getMonthDateRange('2025-04');
    expect(endDate).toBe('2025-04-30');
  });

  it('12월', () => {
    const { endDate } = getMonthDateRange('2025-12');
    expect(endDate).toBe('2025-12-31');
  });
});

describe('transactionKey', () => {
  it('키 생성', () => {
    const key = transactionKey({
      transaction_date: '2025-03-01',
      merchant_name: '스타벅스',
      amount: 5000,
    });
    expect(key).toBe('2025-03-01|스타벅스|5000');
  });
});

describe('buildDuplicateKeySet', () => {
  it('빈 배열 → 빈 Set', () => {
    const set = buildDuplicateKeySet([]);
    expect(set.size).toBe(0);
  });

  it('중복 감지', () => {
    const transactions = [
      { transaction_date: '2025-03-01', merchant_name: '스타벅스', amount: 5000 },
      { transaction_date: '2025-03-02', merchant_name: '이마트', amount: 30000 },
    ];
    const set = buildDuplicateKeySet(transactions);

    expect(set.size).toBe(2);
    expect(set.has('2025-03-01|스타벅스|5000')).toBe(true);
    expect(set.has('2025-03-02|이마트|30000')).toBe(true);
    expect(set.has('2025-03-01|이마트|5000')).toBe(false);
  });
});
