/**
 * 카테고리별 차트/배지 색상
 * 지출(에메랄드/그린/틸) + 소득(블루) + owner 조합
 */

import { OWNER_NAMES } from '@/lib/ingestion/constants';

// ============================================
// 차트 컬러 - 지출 카테고리 (17개)
// 에메랄드/그린/틸 계열 (Lynn 색상 계열)
// ============================================
export const expenseChartColors = {
  // 고정비용 (딥 에메랄드/틸 계열)
  관리비: '#059669',        // emerald-600
  대출이자: '#047857',      // emerald-700
  기존할부: '#065F46',      // emerald-800
  '세금/기부': '#0D9488',   // teal-600
  양육비: '#14B8A6',        // teal-500

  // 생활필수 (그린 계열)
  식료품: '#16A34A',        // green-600
  '외식/커피': '#22C55E',   // green-500
  '통신/교통': '#15803D',   // green-700

  // 개인/생활 (라이트 에메랄드/틸 계열)
  쇼핑: '#10B981',          // emerald-500
  '병원/미용': '#34D399',   // emerald-400
  육아: '#6EE7B7',          // emerald-300

  // 사교/특별 (딥 틸/그린 계열)
  여행: '#0F766E',          // teal-700
  부모님지출: '#0D9488',    // teal-600
  '친구/동료': '#5EEAD4',   // teal-300
  '경조사/선물': '#064E3B', // emerald-900
  '가전/가구': '#115E59',   // teal-800

  // 기타
  기타: '#94A3B8',          // slate-400
} as const;

// ============================================
// 차트 컬러 - 소득 카테고리 (7개)
// 블루 계열 (Terry 색상 계열)
// ============================================
export const incomeChartColors = {
  급여: '#3B82F6',          // blue-500 (메인 수입)
  상여: '#60A5FA',          // blue-400
  '정부/환급': '#93C5FD',   // blue-300
  '강연/자문': '#BFDBFE',   // blue-200
  금융소득: '#DBEAFE',      // blue-100
  부모님지원: '#6366F1',    // indigo-500 (인디고 계열)
  기타소득: '#EFF6FF',      // blue-50
} as const;

// ============================================
// 차트 컬러 - 전체 필터용 소득 (owner+category 조합)
// husband: 블루 계열, wife: 에메랄드 계열
// ============================================

/** owner별 소득 카테고리 색상 (카테고리 키 -> 색상) */
const ownerIncomeCategoryColors = {
  husband: { '급여': '#3B82F6', '강연': '#60A5FA', '기타': '#93C5FD' },
  wife: { '급여': '#059669', '기타': '#6EE7B7' },
} as const;

/** OWNER_NAMES로 키를 동적 생성하는 owner+category 차트 색상 */
export const ownerIncomeChartColors: Record<string, string> = Object.entries(ownerIncomeCategoryColors)
  .flatMap(([ownerKey, cats]) =>
    Object.entries(cats).map(([cat, color]) => [`${OWNER_NAMES[ownerKey as keyof typeof OWNER_NAMES]} ${cat}`, color])
  )
  .reduce<Record<string, string>>((acc, [key, color]) => { acc[key] = color; return acc; }, {});

// ============================================
// 통합 차트 컬러 (24개 + etc. + owner 조합)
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
  // 지출 카테고리 - 에메랄드/그린/틸 계열 (Lynn 색상)
  관리비: 'bg-emerald-50 text-emerald-700',
  대출이자: 'bg-emerald-100 text-emerald-700',
  기존할부: 'bg-emerald-100 text-emerald-800',
  '세금/기부': 'bg-teal-50 text-teal-700',
  양육비: 'bg-teal-50 text-teal-600',
  식료품: 'bg-green-50 text-green-700',
  '외식/커피': 'bg-green-50 text-green-600',
  '통신/교통': 'bg-green-100 text-green-700',
  쇼핑: 'bg-emerald-50 text-emerald-600',
  '병원/미용': 'bg-emerald-50 text-emerald-500',
  육아: 'bg-emerald-50 text-emerald-500',
  여행: 'bg-teal-100 text-teal-700',
  부모님지출: 'bg-teal-50 text-teal-600',
  '친구/동료': 'bg-teal-50 text-teal-500',
  '경조사/선물': 'bg-emerald-100 text-emerald-800',
  '가전/가구': 'bg-teal-100 text-teal-800',
  기타: 'bg-slate-50 text-slate-500',

  // 소득 카테고리 (블루 계열 - Terry 색상)
  급여: 'bg-blue-100 text-blue-700',
  상여: 'bg-blue-50 text-blue-600',
  '정부/환급': 'bg-blue-50 text-blue-500',
  '강연/자문': 'bg-blue-50 text-blue-500',
  금융소득: 'bg-blue-50 text-blue-500',
  부모님지원: 'bg-indigo-50 text-indigo-600',
  기타소득: 'bg-blue-50 text-blue-400',
} as const;
