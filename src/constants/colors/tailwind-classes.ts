/**
 * Tailwind CSS 클래스 기반 스타일 정의
 * ownerTw, sourceColors, ui 등
 */

/** 소유자별 Tailwind 클래스 그룹 (하드코딩 방지) */
export const ownerTw = {
  husband: {
    bg: 'bg-blue-500',
    bgHover: 'hover:bg-blue-600',
    bgLight: 'bg-blue-50',
    bgLightHover: 'hover:bg-blue-100',
    badge: 'bg-blue-100 text-blue-700',
    text: 'text-blue-600',
    icon: 'text-blue-600',
  },
  wife: {
    bg: 'bg-emerald-600',
    bgHover: 'hover:bg-emerald-700',
    bgLight: 'bg-emerald-50',
    bgLightHover: 'hover:bg-emerald-100',
    badge: 'bg-emerald-100 text-emerald-700',
    text: 'text-emerald-600',
    icon: 'text-emerald-600',
  },
  solo: {
    bg: 'bg-indigo-500',
    bgHover: 'hover:bg-indigo-600',
    bgLight: 'bg-indigo-50',
    bgLightHover: 'hover:bg-indigo-100',
    badge: 'bg-indigo-100 text-indigo-700',
    text: 'text-indigo-600',
    icon: 'text-indigo-600',
  },
} as const;

// ============================================
// 소스 타입 컬러 (회색 계열로 통일)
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

/** 소스 타입에 해당하는 배지 클래스 반환 */
export function getSourceColorClass(sourceType: string, owner?: string): string {
  if (owner === 'husband') return ownerTw.husband.badge;
  if (owner === 'wife') return ownerTw.wife.badge;
  return sourceColors[sourceType] || sourceColors['기타'];
}

// ============================================
// UI 시맨틱 색상 (Tailwind 클래스)
// ============================================
export const ui = {
  income: {
    text: 'text-blue-600',
    textLight: 'text-blue-500',
    textActive: 'text-blue-700',
    bg: 'bg-blue-50',
    bgActive: 'bg-blue-100',
    bgStrong: 'bg-blue-600',
    bgStrongHover: 'hover:bg-blue-700',
    border: 'border-blue-200',
  },
  expense: {
    text: 'text-emerald-600',
    textLight: 'text-emerald-500',
    textActive: 'text-emerald-700',
    bg: 'bg-emerald-50',
    bgActive: 'bg-emerald-100',
    bgStrong: 'bg-emerald-600',
    bgStrongHover: 'hover:bg-emerald-700',
    border: 'border-emerald-200',
  },
  action: {
    create: { bg: 'bg-emerald-100', icon: 'text-emerald-600' },
    update: { bg: 'bg-blue-100', icon: 'text-blue-600' },
    delete: { bg: 'bg-red-100', icon: 'text-red-600' },
    upload: { bg: 'bg-indigo-100', icon: 'text-indigo-600' },
  },
} as const;

/** 거래 유형에 따른 UI 스타일 클래스 반환 */
export function getTransactionTypeUI(type: 'expense' | 'income') {
  return type === 'income' ? ui.income : ui.expense;
}
