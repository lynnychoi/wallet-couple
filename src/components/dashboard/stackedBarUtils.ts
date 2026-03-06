/**
 * StackedBarCard 관련 유틸리티 함수
 */

import { getCategoryColor } from '@/constants/colors';
import type { StackedBarMonthData } from '@/hooks/useCategoryCalculation';
import type { TransactionType } from '@/types';

// 현재 날짜 기준으로 기본 기간 계산 (3개월 전 ~ 현재)
export function getDefaultDateRange() {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  let startYear = currentYear;
  let startMonth = currentMonth - 2;
  if (startMonth <= 0) {
    startMonth += 12;
    startYear -= 1;
  }

  return { startYear, startMonth, endYear: currentYear, endMonth: currentMonth };
}

// 표시할 카테고리 계산 (하이라이트 필터링 + 스택 순서 지정)
export function getDisplayCategories(
  topCategories: string[],
  highlightedCategory: string | null
): string[] {
  // 하이라이트된 카테고리가 있으면 그것만 표시
  if (highlightedCategory) {
    if (!topCategories.includes(highlightedCategory)) return topCategories;
    return [highlightedCategory];
  }

  // 전체 표시 시 스택 순서 지정 (배열 순서 = 아래에서 위로)
  // 맨 아래: 양육비 → 대출이자 → 관리비 → 기존할부 → 나머지 → etc.
  const fixedOrder = ['양육비', '대출이자', '관리비', '기존할부'];
  const orderedCategories: string[] = [];

  // 1. 고정 순서 카테고리 먼저 추가 (있는 것만)
  for (const cat of fixedOrder) {
    if (topCategories.includes(cat)) {
      orderedCategories.push(cat);
    }
  }

  // 2. 나머지 카테고리 추가 (etc. 제외)
  for (const cat of topCategories) {
    if (!fixedOrder.includes(cat) && cat !== 'etc.') {
      orderedCategories.push(cat);
    }
  }

  // 3. etc.는 맨 마지막 (스택 맨 위)
  if (topCategories.includes('etc.')) {
    orderedCategories.push('etc.');
  }

  return orderedCategories;
}

// 선택된 월 데이터 생성
export function buildSelectedMonthData(
  selectedMonth: string | null,
  chartData: Array<Record<string, unknown>>,
  topCategories: string[],
  transactionType: TransactionType = 'expense'
) {
  if (!selectedMonth || chartData.length === 0) return null;

  const monthData = chartData.find((d) => d.fullMonth === selectedMonth);
  if (!monthData) return null;

  const total = monthData.total as number;
  const totalCount = (monthData.totalCount as number) || 0;
  const monthLabel = monthData.month as string;

  const categories = topCategories
    .map((cat) => ({
      category: cat,
      amount: (monthData[cat] as number) || 0,
      count: (monthData[`${cat}_count`] as number) || 0,
      percentage: total > 0 ? (((monthData[cat] as number) || 0) / total) * 100 : 0,
      color: getCategoryColor(cat, transactionType),
    }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  return { month: monthLabel, fullMonth: selectedMonth, total, totalCount, categories };
}

// 팝업용 총액 계산
export function calculatePopupTotal(
  popupCategory: string | null,
  popupMonth: string | null,
  chartData: Array<Record<string, unknown>>
): number {
  if (!popupCategory || !popupMonth) return 0;
  const monthData = chartData.find((d) => d.fullMonth === popupMonth);
  if (!monthData) return 0;

  // '전체'인 경우 해당 월 총액
  if (popupCategory === '전체') {
    return (monthData.total as number) ?? 0;
  }
  return (monthData[popupCategory] as number) ?? 0;
}

// 사용 가능한 년도 범위 계산
export function calculateYearRange(data: StackedBarMonthData[]): number[] {
  if (!data || data.length === 0) {
    const currentYear = new Date().getFullYear();
    return [currentYear - 2, currentYear - 1, currentYear];
  }
  const years = new Set<number>();
  data.forEach((m) => years.add(parseInt(m.month.slice(0, 4))));
  return Array.from(years).sort((a, b) => a - b);
}
