/**
 * 초기화 대상 테이블 중앙 관리
 *
 * 앱에서 "전체 초기화" 시 삭제되어야 할 모든 테이블을 한 곳에서 정의합니다.
 * 새 테이블이 추가될 때 여기에 등록하면 초기화 시 자동으로 포함됩니다.
 *
 * 등록 방법:
 * 1. RESET_TABLE_CONFIGS에 새 항목 추가
 * 2. ownerColumn: owner 필터가 있는 테이블은 컬럼명 지정, 없으면 undefined
 * 3. category: 'data' | 'customization' | 'system' 중 선택
 */

/** 초기화 테이블 분류 */
export type ResetTableCategory =
  | 'data'           // 거래/파일 데이터 (항상 초기화)
  | 'customization'  // 사용자 설정 (preserveCustomizations=true 시 유지)
  | 'system'         // 시스템 데이터 (항상 초기화, owner 필터 없음)
  ;

/** 초기화 테이블 구성 */
export interface ResetTableConfig {
  /** Supabase 테이블명 */
  tableName: string;
  /** 표시 이름 (한글, 로그/UI용) */
  displayName: string;
  /** owner 필터 컬럼명. undefined이면 owner 구분 없이 전체 삭제 */
  ownerColumn?: string;
  /** 테이블 분류 */
  category: ResetTableCategory;
}

/**
 * 초기화 대상 테이블 목록
 *
 * 새 테이블 추가 시 여기에만 등록하면 초기화 로직에서 자동으로 처리됩니다.
 */
export const RESET_TABLE_CONFIGS: readonly ResetTableConfig[] = [
  // ── 데이터 테이블 (항상 초기화, preserveOwner 필터 적용) ──────────────
  {
    tableName: 'transactions',
    displayName: '거래 내역',
    ownerColumn: 'owner',
    category: 'data',
  },
  {
    tableName: 'uploaded_files',
    displayName: '업로드 파일 목록',
    ownerColumn: 'owner',
    category: 'data',
  },
  {
    tableName: 'ignore_patterns',
    displayName: '무시 패턴',
    ownerColumn: 'owner',
    category: 'data',
  },

  // ── 시스템 테이블 (항상 초기화, owner 필터 없음) ─────────────────────
  {
    tableName: 'action_history',
    displayName: '작업 이력',
    ownerColumn: undefined,
    category: 'system',
  },

  // ── 사용자 설정 테이블 (preserveCustomizations=true 시 유지) ──────────
  {
    tableName: 'category_mappings',
    displayName: '카테고리 매핑',
    ownerColumn: 'owner',
    category: 'customization',
  },
  {
    tableName: 'merchant_name_mappings',
    displayName: '이용처명 매핑',
    ownerColumn: 'owner',
    category: 'customization',
  },
  {
    tableName: 'owner_source_fingerprints',
    displayName: '소스 식별 정보',
    ownerColumn: undefined,
    category: 'customization',
  },

  // ┌──────────────────────────────────────────────────────────────────┐
  // │ 새 테이블 추가 시 여기에만 등록하세요.                             │
  // │ category: 'data' | 'customization' | 'system'                    │
  // │ ownerColumn: owner 컬럼명 (없으면 undefined)                      │
  // └──────────────────────────────────────────────────────────────────┘
] as const;

/** 분류별 테이블 필터 헬퍼 */
export function getResetTablesByCategory(
  category: ResetTableCategory
): readonly ResetTableConfig[] {
  return RESET_TABLE_CONFIGS.filter((c) => c.category === category);
}
