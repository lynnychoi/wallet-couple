/**
 * 카테고리별 차트/배지 색상
 * 지출(로즈/핑크/레드) + 소득(블루) + owner 조합
 */

import { OWNER_NAMES } from '@/lib/ingestion/constants';

// ============================================
// 차트 컬러 - 지출 카테고리 (17개)
// 로즈/핑크/레드 계열 (Lynn 색상 계열)
// ============================================
export const expenseChartColors = {
  // 고정비용 (딥 로즈/핑크 계열)
  관리비: '#E11D48',        // rose-600
  대출이자: '#BE123C',      // rose-700
  기존할부: '#9F1239',      // rose-800
  '세금/기부': '#BE185D',   // pink-700
  양육비: '#DB2777',        // pink-600

  // 생활필수 (로즈/핑크 계열)
  식료품: '#F43F5E',        // rose-500
  '외식/커피': '#FB7185',   // rose-400
  '통신/교통': '#9D174D',   // pink-800

  // 개인/생활 (라이트 핑크 계열)
  쇼핑: '#EC4899',          // pink-500
  '병원/미용': '#F472B6',   // pink-400
  육아: '#F9A8D4',          // pink-300

  // 사교/특별 (레드/딥 핑크 계열)
  여행: '#DC2626',          // red-600
  부모님지출: '#B91C1C',    // red-700
  '친구/동료': '#FDA4AF',   // rose-300
  '경조사/선물': '#881337', // rose-900
  '가전/가구': '#831843',   // pink-900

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
// husband: 블루 계열, wife: 로즈 계열
// ============================================

/** owner별 소득 카테고리 색상 (카테고리 키 -> 색상) */
const ownerIncomeCategoryColors = {
  husband: { '급여': '#3B82F6', '강연': '#60A5FA', '기타': '#93C5FD' },
  wife: { '급여': '#F43F5E', '기타': '#FDA4AF' },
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
  // 지출 카테고리 - 로즈/핑크/레드 계열 (Lynn 색상)
  관리비: 'bg-rose-50 text-rose-600',
  대출이자: 'bg-rose-100 text-rose-700',
  기존할부: 'bg-rose-100 text-rose-800',
  '세금/기부': 'bg-pink-50 text-pink-700',
  양육비: 'bg-pink-50 text-pink-600',
  식료품: 'bg-rose-50 text-rose-500',
  '외식/커피': 'bg-rose-50 text-rose-400',
  '통신/교통': 'bg-pink-100 text-pink-700',
  쇼핑: 'bg-pink-50 text-pink-600',
  '병원/미용': 'bg-pink-50 text-pink-500',
  육아: 'bg-pink-50 text-pink-400',
  여행: 'bg-red-100 text-red-700',
  부모님지출: 'bg-red-50 text-red-700',
  '친구/동료': 'bg-rose-50 text-rose-400',
  '경조사/선물': 'bg-rose-100 text-rose-800',
  '가전/가구': 'bg-pink-100 text-pink-800',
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
