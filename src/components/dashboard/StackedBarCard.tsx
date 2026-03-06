/**
 * 월별 지출 변화 스택 바 차트
 */

'use client';

import { useMemo, useState, useCallback, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CategoryPopup } from './CategoryPopup';
import { getCategoryColor } from '@/constants/colors';
import {
  calculateCategoriesForPeriod,
  buildStackedBarChartData,
  type StackedBarMonthData,
} from '@/hooks/useCategoryCalculation';
import type { TransactionType } from '@/types';
import { PeriodSelector, type PeriodType } from './PeriodSelector';
import { MonthDetailPanel } from './MonthDetailPanel';
import { StackedBarChart } from './StackedBarChart';
import {
  getDisplayCategories,
  buildSelectedMonthData,
  calculatePopupTotal,
  calculateYearRange,
} from './stackedBarUtils';

interface StackedBarCardProps {
  data: StackedBarMonthData[];
  isLoading?: boolean;
  headerMonth?: string;
  // 하이라이트 동기화용
  highlightedCategory?: string | null;
  onHighlightChange?: (category: string | null) => void;
  /** 거래 유형: 'expense' | 'income' (기본값: 'expense') */
  transactionType?: TransactionType;
}

export function StackedBarCard({
  data,
  isLoading,
  headerMonth,
  highlightedCategory,
  onHighlightChange,
  transactionType = 'expense',
}: StackedBarCardProps) {
  const isIncome = transactionType === 'income';
  const typeLabel = isIncome ? '소득' : '지출';
  const [period, setPeriod] = useState<PeriodType>(6);
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  // 팝업 상태
  const [popupCategory, setPopupCategory] = useState<string | null>(null);
  const [popupMonth, setPopupMonth] = useState<string | null>(null);
  const [popupEtcCategories, setPopupEtcCategories] = useState<string[]>([]);

  // 헤더 월이 변경되면 해당 월로 선택 동기화
  useEffect(() => {
    if (headerMonth) {
      setSelectedMonth(headerMonth);
    }
  }, [headerMonth]);

  // 기간에 맞게 필터링된 데이터
  const filteredData = useMemo(() => {
    if (!data || data.length === 0) return [];

    if (period === 'custom' && customStart && customEnd) {
      return data.filter((d) => d.month >= customStart && d.month <= customEnd);
    } else if (period !== 'custom') {
      return data.slice(-period);
    }
    return data.slice(-6);
  }, [data, period, customStart, customEnd]);

  // 카테고리 계산 (공유 함수 사용)
  const { topCategories, etcCategories } = useMemo(() => {
    return calculateCategoriesForPeriod(filteredData);
  }, [filteredData]);

  // 차트 데이터 생성
  const chartData = useMemo(() => {
    return buildStackedBarChartData(filteredData, topCategories);
  }, [filteredData, topCategories]);

  // 선택된 월 데이터
  const selectedMonthData = useMemo(() => {
    return buildSelectedMonthData(selectedMonth, chartData, topCategories, transactionType);
  }, [selectedMonth, chartData, topCategories, transactionType]);

  // 기간/필터 변경 시 selectedMonth가 새 데이터에 없으면 초기화
  useEffect(() => {
    if (selectedMonth && chartData.length > 0) {
      const exists = chartData.some((d) => d.fullMonth === selectedMonth);
      if (!exists) {
        setSelectedMonth(null);
      }
    }
  }, [chartData, selectedMonth]);

  // 바 클릭 핸들러 - 해당 월의 상세내역 팝업 표시
  const handleBarClick = useCallback((fullMonth: string) => {
    // 하이라이트된 카테고리가 있으면 해당 카테고리 팝업, 없으면 전체 팝업
    if (highlightedCategory) {
      if (highlightedCategory === 'etc.') {
        setPopupCategory('etc.');
        setPopupEtcCategories(etcCategories);
      } else {
        setPopupCategory(highlightedCategory);
        setPopupEtcCategories([]);
      }
    } else {
      // 전체 선택 상태 - 해당 월의 모든 거래 표시
      setPopupCategory('전체');
      setPopupEtcCategories([]);
    }
    setPopupMonth(fullMonth);

    // selectedMonth도 업데이트
    setSelectedMonth(fullMonth);
  }, [highlightedCategory, etcCategories]);

  // 카테고리 클릭 핸들러 (상세 팝업)
  const handleCategoryClick = useCallback((category: string, fullMonth: string) => {
    if (category === 'etc.') {
      setPopupCategory('etc.');
      setPopupEtcCategories(etcCategories);
    } else {
      setPopupCategory(category);
      setPopupEtcCategories([]);
    }
    setPopupMonth(fullMonth);
  }, [etcCategories]);

  // 레전드 하이라이트 핸들러
  const handleLegendClick = useCallback((category: string) => {
    onHighlightChange?.(category);
  }, [onHighlightChange]);

  // 전체로 리셋 (빈 여백 클릭 시)
  const handleResetHighlight = useCallback(() => {
    onHighlightChange?.('');
  }, [onHighlightChange]);

  // 팝업 닫기
  const handleClosePopup = useCallback(() => {
    setPopupCategory(null);
    setPopupMonth(null);
    setPopupEtcCategories([]);
  }, []);

  // 팝업용 총액
  const popupTotal = useMemo(() => {
    return calculatePopupTotal(popupCategory, popupMonth, chartData);
  }, [popupCategory, popupMonth, chartData]);

  // 사용 가능한 년도 범위
  const yearRange = useMemo(() => {
    return calculateYearRange(data);
  }, [data]);

  // 커스텀 기간 변경 핸들러
  const handleCustomRangeChange = useCallback((start: string, end: string) => {
    setCustomStart(start);
    setCustomEnd(end);
  }, []);

  // 표시할 카테고리 (하이라이트 필터링 + 스택 순서 지정)
  const displayCategories = useMemo(() => {
    return getDisplayCategories(topCategories, highlightedCategory || null);
  }, [topCategories, highlightedCategory]);

  if (isLoading) {
    return (
      <Card className="rounded-2xl">
        <CardHeader className="pb-2">
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <div className="flex justify-center gap-2 mb-4">
            <Skeleton className="h-8 w-16 rounded-xl" />
            <Skeleton className="h-8 w-16 rounded-xl" />
            <Skeleton className="h-8 w-16 rounded-xl" />
          </div>
          <Skeleton className="w-full h-48" />
        </CardContent>
      </Card>
    );
  }

  if (chartData.length === 0) {
    return (
      <Card className="rounded-2xl">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">월별 {typeLabel} 변화</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <p className="text-sm">데이터가 없습니다</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="rounded-2xl cursor-pointer" onClick={handleResetHighlight}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base font-medium shrink-0">월별 {typeLabel} 변화</CardTitle>
            <PeriodSelector
              period={period}
              onPeriodChange={setPeriod}
              customStart={customStart}
              customEnd={customEnd}
              onCustomRangeChange={handleCustomRangeChange}
              yearRange={yearRange}
            />
          </div>
        </CardHeader>
        <CardContent>
          {/* 차트 */}
          <StackedBarChart
            chartData={chartData}
            displayCategories={displayCategories}
            selectedMonth={selectedMonth}
            highlightedCategory={highlightedCategory || null}
            onBarClick={handleBarClick}
            period={period}
            customStart={customStart}
            customEnd={customEnd}
            transactionType={transactionType}
          />

          {/* 필터 레전드 - PieChartCard와 동일한 순서 (선택된 월 기준 금액순 정렬) */}
          <div className="mt-3 flex flex-col items-center">
            {(() => {
              // 선택된 월(headerMonth)의 데이터에서 금액순 정렬 (PieChartCard와 동일)
              const targetMonth = headerMonth || (chartData.length > 0 ? chartData[chartData.length - 1].fullMonth as string : null);
              const monthData = targetMonth ? chartData.find((d) => d.fullMonth === targetMonth) : null;

              // 필터링된 카테고리 (etc.는 데이터가 있을 때만)
              const filteredCategories = topCategories.filter(
                (cat) => cat !== 'etc.' || chartData.some((d) => (d[cat] as number) > 0)
              );

              // 금액순으로 정렬 (선택된 월 기준)
              const sortedCategories = [...filteredCategories].sort((a, b) => {
                if (!monthData) return 0;
                const amountA = (monthData[a] as number) || 0;
                const amountB = (monthData[b] as number) || 0;
                return amountB - amountA;
              });

              // 4개씩 묶어서 행 생성 (첫 행: 전체 + 3개, 나머지: 4개씩)
              const rows: Array<{ category: string | null; label: string }[]> = [];

              // 첫 번째 행: 전체 + 처음 3개 카테고리
              const firstRow: Array<{ category: string | null; label: string }> = [
                { category: null, label: '전체' },
                ...sortedCategories.slice(0, 3).map((cat) => ({ category: cat, label: cat })),
              ];
              rows.push(firstRow);

              // 나머지 행: 4개씩
              const remaining = sortedCategories.slice(3);
              for (let i = 0; i < remaining.length; i += 4) {
                rows.push(
                  remaining.slice(i, i + 4).map((cat) => ({ category: cat, label: cat }))
                );
              }

              return (
                <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(4, auto)' }}>
                  {rows.flat().map((item) => {
                    const isActive = item.category === null
                      ? !highlightedCategory
                      : highlightedCategory === item.category;
                    return (
                      <button
                        key={item.label}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLegendClick(item.category ?? '');
                        }}
                        className={`flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-all ${
                          isActive
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {item.category && (
                          <div
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: getCategoryColor(item.category, transactionType) }}
                          />
                        )}
                        <span className="whitespace-nowrap">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* 선택된 월 상세 정보 */}
          {selectedMonthData && (
            <MonthDetailPanel
              data={selectedMonthData}
              onCategoryClick={handleCategoryClick}
            />
          )}
        </CardContent>
      </Card>

      {/* 카테고리 상세 팝업 */}
      <CategoryPopup
        isOpen={!!popupCategory && !!popupMonth}
        onClose={handleClosePopup}
        category={popupCategory}
        etcCategories={popupEtcCategories}
        month={popupMonth || ''}
        totalAmount={popupTotal}
        transactionType={transactionType}
      />
    </>
  );
}
