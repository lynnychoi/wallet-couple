/**
 * 글로벌 타입 정의
 * Wallet Card Dashboard의 핵심 데이터 타입들을 정의합니다.
 */

/** 지출 카테고리 Set A: AI 자동 분류 대상 */
export const EXPENSE_CATEGORY_SET_A = [
  '식료품',
  '외식/커피',
  '쇼핑',
  '관리비',
  '통신/교통',
  '육아',
  '병원/미용',
  '기존할부',
  '대출이자',
  '양육비',
  '세금/기부',
] as const;

/** 지출 카테고리 Set B: 사용자 수동 변경 전용 */
export const EXPENSE_CATEGORY_SET_B = [
  '여행',
  '부모님지출',
  '친구/동료',
  '경조사/선물',
  '가전/가구',
  '기타',
] as const;

/** 소득 카테고리 */
export const INCOME_CATEGORIES = [
  '급여',
  '상여',
  '정부/환급',
  '강연/자문',
  '금융소득',
  '부모님지원',
  '기타소득',
] as const;

/** 기존 호환성을 위한 alias */
export const CATEGORY_SET_A = EXPENSE_CATEGORY_SET_A;
export const CATEGORY_SET_B = EXPENSE_CATEGORY_SET_B;

/** 모든 지출 카테고리 */
export const ALL_EXPENSE_CATEGORIES = [...EXPENSE_CATEGORY_SET_A, ...EXPENSE_CATEGORY_SET_B] as const;

/** 모든 카테고리 (지출 + 소득) */
export const ALL_CATEGORIES = [...ALL_EXPENSE_CATEGORIES, ...INCOME_CATEGORIES] as const;

export type CategoryA = (typeof CATEGORY_SET_A)[number];
export type CategoryB = (typeof CATEGORY_SET_B)[number];
/** 하드코딩된 카테고리 타입 (하위 호환성) */
export type HardcodedCategory = (typeof ALL_CATEGORIES)[number];
/** 동적 카테고리 포함 카테고리명 타입 */
export type Category = HardcodedCategory | (string & {});
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];
export type ExpenseCategory = (typeof ALL_EXPENSE_CATEGORIES)[number];

/**
 * 동적 카테고리 인터페이스
 * DB에서 조회한 카테고리 정보
 */
export interface DynamicCategory {
  id: string;
  name: string;
  description: string | null;
  transactionType: TransactionType;
  classificationType: 'ai' | 'manual';
  chartColor: string;
  badgeClass: string;
  isSystem: boolean;
  isActive: boolean;
  displayOrder: number;
  owner: Owner | null;
}

/** 거래 유형 */
export type TransactionType = 'expense' | 'income';

/**
 * 거래 흐름 유형 (은행 거래용 확장)
 * - EXPENSE: 지출
 * - INCOME: 소득
 * - TRANSFER: 내 계좌간 이체 (집계 제외)
 * - IGNORE: 무시 (중복, 카드결제 등)
 * - ADJUSTMENT: 조정 (오류정정 등)
 */
export type FlowType = 'EXPENSE' | 'INCOME' | 'TRANSFER' | 'IGNORE' | 'ADJUSTMENT';

/** 거래 내역 소유자 (부부 구분 + 1인 모드) */
export type Owner = 'husband' | 'wife' | 'solo';

/** 계정 모드 (1인/2인) */
export type AccountMode = 'single' | 'couple';

/** 데이터 소스 타입 */
export type SourceType =
  | '현대카드'
  | '롯데카드'
  | '삼성카드'
  | 'KB카드'
  | '토스뱅크'
  | '온누리'
  | '성남'
  | '우리은행'
  | '한국투자증권'
  | '직접입력'
  | '기타';

/** 거래 내역 (DB 스키마와 일치) */
export interface Transaction {
  id: string;
  transaction_date: string; // YYYY-MM-DD
  merchant_name: string;
  amount: number;
  category: Category;
  memo: string | null;
  source_type: SourceType;
  owner: Owner;
  is_deleted: boolean;
  /** 삭제 사유: 'threshold' (임계값) | 'manual' (수동) | null */
  deleted_reason?: 'threshold' | 'manual' | null;
  transaction_type: TransactionType; // 거래 유형 (지출/소득)
  raw_data: Record<string, unknown> | null;
  created_at: string;
  /** 거래 흐름 유형 (은행 거래용 확장) */
  flow_type?: FlowType;
  /** 무시 여부 (이체, 중복 거래 등) */
  is_ignored?: boolean;
  /** 이체 거래 쌍 연결 키 */
  transfer_group_key?: string | null;
}

