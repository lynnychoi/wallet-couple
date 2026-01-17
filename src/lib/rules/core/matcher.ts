/**
 * 룰 패턴 매칭 모듈
 *
 * 거래와 룰의 조건을 비교하여 매칭 여부를 결정
 */

import type { BankRule, ParsedTransaction, SourceType } from '@/types';
import type { NormalizedTransaction, RuleMatchResult } from './types';
import { FIELD_ACCESSORS, MATCH_FUNCTIONS } from './types';

/**
 * 거래 정규화
 * 룰 매칭을 위해 거래 데이터를 정규화
 */
export function normalizeTransaction(
  transaction: ParsedTransaction
): NormalizedTransaction {
  // 정규화: 소문자 변환, 연속 공백 제거, 앞뒤 공백 제거
  const normalize = (str: string | undefined): string =>
    (str || '').toLowerCase().replace(/\s+/g, ' ').trim();

  return {
    original: transaction,
    descriptionNorm: normalize(transaction.rawDescription),
    counterpartyNorm: normalize(transaction.rawCounterparty),
    merchantNorm: normalize(transaction.merchant),
    amountSigned: transaction.amountSigned ?? transaction.amount,
  };
}

/**
 * 금액 조건 검사
 */
function checkAmountCondition(
  amount: number,
  minAmount?: number | null,
  maxAmount?: number | null
): boolean {
  const absAmount = Math.abs(amount);

  if (minAmount != null && absAmount < minAmount) {
    return false;
  }

  if (maxAmount != null && absAmount > maxAmount) {
    return false;
  }

  return true;
}

/**
 * 소스 타입 조건 검사
 */
function checkSourceTypeCondition(
  transactionSourceType: SourceType | undefined,
  ruleSourceType?: SourceType | string | null
): boolean {
  // 룰에 소스 타입 조건이 없으면 통과
  if (!ruleSourceType) {
    return true;
  }

  return transactionSourceType === ruleSourceType;
}

/**
 * 단일 룰 매칭 검사
 */
export function matchRule(
  normalized: NormalizedTransaction,
  rule: BankRule,
  sourceType?: SourceType
): RuleMatchResult {
  // 1. 소스 타입 조건 검사
  if (!checkSourceTypeCondition(sourceType, rule.source_type)) {
    return { matched: false, rule };
  }

  // 2. 금액 조건 검사
  if (!checkAmountCondition(normalized.amountSigned, rule.min_amount, rule.max_amount)) {
    return { matched: false, rule };
  }

  // 3. 필드 값 추출
  const fieldAccessor = FIELD_ACCESSORS[rule.match_field];
  if (!fieldAccessor) {
    console.warn(`Unknown match field: ${rule.match_field}`);
    return { matched: false, rule };
  }

  const fieldValue = fieldAccessor(normalized);

  // 4. 패턴 매칭
  const matchFunction = MATCH_FUNCTIONS[rule.match_type];
  if (!matchFunction) {
    console.warn(`Unknown match type: ${rule.match_type}`);
    return { matched: false, rule };
  }

  // 패턴도 정규화 (regex 제외)
  const normalizedPattern =
    rule.match_type === 'regex'
      ? rule.match_value
      : rule.match_value.toLowerCase().trim();

  const matched = matchFunction(fieldValue, normalizedPattern);

  return {
    matched,
    rule,
    matchedValue: matched ? fieldValue : undefined,
  };
}

/**
 * 여러 룰에서 매칭되는 룰들 찾기
 * 우선순위 정렬은 호출하는 쪽에서 처리
 */
export function findMatchingRules(
  normalized: NormalizedTransaction,
  rules: BankRule[],
  sourceType?: SourceType
): BankRule[] {
  const matchingRules: BankRule[] = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;

    const result = matchRule(normalized, rule, sourceType);
    if (result.matched) {
      matchingRules.push(rule);
    }
  }

  return matchingRules;
}

/**
 * 첫 번째 매칭 룰 찾기 (우선순위 가장 높은 룰)
 * 룰은 이미 우선순위 순으로 정렬되어 있다고 가정
 */
export function findFirstMatchingRule(
  normalized: NormalizedTransaction,
  rules: BankRule[],
  sourceType?: SourceType
): BankRule | null {
  for (const rule of rules) {
    if (!rule.enabled) continue;

    const result = matchRule(normalized, rule, sourceType);
    if (result.matched) {
      return rule;
    }
  }

  return null;
}
