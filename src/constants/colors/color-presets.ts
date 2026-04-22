/**
 * 색상 프리셋 (새 카테고리 생성용)
 */

export interface ColorPreset {
  color: string;
  badge: string;
  name: string;
}

export interface ColorFamily {
  id: string;
  name: string;
  representative: string; // 1단계 버튼에 표시할 대표색
  tones: ColorPreset[];   // 2단계 톤 변형 (연→진 순)
}

/** 15개 색상 계열 × 5톤 */
export const COLOR_FAMILIES: ColorFamily[] = [
  {
    id: 'red',
    name: '레드',
    representative: '#EF4444',
    tones: [
      { color: '#FECACA', badge: 'bg-red-100 text-red-500', name: '레드 연' },
      { color: '#F87171', badge: 'bg-red-50 text-red-500', name: '레드 라이트' },
      { color: '#EF4444', badge: 'bg-red-50 text-red-600', name: '레드' },
      { color: '#DC2626', badge: 'bg-red-100 text-red-700', name: '레드 진' },
      { color: '#991B1B', badge: 'bg-red-200 text-red-800', name: '레드 딥' },
    ],
  },
  {
    id: 'orange',
    name: '오렌지',
    representative: '#F97316',
    tones: [
      { color: '#FED7AA', badge: 'bg-orange-100 text-orange-500', name: '오렌지 연' },
      { color: '#FB923C', badge: 'bg-orange-50 text-orange-500', name: '오렌지 라이트' },
      { color: '#F97316', badge: 'bg-orange-50 text-orange-600', name: '오렌지' },
      { color: '#EA580C', badge: 'bg-orange-100 text-orange-700', name: '오렌지 진' },
      { color: '#9A3412', badge: 'bg-orange-200 text-orange-800', name: '오렌지 딥' },
    ],
  },
  {
    id: 'amber',
    name: '앰버',
    representative: '#F59E0B',
    tones: [
      { color: '#FDE68A', badge: 'bg-amber-100 text-amber-500', name: '앰버 연' },
      { color: '#FBBF24', badge: 'bg-amber-50 text-amber-500', name: '앰버 라이트' },
      { color: '#F59E0B', badge: 'bg-amber-50 text-amber-600', name: '앰버' },
      { color: '#D97706', badge: 'bg-amber-100 text-amber-700', name: '앰버 진' },
      { color: '#92400E', badge: 'bg-amber-200 text-amber-800', name: '앰버 딥' },
    ],
  },
  {
    id: 'lime',
    name: '라임',
    representative: '#84CC16',
    tones: [
      { color: '#D9F99D', badge: 'bg-lime-100 text-lime-600', name: '라임 연' },
      { color: '#A3E635', badge: 'bg-lime-50 text-lime-600', name: '라임 라이트' },
      { color: '#84CC16', badge: 'bg-lime-50 text-lime-700', name: '라임' },
      { color: '#65A30D', badge: 'bg-lime-100 text-lime-700', name: '라임 진' },
      { color: '#3F6212', badge: 'bg-lime-200 text-lime-800', name: '라임 딥' },
    ],
  },
  {
    id: 'green',
    name: '그린',
    representative: '#22C55E',
    tones: [
      { color: '#BBF7D0', badge: 'bg-green-100 text-green-600', name: '그린 연' },
      { color: '#4ADE80', badge: 'bg-green-50 text-green-600', name: '그린 라이트' },
      { color: '#22C55E', badge: 'bg-green-50 text-green-600', name: '그린' },
      { color: '#16A34A', badge: 'bg-green-100 text-green-700', name: '그린 진' },
      { color: '#14532D', badge: 'bg-green-200 text-green-800', name: '그린 딥' },
    ],
  },
  {
    id: 'emerald',
    name: '에메랄드',
    representative: '#10B981',
    tones: [
      { color: '#A7F3D0', badge: 'bg-emerald-100 text-emerald-600', name: '에메랄드 연' },
      { color: '#34D399', badge: 'bg-emerald-50 text-emerald-500', name: '에메랄드 라이트' },
      { color: '#10B981', badge: 'bg-emerald-50 text-emerald-600', name: '에메랄드' },
      { color: '#059669', badge: 'bg-emerald-100 text-emerald-700', name: '에메랄드 진' },
      { color: '#064E3B', badge: 'bg-emerald-200 text-emerald-800', name: '에메랄드 딥' },
    ],
  },
  {
    id: 'teal',
    name: '틸',
    representative: '#14B8A6',
    tones: [
      { color: '#99F6E4', badge: 'bg-teal-100 text-teal-600', name: '틸 연' },
      { color: '#2DD4BF', badge: 'bg-teal-50 text-teal-500', name: '틸 라이트' },
      { color: '#14B8A6', badge: 'bg-teal-50 text-teal-600', name: '틸' },
      { color: '#0F766E', badge: 'bg-teal-100 text-teal-700', name: '틸 진' },
      { color: '#134E4A', badge: 'bg-teal-200 text-teal-800', name: '틸 딥' },
    ],
  },
  {
    id: 'cyan',
    name: '시안',
    representative: '#06B6D4',
    tones: [
      { color: '#A5F3FC', badge: 'bg-cyan-100 text-cyan-600', name: '시안 연' },
      { color: '#22D3EE', badge: 'bg-cyan-50 text-cyan-600', name: '시안 라이트' },
      { color: '#06B6D4', badge: 'bg-cyan-50 text-cyan-600', name: '시안' },
      { color: '#0891B2', badge: 'bg-cyan-100 text-cyan-700', name: '시안 진' },
      { color: '#164E63', badge: 'bg-cyan-200 text-cyan-800', name: '시안 딥' },
    ],
  },
  {
    id: 'sky',
    name: '스카이',
    representative: '#0EA5E9',
    tones: [
      { color: '#BAE6FD', badge: 'bg-sky-100 text-sky-600', name: '스카이 연' },
      { color: '#38BDF8', badge: 'bg-sky-50 text-sky-600', name: '스카이 라이트' },
      { color: '#0EA5E9', badge: 'bg-sky-50 text-sky-600', name: '스카이' },
      { color: '#0284C7', badge: 'bg-sky-100 text-sky-700', name: '스카이 진' },
      { color: '#0C4A6E', badge: 'bg-sky-200 text-sky-800', name: '스카이 딥' },
    ],
  },
  {
    id: 'blue',
    name: '블루',
    representative: '#3B82F6',
    tones: [
      { color: '#BFDBFE', badge: 'bg-blue-100 text-blue-600', name: '블루 연' },
      { color: '#60A5FA', badge: 'bg-blue-50 text-blue-600', name: '블루 라이트' },
      { color: '#3B82F6', badge: 'bg-blue-50 text-blue-600', name: '블루' },
      { color: '#2563EB', badge: 'bg-blue-100 text-blue-700', name: '블루 진' },
      { color: '#1E3A8A', badge: 'bg-blue-200 text-blue-800', name: '블루 딥' },
    ],
  },
  {
    id: 'indigo',
    name: '인디고',
    representative: '#6366F1',
    tones: [
      { color: '#C7D2FE', badge: 'bg-indigo-100 text-indigo-600', name: '인디고 연' },
      { color: '#818CF8', badge: 'bg-indigo-50 text-indigo-500', name: '인디고 라이트' },
      { color: '#6366F1', badge: 'bg-indigo-50 text-indigo-600', name: '인디고' },
      { color: '#4F46E5', badge: 'bg-indigo-100 text-indigo-700', name: '인디고 진' },
      { color: '#312E81', badge: 'bg-indigo-200 text-indigo-800', name: '인디고 딥' },
    ],
  },
  {
    id: 'violet',
    name: '바이올렛',
    representative: '#8B5CF6',
    tones: [
      { color: '#DDD6FE', badge: 'bg-violet-100 text-violet-600', name: '바이올렛 연' },
      { color: '#A78BFA', badge: 'bg-violet-50 text-violet-500', name: '바이올렛 라이트' },
      { color: '#8B5CF6', badge: 'bg-violet-50 text-violet-600', name: '바이올렛' },
      { color: '#7C3AED', badge: 'bg-violet-100 text-violet-700', name: '바이올렛 진' },
      { color: '#4C1D95', badge: 'bg-violet-200 text-violet-800', name: '바이올렛 딥' },
    ],
  },
  {
    id: 'pink',
    name: '핑크',
    representative: '#EC4899',
    tones: [
      { color: '#FBCFE8', badge: 'bg-pink-100 text-pink-600', name: '핑크 연' },
      { color: '#F472B6', badge: 'bg-pink-50 text-pink-500', name: '핑크 라이트' },
      { color: '#EC4899', badge: 'bg-pink-50 text-pink-600', name: '핑크' },
      { color: '#DB2777', badge: 'bg-pink-100 text-pink-700', name: '핑크 진' },
      { color: '#831843', badge: 'bg-pink-200 text-pink-800', name: '핑크 딥' },
    ],
  },
  {
    id: 'rose',
    name: '로즈',
    representative: '#F43F5E',
    tones: [
      { color: '#FECDD3', badge: 'bg-rose-100 text-rose-500', name: '로즈 연' },
      { color: '#FB7185', badge: 'bg-rose-50 text-rose-500', name: '로즈 라이트' },
      { color: '#F43F5E', badge: 'bg-rose-50 text-rose-600', name: '로즈' },
      { color: '#E11D48', badge: 'bg-rose-100 text-rose-700', name: '로즈 진' },
      { color: '#881337', badge: 'bg-rose-200 text-rose-800', name: '로즈 딥' },
    ],
  },
  {
    id: 'slate',
    name: '슬레이트',
    representative: '#64748B',
    tones: [
      { color: '#CBD5E1', badge: 'bg-slate-100 text-slate-500', name: '슬레이트 연' },
      { color: '#94A3B8', badge: 'bg-slate-100 text-slate-500', name: '슬레이트 라이트' },
      { color: '#64748B', badge: 'bg-slate-100 text-slate-600', name: '슬레이트' },
      { color: '#475569', badge: 'bg-slate-200 text-slate-700', name: '슬레이트 진' },
      { color: '#1E293B', badge: 'bg-slate-200 text-slate-800', name: '슬레이트 딥' },
    ],
  },
];

/** 하위 호환: 기존 단일 프리셋 배열 (지출용 — 에메랄드/그린/틸 계열) */
export const EXPENSE_COLOR_PRESETS = COLOR_FAMILIES.flatMap(f => f.tones).filter(
  (_, i) => i % 5 === 2
) as ColorPreset[];

/** 하위 호환: 기존 단일 프리셋 배열 (소득용 — 블루/인디고/스카이 계열) */
export const INCOME_COLOR_PRESETS = EXPENSE_COLOR_PRESETS;

/** 전체 색상 프리셋 */
export const ALL_COLOR_PRESETS = COLOR_FAMILIES.flatMap(f => f.tones);

export type ExpenseColorPreset = ColorPreset;
export type IncomeColorPreset = ColorPreset;