/** 거래 내역 생성 DTO */
export interface CreateTransactionDto {
  transaction_date: string;
  merchant_name: string;
  amount: number;
  category: Category;
  memo?: string;
  source_type: SourceType;
  owner: Owner;
  transaction_type?: TransactionType;
  raw_data?: Record<string, unknown>;
}

/** 매핑 저장 범위 */
export type MappingScope = 'none' | 'personal' | 'shared';

/** 거래 내역 수정 DTO */
export interface UpdateTransactionDto {
  transaction_date?: string;
  merchant_name?: string;
  amount?: number;
  category?: Category;
  memo?: string;
  is_deleted?: boolean;
  deleted_reason?: 'threshold' | 'manual' | null;
  /** 매핑 저장 범위: none=저장 안 함, personal=나만, shared=공통(owner null) */
  mapping_scope?: MappingScope;
}

/** 파서 출력 스키마 (공통) */
export interface ParsedTransaction {
  date: string; // YYYY-MM-DD
  merchant: string;
  amount: number;
  category: Category;
  is_installment: boolean;
  transaction_type?: TransactionType; // 거래 유형 (기본값: expense)
  /** 부호 있는 금액 (입금: 양수, 출금: 음수) - 은행 거래용 */
  amountSigned?: number;
  /** 원본 적요/설명 - 은행 거래용 */
  rawDescription?: string;
  /** 원본 거래상대방/기재내용 - 은행 거래용 */
  rawCounterparty?: string;
  /** 원본 메모 - 은행 거래용 */
  rawMemo?: string;
  /** 거래 흐름 유형 - 은행 거래용 */
  flowType?: FlowType;
}

/** 파싱 결과 */
export interface ParseResult {
  success: boolean;
  data: ParsedTransaction[];
  source_type: SourceType;
  total_amount: number;
  billing_total?: number; // 이용대금명세서상의 청구 총액
  error?: string;
  error_code?: 'PASSWORD_REQUIRED' | 'WRONG_PASSWORD' | string;
  /** 카드번호/계좌번호 등 소유자 식별용 (owner 불일치 감지) */
  identifiers?: string[];
  /** 파일에서 추출한 소유자 이름 후보 (이름 기반 owner 감지용) */
  names?: string[];
}

/** Owner 불일치 경고 */
export interface OwnerMismatchWarning {
  detectedOwner: Owner;
  currentOwner: Owner;
  sourceType: SourceType;
  identifierDisplay: string;
}

/** API 응답 공통 타입 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/** 월별 필터 파라미터 */
export interface TransactionQueryParams {
  month: string; // YYYY-MM
  sort?: 'date_asc' | 'date_desc' | 'amount_asc' | 'amount_desc';
  category?: Category;
  owner?: Owner;
  /** 거래 유형 필터: 'expense' | 'income' | 'all' (기본: 'expense') */
  transactionType?: TransactionType | 'all';
  /** 페이지네이션: 반환할 최대 건수 */
  limit?: number;
  /** 페이지네이션: 건너뛸 건수 */
  offset?: number;
}

/** 대시보드 집계 데이터 */
export interface MonthlyAggregate {
  month: string;
  total_amount: number;
  by_category: {
    category: Category;
    amount: number;
    percentage: number;
  }[];
}

/** 액션 타입 */
export type ActionType = 'create' | 'update' | 'delete' | 'upload' | 'bulk_update' | 'bulk_delete';

/** 엔티티 타입 */
export type EntityType = 'transaction' | 'file' | 'transactions' | 'mapping';

/** 액션 히스토리 */
export interface ActionHistory {
  id: string;
  action_type: ActionType;
  entity_type: EntityType;
  entity_id: string | null;
  description: string;
  previous_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  affected_ids: string[];
  owner: Owner | null;
  mapping_id: string | null;
  created_at: string;
}

