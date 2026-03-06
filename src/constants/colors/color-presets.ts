/**
 * 색상 프리셋 (새 카테고리 생성용)
 * SaaS 표준 색상 팔레트 기반
 */

/** 지출 카테고리 색상 프리셋 (16개) - 에메랄드~그린~틸 계열 */
export const EXPENSE_COLOR_PRESETS = [
  { color: '#064E3B', badge: 'bg-emerald-100 text-emerald-800', name: '딥 에메랄드' },
  { color: '#065F46', badge: 'bg-emerald-100 text-emerald-800', name: '에메랄드 800' },
  { color: '#047857', badge: 'bg-emerald-100 text-emerald-700', name: '에메랄드 700' },
  { color: '#059669', badge: 'bg-emerald-50 text-emerald-700', name: '에메랄드' },
  { color: '#10B981', badge: 'bg-emerald-50 text-emerald-600', name: '브라이트 에메랄드' },
  { color: '#15803D', badge: 'bg-green-100 text-green-700', name: '딥 그린' },
  { color: '#16A34A', badge: 'bg-green-50 text-green-700', name: '그린' },
  { color: '#22C55E', badge: 'bg-green-50 text-green-600', name: '라이트 그린' },
  { color: '#0F766E', badge: 'bg-teal-100 text-teal-700', name: '딥 틸' },
  { color: '#0D9488', badge: 'bg-teal-50 text-teal-700', name: '틸' },
  { color: '#14B8A6', badge: 'bg-teal-50 text-teal-600', name: '라이트 틸' },
  { color: '#34D399', badge: 'bg-emerald-50 text-emerald-500', name: '페일 에메랄드' },
  { color: '#6EE7B7', badge: 'bg-emerald-50 text-emerald-400', name: '에메랄드 300' },
  { color: '#5EEAD4', badge: 'bg-teal-50 text-teal-500', name: '라이트 시안틸' },
  { color: '#115E59', badge: 'bg-teal-100 text-teal-800', name: '딥 시안틸' },
  { color: '#4ADE80', badge: 'bg-green-50 text-green-500', name: '페일 그린' },
] as const;

/** 소득 카테고리 색상 프리셋 (14개) - 블루~스카이~인디고 계열 */
export const INCOME_COLOR_PRESETS = [
  { color: '#1E40AF', badge: 'bg-blue-100 text-blue-800', name: '딥 블루' },
  { color: '#1D4ED8', badge: 'bg-blue-100 text-blue-800', name: '블루 700' },
  { color: '#2563EB', badge: 'bg-blue-100 text-blue-700', name: '블루' },
  { color: '#3B82F6', badge: 'bg-blue-50 text-blue-700', name: '브라이트 블루' },
  { color: '#60A5FA', badge: 'bg-blue-50 text-blue-600', name: '라이트 블루' },
  { color: '#93C5FD', badge: 'bg-blue-50 text-blue-500', name: '페일 블루' },
  { color: '#0284C7', badge: 'bg-sky-100 text-sky-700', name: '딥 스카이' },
  { color: '#0EA5E9', badge: 'bg-sky-50 text-sky-700', name: '스카이' },
  { color: '#38BDF8', badge: 'bg-sky-50 text-sky-600', name: '라이트 스카이' },
  { color: '#4338CA', badge: 'bg-indigo-100 text-indigo-700', name: '인디고' },
  { color: '#6366F1', badge: 'bg-indigo-50 text-indigo-600', name: '라이트 인디고' },
  { color: '#818CF8', badge: 'bg-indigo-50 text-indigo-500', name: '페일 인디고' },
  { color: '#BFDBFE', badge: 'bg-blue-50 text-blue-400', name: '페일리스트 블루' },
  { color: '#DBEAFE', badge: 'bg-blue-50 text-blue-300', name: '블루 100' },
] as const;

/** 전체 색상 프리셋 */
export const ALL_COLOR_PRESETS = [...EXPENSE_COLOR_PRESETS, ...INCOME_COLOR_PRESETS];

export type ExpenseColorPreset = typeof EXPENSE_COLOR_PRESETS[number];
export type IncomeColorPreset = typeof INCOME_COLOR_PRESETS[number];
export type ColorPreset = ExpenseColorPreset | IncomeColorPreset;
