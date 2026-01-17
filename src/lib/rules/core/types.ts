/**
 * 룰 엔진 코어 타입
 *
 * 은행 거래 룰 적용을 위한 상세 타입 정의
 */

import type {
  BankRule,
  Category,
  FlowType,
  ParsedTransaction,
  RuleMatchField,
  RuleMatchType,
} from '@/types';

/** 정규화된 거래 (룰 적용 대상) */
export interface NormalizedTransaction {
  /** 원본 파싱 거래 */
  original: ParsedTransaction;
  /** 정규화된 설명 (소문자, 공백 정리) */
  descriptionNorm: string;
  /** 정규화된 거래상대방 */
  counterpartyNorm: string;
  /** 정규화된 이용처명 */
  merchantNorm: string;
  /** 부호 있는 금액 */
  amountSigned: number;
}

/** 룰 매칭 결과 */
export interface RuleMatchResult {
  matched: boolean;
  rule: BankRule;
  /** 매칭된 필드 값 */
  matchedValue?: string;
}

/** 단일 거래에 대한 룰 적용 결과 */
export interface SingleRuleApplicationResult {
  /** 원본 거래 */
  transaction: ParsedTransaction;
  /** 정규화된 거래 */
  normalized: NormalizedTransaction;
  /** 적용된 룰 목록 (우선순위 순) */
  appliedRules: BankRule[];
  /** 무시 여부 */
  isIgnored: boolean;
  /** 최종 FlowType */
  finalFlowType: FlowType;
  /** 최종 카테고리 */
  finalCategory: Category;
  /** 최종 이용처명 */
  finalMerchantName: string;
  /** 변경된 필드들 */
  changedFields: string[];
}

/** 룰 적용 통계 */
export interface RuleApplicationStats {
  /** 전체 거래 수 */
  totalTransactions: number;
  /** 무시된 거래 수 */
  ignoredCount: number;
  /** 룰 적용된 거래 수 */
  ruleAppliedCount: number;
  /** 룰별 적용 횟수 */
  ruleMatchCounts: Map<string, number>;
}

/** 룰 스코프 (우선순위 계산용) */
export type RuleScope = 'account' | 'source_type' | 'global';

/** 룰 스코프 점수 (높을수록 우선) */
export const SCOPE_SCORES: Record<RuleScope, number> = {
  account: 300,
  source_type: 200,
  global: 100,
};

/** 매칭 필드 접근자 */
export type FieldAccessor = (tx: NormalizedTransaction) => string;

/** 매칭 필드 맵 */
export const FIELD_ACCESSORS: Record<RuleMatchField, FieldAccessor> = {
  descriptionNorm: (tx) => tx.descriptionNorm,
  rawDescription: (tx) => tx.original.rawDescription || '',
  counterpartyNorm: (tx) => tx.counterpartyNorm,
  rawCounterparty: (tx) => tx.original.rawCounterparty || '',
  merchant: (tx) => tx.merchantNorm,
};

/** 매칭 함수 타입 */
export type MatchFunction = (value: string, pattern: string) => boolean;

/** 매칭 함수 맵 */
export const MATCH_FUNCTIONS: Record<RuleMatchType, MatchFunction> = {
  contains: (value, pattern) => value.includes(pattern),
  startsWith: (value, pattern) => value.startsWith(pattern),
  endsWith: (value, pattern) => value.endsWith(pattern),
  equals: (value, pattern) => value === pattern,
  regex: (value, pattern) => {
    try {
      return new RegExp(pattern, 'i').test(value);
    } catch {
      return false;
    }
  },
};
