/**
 * 룰 우선순위 계산 모듈
 *
 * 룰의 스코프와 priority 값을 기반으로 우선순위 정렬
 *
 * 우선순위 결정 규칙:
 * 1. 스코프가 좁을수록 우선 (account > source_type > global)
 * 2. 같은 스코프면 priority 숫자가 작을수록 우선
 * 3. priority도 같으면 생성 순서 (최신 우선)
 */

import type { BankRule } from '@/types';
import { type RuleScope, SCOPE_SCORES } from './types';

/**
 * 룰의 스코프 결정
 */
export function getRuleScope(rule: BankRule): RuleScope {
  if (rule.account_id) {
    return 'account';
  }

  if (rule.source_type) {
    return 'source_type';
  }

  return 'global';
}

/**
 * 룰의 우선순위 점수 계산
 * 점수가 높을수록 우선순위 높음
 *
 * 계산: (스코프 점수 * 1000) + (1000 - priority)
 * - 스코프 점수: account=300, source_type=200, global=100
 * - priority: 1~999 (낮을수록 우선)
 */
export function calculateRulePriorityScore(rule: BankRule): number {
  const scope = getRuleScope(rule);
  const scopeScore = SCOPE_SCORES[scope];

  // priority 범위를 0-999로 정규화 (기본값 100)
  const normalizedPriority = Math.max(0, Math.min(999, rule.priority || 100));

  // 스코프 점수 + 역 priority (낮은 priority가 높은 점수)
  return scopeScore * 1000 + (1000 - normalizedPriority);
}

/**
 * 룰 목록을 우선순위 순으로 정렬
 * 반환된 목록에서 첫 번째 룰이 가장 높은 우선순위
 */
export function sortRulesByPriority(rules: BankRule[]): BankRule[] {
  return [...rules].sort((a, b) => {
    const scoreA = calculateRulePriorityScore(a);
    const scoreB = calculateRulePriorityScore(b);

    // 점수 내림차순 (높은 점수가 먼저)
    if (scoreA !== scoreB) {
      return scoreB - scoreA;
    }

    // 점수가 같으면 최신 생성 우선
    const dateA = new Date(a.created_at).getTime();
    const dateB = new Date(b.created_at).getTime();
    return dateB - dateA;
  });
}

/**
 * 특정 액션 타입에 해당하는 룰만 필터링
 */
export function filterRulesByAction(
  rules: BankRule[],
  actionType: 'ignore' | 'flowType' | 'category' | 'merchant'
): BankRule[] {
  return rules.filter((rule) => {
    switch (actionType) {
      case 'ignore':
        return rule.action_ignore === true;
      case 'flowType':
        return rule.action_flow_type != null;
      case 'category':
        return rule.action_category != null;
      case 'merchant':
        return rule.action_merchant_name != null;
      default:
        return false;
    }
  });
}

/**
 * owner별로 룰 그룹화
 */
export function groupRulesByOwner(rules: BankRule[]): Map<string, BankRule[]> {
  const groups = new Map<string, BankRule[]>();

  for (const rule of rules) {
    const existing = groups.get(rule.owner) || [];
    existing.push(rule);
    groups.set(rule.owner, existing);
  }

  return groups;
}
