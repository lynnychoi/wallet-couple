/**
 * 디자인 시스템 - 중앙화된 색상 정의
 * 토스 스타일 블루 기반 + Material Design 원칙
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
  expense: '#3182F6',       // 지출 (파란색 - 브랜드 블루)
  expenseLight: '#E8F3FF',
  expenseDark: '#1D4ED8',   // 지출 진한 버전
  income: '#059669',        // 소득 (짙은 초록 - emerald-600)
  incomeLight: '#D1FAE5',
  incomeDark: '#047857',    // 소득 진한 버전 (emerald-700)
  balance: '#FF5252',       // 손익선 (빨간색)
  balancePositive: '#059669', // 양수 손익 (초록)
  balanceNegative: '#3182F6', // 음수 손익 (파랑)
} as const;

// ============================================
// 소유자 컬러
// ============================================
export const owner = {
  husband: '#3B82F6',       // 남편 (블루)
  husbandLight: '#DBEAFE',
  wife: '#EC4899',          // 아내 (핑크)
  wifeLight: '#FCE7F3',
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
// 차트 컬러 - 지출 카테고리 (17개)
// 순수 블루/스카이/시안/인디고 계열 (초록, 보라/퍼플 제외 - 소득과 구분)
// ============================================
export const expenseChartColors = {
  // 고정비용 (딥 블루/인디고 계열)
  관리비: '#3B82F6',        // blue-500 (브랜드 블루)
  대출이자: '#2563EB',      // blue-600 (진한 블루)
  기존할부: '#1D4ED8',      // blue-700 (더 진한 블루)
  '세금/기부': '#4F46E5',          // indigo-600 (인디고)
  양육비: '#6366F1',        // indigo-500 (밝은 인디고)

  // 생활필수 (스카이블루/시안 계열)
  식료품: '#0EA5E9',        // sky-500 (스카이 블루)
  '외식/커피': '#38BDF8',   // sky-400 (밝은 스카이)
  '통신/교통': '#0284C7',   // sky-600 (딥 스카이)

  // 개인/생활 (시안 계열)
  쇼핑: '#0891B2',          // cyan-600 (시안)
  '병원/미용': '#06B6D4',   // cyan-500 (밝은 시안)
  육아: '#22D3EE',          // cyan-400 (라이트 시안)

  // 사교/특별 (인디고/딥 블루 계열)
  여행: '#4338CA',          // indigo-700 (딥 인디고)
  부모님지출: '#4F46E5',    // indigo-600 (인디고)
  '친구/동료': '#818CF8',   // indigo-400 (라이트 인디고)
  '경조사/선물': '#1E40AF', // blue-800 (딥 블루)
  '가전/가구': '#3730A3',   // indigo-800 (딥 인디고)

  // 기타
  기타: '#94A3B8',          // slate-400
} as const;

// ============================================
// 차트 컬러 - 소득 카테고리 (7개)
// 그린 계열 - 성장과 수익
// ============================================
export const incomeChartColors = {
  급여: '#059669',          // emerald-600 (메인 수입)
  상여: '#10B981',          // emerald-500
  '정부/환급': '#34D399',   // emerald-400
  '강연/자문': '#6EE7B7',   // emerald-300
  금융소득: '#A7F3D0',      // emerald-200
  부모님지원: '#14B8A6',    // teal-500 (부모님 지원 - 틸 계열)
  기타소득: '#D1FAE5',      // emerald-100
} as const;

// ============================================
// 차트 컬러 - 전체 필터용 소득 (owner+category 조합)
// 남편: 블루 계열, 아내: 핑크 계열
// ============================================
export const ownerIncomeChartColors = {
  '남편 급여': '#3B82F6',     // blue-500 (남편 메인)
  '남편 강연': '#60A5FA',     // blue-400 (남편 강연/자문)
  '남편 기타': '#93C5FD',     // blue-300 (남편 기타소득)
  '아내 급여': '#EC4899',     // pink-500 (아내 메인)
  '아내 기타': '#F9A8D4',     // pink-300 (아내 기타소득)
} as const;

// ============================================
// 통합 차트 컬러 (23개 + etc. + owner 조합)
// ============================================
export const chartColors: Record<string, string> = {
  ...expenseChartColors,
  ...incomeChartColors,
  ...ownerIncomeChartColors,
  'etc.': '#94A3B8',        // 기타와 동일
} as const;

// ============================================
// 배지 컬러 (TransactionRow용)
// Tailwind 클래스 형태
// ============================================
export const badgeColors: Record<string, string> = {
  // 지출 카테고리 - 블루/스카이/시안/인디고 (보라/퍼플 제외)
  관리비: 'bg-blue-50 text-blue-700',
  대출이자: 'bg-blue-100 text-blue-700',
  기존할부: 'bg-blue-100 text-blue-800',
  '세금/기부': 'bg-indigo-50 text-indigo-700',
  양육비: 'bg-indigo-50 text-indigo-600',
  식료품: 'bg-sky-50 text-sky-700',
  '외식/커피': 'bg-sky-50 text-sky-600',
  '통신/교통': 'bg-sky-100 text-sky-700',
  쇼핑: 'bg-cyan-100 text-cyan-700',
  '병원/미용': 'bg-cyan-50 text-cyan-700',
  육아: 'bg-cyan-50 text-cyan-600',
  여행: 'bg-indigo-100 text-indigo-700',
  부모님지출: 'bg-indigo-50 text-indigo-600',
  '친구/동료': 'bg-indigo-50 text-indigo-500',
  '경조사/선물': 'bg-blue-100 text-blue-800',
  '가전/가구': 'bg-indigo-100 text-indigo-800',
  기타: 'bg-slate-50 text-slate-500',

  // 소득 카테고리 (그린 계열 - 지출과 명확히 구분)
  급여: 'bg-emerald-100 text-emerald-700',
  상여: 'bg-emerald-50 text-emerald-600',
  '정부/환급': 'bg-emerald-50 text-emerald-500',
  '강연/자문': 'bg-emerald-50 text-emerald-500',
  금융소득: 'bg-emerald-50 text-emerald-500',
  부모님지원: 'bg-teal-50 text-teal-600',
  기타소득: 'bg-emerald-50 text-emerald-400',
} as const;

// ============================================
// 색상 프리셋 (새 카테고리 생성용)
// SaaS 표준 색상 팔레트 기반
// ============================================

/** 지출 카테고리 색상 프리셋 (16개) - 블루~스카이~시안~인디고 계열 (보라/퍼플 제외) */
export const EXPENSE_COLOR_PRESETS = [
  { color: '#1E40AF', badge: 'bg-blue-100 text-blue-800', name: '딥 블루' },
  { color: '#1D4ED8', badge: 'bg-blue-100 text-blue-800', name: '블루 800' },
  { color: '#2563EB', badge: 'bg-blue-100 text-blue-700', name: '블루' },
  { color: '#3B82F6', badge: 'bg-blue-50 text-blue-700', name: '브라이트 블루' },
  { color: '#60A5FA', badge: 'bg-blue-50 text-blue-600', name: '라이트 블루' },
  { color: '#0284C7', badge: 'bg-sky-100 text-sky-700', name: '딥 스카이' },
  { color: '#0EA5E9', badge: 'bg-sky-50 text-sky-700', name: '스카이' },
  { color: '#38BDF8', badge: 'bg-sky-50 text-sky-600', name: '라이트 스카이' },
  { color: '#0891B2', badge: 'bg-cyan-100 text-cyan-700', name: '딥 시안' },
  { color: '#06B6D4', badge: 'bg-cyan-50 text-cyan-700', name: '시안' },
  { color: '#22D3EE', badge: 'bg-cyan-50 text-cyan-600', name: '라이트 시안' },
  { color: '#3730A3', badge: 'bg-indigo-100 text-indigo-800', name: '딥 인디고' },
  { color: '#4338CA', badge: 'bg-indigo-100 text-indigo-700', name: '인디고 700' },
  { color: '#4F46E5', badge: 'bg-indigo-100 text-indigo-700', name: '인디고' },
  { color: '#6366F1', badge: 'bg-indigo-50 text-indigo-600', name: '라이트 인디고' },
  { color: '#818CF8', badge: 'bg-indigo-50 text-indigo-500', name: '페일 인디고' },
] as const;