/** 액션 히스토리 생성 DTO */
export interface CreateActionHistoryDto {
  action_type: ActionType;
  entity_type: EntityType;
  entity_id?: string;
  description: string;
  previous_data?: Record<string, unknown> | null;
  new_data?: Record<string, unknown> | null;
  affected_ids?: string[];
  owner?: Owner;
  mapping_id?: string | null;
}

/** 모든 SourceType 목록 */
export const ALL_SOURCE_TYPES: SourceType[] = [
  '현대카드',
  '롯데카드',
  '삼성카드',
  'KB카드',
  '토스뱅크',
  '온누리',
  '성남',
  '우리은행',
  '한국투자증권',
  '직접입력',
  '기타',
];

/** 검색 기간 타입 */
export type PeriodType = 'current_month' | 'all' | 'custom';

/** 검색 필터 옵션 */
export interface SearchFilters {
  /** 기간 옵션 */
  periodType: PeriodType;
  /** 커스텀 기간 (periodType이 'custom'일 때) */
  dateRange?: {
    startDate: string; // YYYY-MM-DD
    endDate: string; // YYYY-MM-DD
  };
  /** 이용처 검색어 */
  merchantSearch?: string;
  /** 카테고리 필터 (복수) */
  categories?: Category[];
  /** 금액 범위 */
  amountRange?: {
    min?: number;
    max?: number;
  };
  /** 결제수단 필터 (복수) */
  sourceTypes?: SourceType[];
}

/** 검색 API 파라미터 */
export interface TransactionSearchParams {
  startDate?: string;
  endDate?: string;
  merchantSearch?: string;
  categories?: string; // 쉼표 구분
  sourceTypes?: string; // 쉼표 구분
  amountMin?: number;
  amountMax?: number;
  owner?: Owner;
  transactionType?: TransactionType | 'all';
  sort?: 'date_asc' | 'date_desc' | 'amount_asc' | 'amount_desc';
  limit?: number;
  offset?: number;
}

/** 검색 결과 */
export interface SearchResult {
  data: Transaction[];
  count: number;
  hasMore: boolean;
}

/** 무시 패턴 타입 */
export type IgnorePatternType = 'text' | 'amount' | 'merchant';

/** 무시 패턴 (업로드 시 자동 필터링) */
export interface IgnorePattern {
  id: string;
  pattern: string;
  description: string | null;
  pattern_type: IgnorePatternType;
  owner: Owner | null;
  match_count: number;
  created_at: string;
  updated_at: string;
}

/** 무시 패턴 생성 DTO */
export interface CreateIgnorePatternDto {
  pattern: string;
  description?: string;
  pattern_type: IgnorePatternType;
  owner?: Owner | null;
  /** 이 패턴 등록 시 함께 삭제되는 거래 ID 목록 (match_count + 히스토리 기록용) */
  affected_transaction_ids?: string[];
}

// ============================================
// 은행 거래 룰 타입
// ============================================

/** 룰 매칭 필드 */
export type RuleMatchField =
  | 'descriptionNorm'     // 정규화된 설명
  | 'rawDescription'      // 원본 적요
  | 'counterpartyNorm'    // 정규화된 거래상대방
  | 'rawCounterparty'     // 원본 기재내용
  | 'merchant';           // 이용처명

/** 룰 매칭 타입 */
export type RuleMatchType =
  | 'contains'      // 포함
  | 'startsWith'    // 시작
  | 'endsWith'      // 끝
  | 'equals'        // 일치
  | 'regex';        // 정규식

/** 은행 거래 룰 */
export interface BankRule {
  id: string;
  owner: Owner;
  name: string;
  enabled: boolean;
  priority: number;

  // 조건
  match_field: RuleMatchField;
  match_type: RuleMatchType;
  match_value: string;
  min_amount?: number | null;
  max_amount?: number | null;
  source_type?: SourceType | null;
  account_id?: string | null;

  // 액션
  action_flow_type?: FlowType | null;
  action_category?: Category | null;
  action_merchant_name?: string | null;
  action_ignore?: boolean | null;

  match_count: number;
  created_at: string;
  updated_at: string;
}

/** 은행 거래 룰 생성 DTO */
export interface CreateBankRuleDto {
  owner: Owner;
  name: string;
  enabled?: boolean;
  priority?: number;

  match_field: RuleMatchField;
  match_type: RuleMatchType;
  match_value: string;
  min_amount?: number | null;
  max_amount?: number | null;
  source_type?: SourceType | null;
  account_id?: string | null;

