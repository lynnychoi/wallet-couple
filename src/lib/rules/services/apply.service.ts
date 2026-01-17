/**
 * 룰 적용 서비스
 *
 * 거래 목록에 룰을 적용하여 FlowType, Category, MerchantName 결정
 */

import type {
  BankRule,
  Category,
  FlowType,
  Owner,
  ParsedTransaction,
  RuleApplicationResult,
  SourceType,
} from '@/types';
import { getRulesByOwner, incrementRuleMatchCounts } from '../repositories/rules.repo';
import {
  normalizeTransaction,
  findMatchingRules,
} from '../core/matcher';
import { sortRulesByPriority, filterRulesByAction } from '../core/priority';
import type {
  NormalizedTransaction,
  SingleRuleApplicationResult,
  RuleApplicationStats,
} from '../core/types';

/**
 * 거래의 기본 FlowType 결정
 * transaction_type 또는 amountSigned 기반
 */
function getDefaultFlowType(tx: ParsedTransaction): FlowType {
  // 명시적 flowType이 있으면 사용
  if (tx.flowType) {
    return tx.flowType;
  }

  // transaction_type이 있으면 변환
  if (tx.transaction_type === 'income') {
    return 'INCOME';
  }
  if (tx.transaction_type === 'expense') {
    return 'EXPENSE';
  }

  // amountSigned로 판단 (양수: 입금, 음수: 출금)
  if (tx.amountSigned !== undefined) {
    return tx.amountSigned > 0 ? 'INCOME' : 'EXPENSE';
  }

  // 기본값
  return 'EXPENSE';
}

/**
 * 거래의 기본 카테고리 결정
 */
function getDefaultCategory(tx: ParsedTransaction, flowType: FlowType): Category {
  // 이미 카테고리가 있으면 사용
  if (tx.category) {
    return tx.category;
  }

  // FlowType에 따른 기본값
  if (flowType === 'INCOME') {
    return '기타소득';
  }

  return '기타';
}

/**
 * 단일 거래에 룰 적용
 */
function applyRulesToSingleTransaction(
  normalized: NormalizedTransaction,
  sortedRules: BankRule[],
  sourceType?: SourceType
): SingleRuleApplicationResult {
  const tx = normalized.original;
  const appliedRules: BankRule[] = [];
  const changedFields: string[] = [];

  // 기본값 설정
  let finalFlowType = getDefaultFlowType(tx);
  let finalCategory = getDefaultCategory(tx, finalFlowType);
  let finalMerchantName = tx.merchant;
  let isIgnored = false;

  // 1. Ignore 룰 먼저 적용
  const ignoreRules = filterRulesByAction(sortedRules, 'ignore');
  const matchingIgnoreRules = findMatchingRules(normalized, ignoreRules, sourceType);

  if (matchingIgnoreRules.length > 0) {
    const firstIgnoreRule = matchingIgnoreRules[0];
    isIgnored = true;
    appliedRules.push(firstIgnoreRule);
    changedFields.push('is_ignored');

    // Ignore면 다른 룰 적용 스킵
    return {
      transaction: tx,
      normalized,
      appliedRules,
      isIgnored: true,
      finalFlowType: 'IGNORE',
      finalCategory,
      finalMerchantName,
      changedFields,
    };
  }

  // 2. FlowType 룰 적용
  const flowTypeRules = filterRulesByAction(sortedRules, 'flowType');
  const matchingFlowTypeRules = findMatchingRules(normalized, flowTypeRules, sourceType);

  if (matchingFlowTypeRules.length > 0) {
    const firstFlowTypeRule = matchingFlowTypeRules[0];
    if (firstFlowTypeRule.action_flow_type) {
      finalFlowType = firstFlowTypeRule.action_flow_type;
      appliedRules.push(firstFlowTypeRule);
      changedFields.push('flow_type');
    }
  }

  // 3. Category 룰 적용
  const categoryRules = filterRulesByAction(sortedRules, 'category');
  const matchingCategoryRules = findMatchingRules(normalized, categoryRules, sourceType);

  if (matchingCategoryRules.length > 0) {
    const firstCategoryRule = matchingCategoryRules[0];
    if (firstCategoryRule.action_category) {
      finalCategory = firstCategoryRule.action_category;
      appliedRules.push(firstCategoryRule);
      changedFields.push('category');
    }
  }

  // 4. Merchant 룰 적용
  const merchantRules = filterRulesByAction(sortedRules, 'merchant');
  const matchingMerchantRules = findMatchingRules(normalized, merchantRules, sourceType);

  if (matchingMerchantRules.length > 0) {
    const firstMerchantRule = matchingMerchantRules[0];
    if (firstMerchantRule.action_merchant_name) {
      finalMerchantName = firstMerchantRule.action_merchant_name;
      appliedRules.push(firstMerchantRule);
      changedFields.push('merchant_name');
    }
  }

  return {
    transaction: tx,
    normalized,
    appliedRules,
    isIgnored,
    finalFlowType,
    finalCategory,
    finalMerchantName,
    changedFields,
  };
}

