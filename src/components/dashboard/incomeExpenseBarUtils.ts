/**
 * IncomeExpenseBarCard 관련 유틸리티 함수
 */

import type { CombinedMonthData } from '@/hooks/useDashboard';
import type { Category } from '@/types';

// 카테고리 선택 타입: 전체 또는 개별 카테고리
export type CategorySelection =
  | { type: 'total'; transactionType: 'expense' | 'income' }
  | { type: 'category'; category: Category; transactionType: 'expense' | 'income' };

// 메인 차트 데이터 타입
export interface MainChartData {
  month: string;
  fullMonth: string;
  income: number | null;
  negativeExpense: number | null;
  balance: number;
  isExtended?: boolean;
}

// 카테고리 차트 데이터 타입
export interface CategoryChartData {
  month: string;
  fullMonth: string;
  amount: number | null;
  isExtended?: boolean;
}

// 메인 차트 데이터 생성 (지출을 음수로 변환)
export function buildMainChartData(filteredData: CombinedMonthData[]): MainChartData[] {
  return filteredData.map((d) => ({
    ...d,
    income: d.isExtended ? null : d.income,
    negativeExpense: d.isExtended ? null : -d.expense,
    balance: d.balance,
  }));
}

// 카테고리 차트 데이터 생성
export function buildCategoryChartData(
  filteredData: CombinedMonthData[],
  categorySelection: CategorySelection
): CategoryChartData[] {
  return filteredData.map((d) => {
    let amount = 0;

    if (categorySelection.type === 'total') {
      // 전체 소득 또는 전체 지출
      amount = categorySelection.transactionType === 'income' ? d.income : d.expense;
    } else {
      // 개별 카테고리
      const categoryList = categorySelection.transactionType === 'income'
        ? d.incomeByCategory
        : d.expenseByCategory;
      const found = categoryList.find((c) => c.category === categorySelection.category);
      amount = found?.total_amount || 0;
    }

    return {
      month: d.month,
      fullMonth: d.fullMonth,
      amount: d.isExtended ? null : amount,
      isExtended: d.isExtended,
    };
  });
}

// 카테고리 합계 계산
export function calculateCategoryTotal(chartData: CategoryChartData[]): number {
  return chartData
    .filter((d) => !d.isExtended && d.amount !== null)
    .reduce((sum, d) => sum + (d.amount || 0), 0);
}

// 기간 손익 통산 계산 (isExtended 제외)
export function calculatePeriodBalance(filteredData: CombinedMonthData[]): {
  totalBalance: number;
  monthCount: number;
} {
  const validData = filteredData.filter((d) => !d.isExtended);
  const totalBalance = validData.reduce((sum, d) => sum + d.balance, 0);
  const monthCount = validData.length;
  return { totalBalance, monthCount };
}

// 기간에 따른 데이터 필터링 (headerMonth 기준 클라이언트 슬라이싱)
// - 26개월 전체 데이터에서 headerMonth 기준 period개월만 추출
// - 손익선 확장을 위해 전후 1개월씩 추가 (isExtended 표시)
export function filterDataByPeriod(
  displayData: CombinedMonthData[],
  period: string,
  headerMonth?: string
): CombinedMonthData[] {
  if (!displayData || displayData.length === 0) return [];

  const count = parseInt(period) || 6;

  // headerMonth의 인덱스 찾기 (없으면 마지막 데이터 사용)
  const selectedIndex = headerMonth
    ? displayData.findIndex((d) => d.fullMonth === headerMonth)
    : displayData.length - 1;

  // 유효한 인덱스가 아니면 마지막 데이터 기준
  const endIndex = selectedIndex >= 0 ? selectedIndex : displayData.length - 1;

  // 실제 표시할 데이터 범위 (count개월)
  const dataStartIndex = Math.max(0, endIndex - count + 1);
  const dataEndIndex = endIndex;

  // 확장 범위 (손익선을 위해 전후 1개월씩)
  const extendedStartIndex = Math.max(0, dataStartIndex - 1);
  const extendedEndIndex = Math.min(displayData.length - 1, dataEndIndex + 1);

  // 슬라이싱
  const sliced = displayData.slice(extendedStartIndex, extendedEndIndex + 1);

  // isExtended 표시 (실제로 확장된 항목만)
  const hasExtendedStart = extendedStartIndex < dataStartIndex;
  const hasExtendedEnd = extendedEndIndex > dataEndIndex;

  return sliced.map((d, i) => ({
    ...d,
    isExtended: (hasExtendedStart && i === 0) || (hasExtendedEnd && i === sliced.length - 1),
  }));
}
