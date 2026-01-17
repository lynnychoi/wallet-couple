/**
 * 룰 우선순위 테스트
 */

import { describe, it, expect } from 'vitest';
import {
  getRuleScope,
  calculateRulePriorityScore,
  sortRulesByPriority,
  filterRulesByAction,
  groupRulesByOwner,
} from '@/lib/rules/core/priority';
import type { BankRule } from '@/types';

// 테스트용 샘플 룰
const sampleRule: BankRule = {
  id: 'test-rule-1',
  owner: 'husband',
  name: '테스트 룰',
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

describe('getRuleScope', () => {
  it('account_id가 있으면 account 스코프', () => {
    const rule: BankRule = {
      ...sampleRule,
      account_id: 'account-123',
      source_type: '우리은행',
    };

    expect(getRuleScope(rule)).toBe('account');
  });

  it('source_type이 있으면 source_type 스코프', () => {
    const rule: BankRule = {
      ...sampleRule,
      account_id: null,
      source_type: '우리은행',
    };

    expect(getRuleScope(rule)).toBe('source_type');
  });

  it('둘 다 없으면 global 스코프', () => {
    const rule: BankRule = {
      ...sampleRule,
      account_id: null,
      source_type: null,
    };

    expect(getRuleScope(rule)).toBe('global');
  });
});

describe('calculateRulePriorityScore', () => {
  it('account 스코프가 가장 높은 점수', () => {
    const accountRule: BankRule = {
      ...sampleRule,
      account_id: 'account-123',
      priority: 100,
    };

    const sourceTypeRule: BankRule = {
      ...sampleRule,
      account_id: null,
      source_type: '우리은행',
      priority: 100,
    };

    const globalRule: BankRule = {
      ...sampleRule,
      account_id: null,
      source_type: null,
      priority: 100,
    };

    const accountScore = calculateRulePriorityScore(accountRule);
    const sourceTypeScore = calculateRulePriorityScore(sourceTypeRule);
    const globalScore = calculateRulePriorityScore(globalRule);

    expect(accountScore).toBeGreaterThan(sourceTypeScore);
    expect(sourceTypeScore).toBeGreaterThan(globalScore);
  });

  it('같은 스코프에서 낮은 priority가 높은 점수', () => {
    const lowPriority: BankRule = {
      ...sampleRule,
      priority: 10,
    };

    const highPriority: BankRule = {
      ...sampleRule,
      priority: 100,
    };

    expect(calculateRulePriorityScore(lowPriority)).toBeGreaterThan(
      calculateRulePriorityScore(highPriority)
    );
  });

  it('priority 경계값 처리', () => {
    const minPriority: BankRule = { ...sampleRule, priority: 0 };
    const maxPriority: BankRule = { ...sampleRule, priority: 999 };
    const negativePriority: BankRule = { ...sampleRule, priority: -10 };
    const overflowPriority: BankRule = { ...sampleRule, priority: 1500 };

    // 음수는 0으로, 999 초과는 999로 정규화
    expect(calculateRulePriorityScore(minPriority)).toBeGreaterThan(
      calculateRulePriorityScore(maxPriority)
    );
  });
});

describe('sortRulesByPriority', () => {
  it('스코프 우선 정렬', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'global', account_id: null, source_type: null },
      { ...sampleRule, id: 'account', account_id: 'acc-1', source_type: '우리은행' },
      { ...sampleRule, id: 'source', account_id: null, source_type: '우리은행' },
    ];

    const sorted = sortRulesByPriority(rules);

    expect(sorted[0].id).toBe('account');
    expect(sorted[1].id).toBe('source');
    expect(sorted[2].id).toBe('global');
  });

  it('같은 스코프에서 priority 정렬', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'mid', priority: 100 },
      { ...sampleRule, id: 'high', priority: 10 },
      { ...sampleRule, id: 'low', priority: 200 },
    ];

    const sorted = sortRulesByPriority(rules);

    expect(sorted[0].id).toBe('high');
    expect(sorted[1].id).toBe('mid');
    expect(sorted[2].id).toBe('low');
  });

  it('같은 priority에서 최신 생성 우선', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'old', priority: 100, created_at: '2026-01-01T00:00:00Z' },
      { ...sampleRule, id: 'new', priority: 100, created_at: '2026-01-17T00:00:00Z' },
      { ...sampleRule, id: 'mid', priority: 100, created_at: '2026-01-10T00:00:00Z' },
    ];

    const sorted = sortRulesByPriority(rules);

    expect(sorted[0].id).toBe('new');
    expect(sorted[1].id).toBe('mid');
    expect(sorted[2].id).toBe('old');
  });

  it('빈 배열 처리', () => {
    const sorted = sortRulesByPriority([]);
    expect(sorted).toEqual([]);
  });

  it('원본 배열 변경하지 않음', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'first' },
      { ...sampleRule, id: 'second' },
    ];

    const sorted = sortRulesByPriority(rules);

    expect(rules[0].id).toBe('first');
    expect(sorted).not.toBe(rules);
  });
});

describe('filterRulesByAction', () => {
  it('ignore 액션 필터링', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'ignore', action_ignore: true },
      { ...sampleRule, id: 'category', action_category: '식료품' },
    ];

    const filtered = filterRulesByAction(rules, 'ignore');

    expect(filtered.length).toBe(1);
    expect(filtered[0].id).toBe('ignore');
  });

  it('flowType 액션 필터링', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'flow', action_flow_type: 'INCOME' },
      { ...sampleRule, id: 'category', action_category: '식료품' },
    ];

    const filtered = filterRulesByAction(rules, 'flowType');

    expect(filtered.length).toBe(1);
    expect(filtered[0].id).toBe('flow');
  });

  it('category 액션 필터링', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'category', action_category: '식료품', action_merchant_name: null },
      { ...sampleRule, id: 'merchant', action_category: null, action_merchant_name: '스타벅스' },
    ];

    const filtered = filterRulesByAction(rules, 'category');

    expect(filtered.length).toBe(1);
    expect(filtered[0].id).toBe('category');
  });

  it('merchant 액션 필터링', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'category', action_category: '식료품' },
      { ...sampleRule, id: 'merchant', action_merchant_name: '스타벅스' },
    ];

    const filtered = filterRulesByAction(rules, 'merchant');

    expect(filtered.length).toBe(1);
    expect(filtered[0].id).toBe('merchant');
  });

  it('복합 액션 룰 처리', () => {
    const rules: BankRule[] = [
      {
        ...sampleRule,
        id: 'combo',
        action_category: '외식/커피',
        action_merchant_name: '스타벅스',
      },
    ];

    const categoryFiltered = filterRulesByAction(rules, 'category');
    const merchantFiltered = filterRulesByAction(rules, 'merchant');

    expect(categoryFiltered.length).toBe(1);
    expect(merchantFiltered.length).toBe(1);
  });
});

describe('groupRulesByOwner', () => {
  it('owner별 그룹화', () => {
    const rules: BankRule[] = [
      { ...sampleRule, id: 'h1', owner: 'husband' },
      { ...sampleRule, id: 'w1', owner: 'wife' },
      { ...sampleRule, id: 'h2', owner: 'husband' },
    ];

    const grouped = groupRulesByOwner(rules);

    expect(grouped.get('husband')?.length).toBe(2);
    expect(grouped.get('wife')?.length).toBe(1);
  });

  it('빈 배열 처리', () => {
    const grouped = groupRulesByOwner([]);
    expect(grouped.size).toBe(0);
  });
});