/**
 * 거래 목록에 룰 적용 (메인 함수)
 *
 * @param transactions 거래 목록
 * @param owner 소유자
 * @param sourceType 소스 타입 (선택적)
 * @returns 룰 적용 결과 목록
 */
export async function applyRules(
  transactions: ParsedTransaction[],
  owner: Owner,
  sourceType?: SourceType
): Promise<RuleApplicationResult[]> {
  if (transactions.length === 0) {
    return [];
  }

  // 1. 룰 조회
  const rulesResult = await getRulesByOwner(owner, {
    enabledOnly: true,
    sourceType,
  });

  if (rulesResult.error) {
    console.error('Failed to fetch rules:', rulesResult.error);
    // 룰 조회 실패 시 기본값으로 처리
    return transactions.map((tx) => ({
      transaction: tx,
      appliedRules: [],
      isIgnored: false,
      finalFlowType: getDefaultFlowType(tx),
      finalCategory: getDefaultCategory(tx, getDefaultFlowType(tx)),
      finalMerchantName: tx.merchant,
    }));
  }

  // 2. 룰 우선순위 정렬
  const sortedRules = sortRulesByPriority(rulesResult.data);

  // 3. 각 거래에 룰 적용
  const results: RuleApplicationResult[] = [];
  const appliedRuleIds: string[] = [];

  for (const tx of transactions) {
    const normalized = normalizeTransaction(tx);
    const singleResult = applyRulesToSingleTransaction(normalized, sortedRules, sourceType);

    // 적용된 룰 ID 수집
    for (const rule of singleResult.appliedRules) {
      if (!appliedRuleIds.includes(rule.id)) {
        appliedRuleIds.push(rule.id);
      }
    }

    results.push({
      transaction: tx,
      appliedRules: singleResult.appliedRules,
      isIgnored: singleResult.isIgnored,
      finalFlowType: singleResult.finalFlowType,
      finalCategory: singleResult.finalCategory,
      finalMerchantName: singleResult.finalMerchantName,
    });
  }

  // 4. 적용된 룰의 match_count 증가 (비동기)
  if (appliedRuleIds.length > 0) {
    incrementRuleMatchCounts(appliedRuleIds).catch((err) => {
      console.error('Failed to increment match counts:', err);
    });
  }

  return results;
}

/**
 * 룰 적용 미리보기
 * DB 변경 없이 룰 적용 결과만 반환
 */
export async function previewRuleApplication(
  transactions: ParsedTransaction[],
  rules: BankRule[],
  sourceType?: SourceType
): Promise<SingleRuleApplicationResult[]> {
  const sortedRules = sortRulesByPriority(rules);

  return transactions.map((tx) => {
    const normalized = normalizeTransaction(tx);
    return applyRulesToSingleTransaction(normalized, sortedRules, sourceType);
  });
}

/**
 * 단일 룰 미리보기
 * 특정 룰이 거래 목록에 매칭되는 결과 반환
 */
export async function previewSingleRule(
  transactions: ParsedTransaction[],
  rule: BankRule,
  sourceType?: SourceType
): Promise<{ matched: ParsedTransaction[]; notMatched: ParsedTransaction[] }> {
  const matched: ParsedTransaction[] = [];
  const notMatched: ParsedTransaction[] = [];

  for (const tx of transactions) {
    const normalized = normalizeTransaction(tx);
    const matchingRules = findMatchingRules(normalized, [rule], sourceType);

    if (matchingRules.length > 0) {
      matched.push(tx);
    } else {
      notMatched.push(tx);
    }
  }

  return { matched, notMatched };
}

/**
 * 룰 적용 통계 계산
 */
export function calculateRuleStats(
  results: RuleApplicationResult[]
): RuleApplicationStats {
  const ruleMatchCounts = new Map<string, number>();
  let ignoredCount = 0;
  let ruleAppliedCount = 0;

  for (const result of results) {
    if (result.isIgnored) {
      ignoredCount++;
    }

    if (result.appliedRules.length > 0) {
      ruleAppliedCount++;

      for (const rule of result.appliedRules) {
        const count = ruleMatchCounts.get(rule.id) || 0;
        ruleMatchCounts.set(rule.id, count + 1);
      }
    }
  }

  return {
    totalTransactions: results.length,
    ignoredCount,
    ruleAppliedCount,
    ruleMatchCounts,
  };
}