/** 소득 카테고리 색상 프리셋 (14개) - 그린~라임~옐로우 계열 */
export const INCOME_COLOR_PRESETS = [
  { color: '#047857', badge: 'bg-emerald-100 text-emerald-800', name: '딥 에메랄드' },
  { color: '#059669', badge: 'bg-emerald-100 text-emerald-700', name: '에메랄드' },
  { color: '#10B981', badge: 'bg-emerald-50 text-emerald-600', name: '브라이트 에메랄드' },
  { color: '#34D399', badge: 'bg-emerald-50 text-emerald-500', name: '라이트 에메랄드' },
  { color: '#16A34A', badge: 'bg-green-100 text-green-700', name: '그린' },
  { color: '#22C55E', badge: 'bg-green-50 text-green-600', name: '브라이트 그린' },
  { color: '#4ADE80', badge: 'bg-green-50 text-green-500', name: '라이트 그린' },
  { color: '#14B8A6', badge: 'bg-teal-50 text-teal-600', name: '틸' },
  { color: '#65A30D', badge: 'bg-lime-100 text-lime-700', name: '라임' },
  { color: '#84CC16', badge: 'bg-lime-50 text-lime-600', name: '브라이트 라임' },
  { color: '#A3E635', badge: 'bg-lime-50 text-lime-500', name: '라이트 라임' },
  { color: '#EAB308', badge: 'bg-yellow-100 text-yellow-700', name: '옐로우' },
  { color: '#FACC15', badge: 'bg-yellow-50 text-yellow-600', name: '브라이트 옐로우' },
  { color: '#F59E0B', badge: 'bg-amber-50 text-amber-600', name: '앰버' },
] as const;

