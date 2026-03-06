/**
 * 디자인 시스템 - 기본 팔레트
 * 브랜드, 시맨틱, 거래, 소유자, 중립 색상
 */

// ============================================
// 브랜드 컬러 (토스 블루)
// ============================================
export const brand = {
  primary: '#3182F6',      // 메인 브랜드 컬러
  primaryHover: '#1B64DA', // 호버 상태
  primaryPressed: '#0D4FC0', // 눌림 상태
  primaryLight: '#E8F3FF', // 밝은 배경
  primaryLighter: '#F0F7FF', // 더 밝은 배경
} as const;

// ============================================
// 시맨틱 컬러
// ============================================
export const semantic = {
  success: '#00C853',       // 성공, 소득
  successLight: '#E8F9EE',
  error: '#FF5252',         // 오류, 지출 증가
  errorLight: '#FFEBEE',
  warning: '#FFB300',       // 경고
  warningLight: '#FFF8E6',
  info: '#2196F3',          // 정보
  infoLight: '#E3F2FD',
} as const;

// ============================================
// 거래 유형 컬러
// ============================================
export const transaction = {
  expense: '#059669',       // 지출 (에메랄드 - Lynn 색상)
  expenseLight: '#D1FAE5',
  expenseDark: '#047857',   // 지출 진한 버전 (emerald-700)
  income: '#3182F6',        // 소득 (블루 - Terry 색상)
  incomeLight: '#E8F3FF',
  incomeDark: '#1D4ED8',    // 소득 진한 버전 (blue-700)
  balance: '#FF5252',       // 손익선 (빨간색)
  balancePositive: '#3182F6', // 양수 손익 (블루 - 소득)
  balanceNegative: '#059669', // 음수 손익 (에메랄드 - 지출)
} as const;

// ============================================
// 소유자 컬러
// ============================================
export const owner = {
  husband: '#3B82F6',       // 남편 (블루)
  husbandLight: '#DBEAFE',
  wife: '#059669',          // 아내 (에메랄드 - 소득 초록)
  wifeLight: '#D1FAE5',
  solo: '#6366F1',          // 1인 모드 (인디고)
  soloLight: '#E0E7FF',
} as const;

// ============================================
// 중립 컬러 (슬레이트 기반)
// ============================================
export const neutral = {
  // 배경
  white: '#FFFFFF',
  bg: '#F8FAFC',            // slate-50
  bgAlt: '#F1F5F9',         // slate-100

  // 텍스트
  textPrimary: '#0F172A',   // slate-900
  textSecondary: '#475569', // slate-600
  textTertiary: '#94A3B8',  // slate-400
  textDisabled: '#CBD5E1',  // slate-300

  // 테두리
  border: '#E2E8F0',        // slate-200
  borderLight: '#F1F5F9',   // slate-100
} as const;

// ============================================
// 차트 공통 스타일 (그리드, 축, 라벨)
// ============================================
export const chart = {
  gridStroke: neutral.border,        // '#E2E8F0'
  axisStroke: neutral.border,        // '#E2E8F0'
  tickFill: neutral.textTertiary,    // '#94A3B8'
  labelFill: '#64748B',              // slate-500
  tooltipBorder: neutral.border,     // '#E2E8F0'
} as const;