  action_flow_type?: FlowType | null;
  action_category?: Category | null;
  action_merchant_name?: string | null;
  action_ignore?: boolean | null;
}

/** 은행 거래 룰 수정 DTO */
export interface UpdateBankRuleDto {
  name?: string;
  enabled?: boolean;
  priority?: number;

  match_field?: RuleMatchField;
  match_type?: RuleMatchType;
  match_value?: string;
  min_amount?: number | null;
  max_amount?: number | null;
  source_type?: SourceType | null;
  account_id?: string | null;

  action_flow_type?: FlowType | null;
  action_category?: Category | null;
  action_merchant_name?: string | null;
  action_ignore?: boolean | null;
}

/** 룰 적용 결과 */
export interface RuleApplicationResult {
  transaction: ParsedTransaction;
  appliedRules: BankRule[];
  isIgnored: boolean;
  finalFlowType?: FlowType;
  finalCategory?: Category;
  finalMerchantName?: string;
}

// ============================================
// 계좌 관리 타입
// ============================================

/** 계좌 정보 */
export interface Account {
  id: string;
  owner: Owner;
  bank_name: string;
  account_alias: string;
  account_no_masked?: string | null;
  is_internal: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** 계좌 생성 DTO */
export interface CreateAccountDto {
  owner: Owner;
  bank_name: string;
  account_alias: string;
  account_no_masked?: string | null;
  is_internal?: boolean;
}

/** 계좌 수정 DTO */
export interface UpdateAccountDto {
  bank_name?: string;
  account_alias?: string;
  account_no_masked?: string | null;
  is_internal?: boolean;
  is_active?: boolean;
}

/** 이체 후보 (동일 금액, 근접 시간) */
export interface TransferCandidate {
  /** 출금 거래 */
  withdrawal: Transaction;
  /** 입금 거래 */
  deposit: Transaction;
  /** 시간 차이 (밀리초) */
  timeDiffMs: number;
  /** 신뢰도 점수 (0-100) */
  confidence: number;
}

// ============================================
// 룰 적용 히스토리 타입
// ============================================

/** 룰 적용 실행 타입 */
export type RuleRunType = 'upload' | 'reapply' | 'manual';

/** 룰 적용 실행 상태 */
export type RuleRunStatus = 'running' | 'completed' | 'failed' | 'rolled_back';

/** 룰 적용 실행 */
export interface RuleApplicationRun {
  id: string;
  owner: Owner;
  run_type: RuleRunType;
  started_at: string;
  completed_at?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  source_type?: string | null;
  total_transactions: number;
  rules_applied: number;
  transactions_changed: number;
  transactions_ignored: number;
  status: RuleRunStatus;
  error_message?: string | null;
}

/** 룰 적용 로그 (개별 거래) */
export interface RuleApplicationLog {
  id: string;
  transaction_id: string;
  rule_id?: string | null;
  run_id: string;
  applied_at: string;
  changed_fields: string[];
  previous_data: Record<string, unknown>;
  new_data: Record<string, unknown>;
}

/** 롤백 요청 */
export interface RollbackRequest {
  run_id: string;
}

// ============================================
// 금액 임계값 타입
// ============================================

/** 삭제 사유 */
export type DeletedReason = 'threshold' | 'manual' | null;

/** 금액 임계값 설정 */
export interface AmountThreshold {
  id: string;
  owner: Owner;
  income_threshold: number;
  expense_threshold: number;
  created_at: string;
  updated_at: string;
}

/** 금액 임계값 생성/수정 DTO */
export interface UpsertAmountThresholdDto {
  owner: Owner;
  income_threshold: number;
  expense_threshold: number;
}

/** 임계값 액션 타입 */
export type ThresholdActionType = 'delete' | 'restore' | 'preview';

/** 임계값 액션 요청 */
export interface ThresholdActionRequest {
  action: ThresholdActionType;
  owner: Owner;
  oldIncomeThreshold: number;
  oldExpenseThreshold: number;
  newIncomeThreshold: number;
  newExpenseThreshold: number;
}

/** 임계값 액션 미리보기 결과 */
export interface ThresholdActionPreview {
  incomeCount: number;
  expenseCount: number;
  totalCount: number;
}