/** 전체 색상 프리셋 */
export const ALL_COLOR_PRESETS = [...EXPENSE_COLOR_PRESETS, ...INCOME_COLOR_PRESETS];

export type ExpenseColorPreset = typeof EXPENSE_COLOR_PRESETS[number];
export type IncomeColorPreset = typeof INCOME_COLOR_PRESETS[number];
export type ColorPreset = ExpenseColorPreset | IncomeColorPreset;

// ============================================
// 동적 카테고리 색상 캐시
// ============================================

import type { TransactionType } from '@/types';

/** 동적 카테고리 색상 캐시 */
let dynamicCategoryColors: Map<string, string> = new Map();
let dynamicBadgeColors: Map<string, string> = new Map();

/**
 * 색상 캐시 키 생성 (transaction_type:name 형식)
 */
function colorCacheKey(category: string, transactionType?: TransactionType): string {
  return transactionType ? `${transactionType}:${category}` : category;
}

/**
 * 동적 카테고리 색상 캐시 업데이트
 * @param categories - 카테고리 목록 (chart_color, badge_class, transaction_type 포함)
 */
export function updateCategoryColorCache(
  categories: { name: string; transaction_type?: TransactionType; chart_color: string; badge_class: string }[]
): void {
  dynamicCategoryColors = new Map();
  dynamicBadgeColors = new Map();

  for (const cat of categories) {
    // transaction_type이 있으면 타입별 키로 저장
    if (cat.transaction_type) {
      const typedKey = colorCacheKey(cat.name, cat.transaction_type);
      dynamicCategoryColors.set(typedKey, cat.chart_color);
      dynamicBadgeColors.set(typedKey, cat.badge_class);
    }
    // 이름만으로도 저장 (폴백용)
    dynamicCategoryColors.set(cat.name, cat.chart_color);
    dynamicBadgeColors.set(cat.name, cat.badge_class);
  }
}

/**
 * 동적 카테고리 색상 캐시 초기화
 */
export function clearCategoryColorCache(): void {
  dynamicCategoryColors = new Map();
  dynamicBadgeColors = new Map();
}

// ============================================
// 헬퍼 함수
// ============================================

/**
 * 카테고리에 해당하는 차트 색상 반환
 * 동적 카테고리 캐시 우선, 없으면 하드코딩 색상
 * @param category - 카테고리 이름
 * @param transactionType - 거래 유형 (income/expense) - 같은 카테고리명이 양쪽에 있을 때 구분
 */
export function getCategoryColor(category: string, transactionType?: TransactionType): string {
  // transaction_type이 있으면 타입별 키로 먼저 조회
  if (transactionType) {
    const typedKey = colorCacheKey(category, transactionType);
    const dynamic = dynamicCategoryColors.get(typedKey);
    if (dynamic) return dynamic;
  }

  // 이름만으로 동적 캐시 조회
  const dynamic = dynamicCategoryColors.get(category);
  if (dynamic) return dynamic;

  // 하드코딩 색상
  return chartColors[category] || chartColors['기타'];
}

/**
 * 카테고리에 해당하는 배지 클래스 반환
 * 동적 카테고리 캐시 우선, 없으면 하드코딩 색상
 * @param category - 카테고리 이름
 * @param transactionType - 거래 유형 (income/expense) - 같은 카테고리명이 양쪽에 있을 때 구분
 */
export function getBadgeColorClass(category: string, transactionType?: TransactionType): string {
  // transaction_type이 있으면 타입별 키로 먼저 조회
  if (transactionType) {
    const typedKey = colorCacheKey(category, transactionType);
    const dynamic = dynamicBadgeColors.get(typedKey);
    if (dynamic) return dynamic;
  }

  // 이름만으로 동적 캐시 조회
  const dynamic = dynamicBadgeColors.get(category);
  if (dynamic) return dynamic;

  // 하드코딩 색상
  return badgeColors[category] || badgeColors['기타'];
}

/**
 * 거래 유형에 맞는 색상 프리셋 목록 반환
 */
export function getColorPresets(transactionType: 'expense' | 'income'): readonly (ExpenseColorPreset | IncomeColorPreset)[] {
  return transactionType === 'income' ? INCOME_COLOR_PRESETS : EXPENSE_COLOR_PRESETS;
}

/**
 * 거래 유형에 따른 색상 반환
 */
export function getTransactionTypeColor(type: 'expense' | 'income'): string {
  return type === 'income' ? transaction.income : transaction.expense;
}

/**
 * 소유자에 따른 색상 반환
 */
export function getOwnerColor(ownerType: 'husband' | 'wife' | 'solo' | string): string {
  if (ownerType === 'husband') return owner.husband;
  if (ownerType === 'wife') return owner.wife;
  if (ownerType === 'solo') return owner.solo;
  return neutral.textSecondary;
}

// ============================================
// 소스 타입 컬러 (회색 계열로 통일)
// 데이터 소스(카드사, 은행 등)는 뉴트럴하게 표시
// ============================================
export const sourceColors: Record<string, string> = {
  // 카드사 (슬레이트 계열)
  현대카드: 'bg-slate-100 text-slate-600',
  롯데카드: 'bg-slate-100 text-slate-600',
  삼성카드: 'bg-slate-100 text-slate-600',
  KB카드: 'bg-slate-100 text-slate-600',

  // 은행 (그레이 계열)
  토스뱅크: 'bg-gray-100 text-gray-600',
  우리은행: 'bg-gray-100 text-gray-600',

  // 상품권 (진한 슬레이트)
  온누리: 'bg-slate-200 text-slate-700',
  성남: 'bg-slate-200 text-slate-700',
  온누리상품권: 'bg-slate-200 text-slate-700',
  성남상품권: 'bg-slate-200 text-slate-700',

  // 투자/기타 (연한 슬레이트)
  한국투자증권: 'bg-slate-50 text-slate-500',
  직접입력: 'bg-zinc-100 text-zinc-500',
  기타: 'bg-slate-50 text-slate-400',
} as const;

/** 소스 타입에 해당하는 배지 클래스 반환
 * @param sourceType 소스 타입 (현대카드, 토스뱅크 등)
 * @param owner 소유자 (husband, wife, solo) - 전체 보기에서 구분용
 */
export function getSourceColorClass(sourceType: string, owner?: string): string {
  // owner가 지정된 경우 (전체 보기에서 남편/아내 구분)
  if (owner === 'husband') {
    return 'bg-blue-100 text-blue-700';  // 파란색 계열
  }
  if (owner === 'wife') {
    return 'bg-pink-100 text-pink-700';  // 분홍색 계열
  }
  // solo이거나 owner 없으면 기본 색상
  return sourceColors[sourceType] || sourceColors['기타'];
}

// ============================================
// UI 시맨틱 색상 (Tailwind 클래스)
// 하드코딩된 색상을 중앙 관리
// ============================================
export const ui = {
  income: {
    text: 'text-emerald-600',
    textLight: 'text-emerald-500',
    bg: 'bg-emerald-50',
    bgActive: 'bg-emerald-100',
    border: 'border-emerald-200',
  },
  expense: {
    text: 'text-blue-600',
    textLight: 'text-blue-500',
    bg: 'bg-blue-50',
    bgActive: 'bg-blue-100',
    border: 'border-blue-200',
  },
  action: {
    create: { bg: 'bg-emerald-100', icon: 'text-emerald-600' },
    update: { bg: 'bg-blue-100', icon: 'text-blue-600' },
    delete: { bg: 'bg-red-100', icon: 'text-red-600' },
    upload: { bg: 'bg-indigo-100', icon: 'text-indigo-600' },
  },
} as const;

/**
 * 거래 유형에 따른 UI 스타일 클래스 반환
 */
export function getTransactionTypeUI(type: 'expense' | 'income') {
  return type === 'income' ? ui.income : ui.expense;
}

// ============================================
// 전체 색상 객체 (하위 호환성)
// ============================================
export const colors = {
  brand,
  semantic,
  transaction,
  owner,
  neutral,
  chart: chartColors,
  badge: badgeColors,
  source: sourceColors,
  ui,
} as const;

export default colors;
