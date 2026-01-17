/**
 * 소득/지출 추세 통합 차트
 *
 * 섹션 1: 소득/지출 분석
 *   - 소득 막대 (위) + 지출 막대 (아래) + 손익선
 *
 * 섹션 2: 카테고리 분석
 *   - 태그: [전체 지출] [카테고리들...] [전체 소득] [카테고리들...]
 *   - 선택된 항목의 막대 차트 (모두 위쪽 방향)
 */

'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatManwon } from '@/lib/utils/format';
import { safeYAxisDomain } from '@/lib/utils/math';
import { transaction } from '@/constants/colors';
import { type TransactionType, type Owner } from '@/types';
import type { CombinedMonthData } from '@/hooks/useDashboard';
import { CategoryPopup } from './CategoryPopup';
import { InsightText } from './InsightText';
import { useTrendInsight } from '@/hooks/useHouseholdInsights';
import { IncomeExpenseMainChart } from './IncomeExpenseMainChart';
import { IncomeExpenseCategoryChart } from './IncomeExpenseCategoryChart';
import { IncomeExpenseSummaryPanel } from './IncomeExpenseSummaryPanel';
import { IncomeExpensePeriodSelector } from './IncomeExpensePeriodSelector';
import { IncomeExpenseCategorySelector } from './IncomeExpenseCategorySelector';
import {
  type CategorySelection,
  buildMainChartData,
  buildCategoryChartData,
  calculateCategoryTotal,
  calculatePeriodBalance,
  filterDataByPeriod,
} from './incomeExpenseBarUtils';

interface IncomeExpenseBarCardProps {
  data: CombinedMonthData[];
  isLoading?: boolean;
  headerMonth?: string;
  onMonthClick?: (month: string) => void;
  period?: string;
  onPeriodChange?: (period: string) => void;
  owner?: Owner;
}

export function IncomeExpenseBarCard({
  data,
  isLoading,
  headerMonth,
  onMonthClick,
  period: externalPeriod,
  onPeriodChange,
  owner,
}: IncomeExpenseBarCardProps) {
  const [internalPeriod, setInternalPeriod] = useState<string>('6');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customValue, setCustomValue] = useState('');

  // 클릭한 월 (그래프 내에서 선택)
  const [clickedMonth, setClickedMonth] = useState<string | null>(null);

  // 카테고리 분석용 상태 (기본값: 전체 지출)
  const [categorySelection, setCategorySelection] = useState<CategorySelection>({
    type: 'total',
    transactionType: 'expense',
  });

  // CategoryPopup 상태
  const [popupState, setPopupState] = useState<{
    isOpen: boolean;
    month: string;
    category: string | null;
    transactionType: TransactionType;
    amount: number;
  }>({
    isOpen: false,
    month: '',
    category: null,
    transactionType: 'expense',
    amount: 0,
  });

  // 외부에서 제어되면 외부 값 사용, 아니면 내부 상태 사용
  const period = externalPeriod || internalPeriod;
  const setPeriod = onPeriodChange || setInternalPeriod;

  // 이전 데이터 캐싱 (로딩 중 빈 화면 방지)
  const previousDataRef = useRef<CombinedMonthData[]>([]);
  useEffect(() => {
    if (data && data.length > 0 && !isLoading) {
      previousDataRef.current = data;
    }
  }, [data, isLoading]);

  // 로딩 중일 때 이전 데이터 사용
  const displayData = (isLoading && previousDataRef.current.length > 0) ? previousDataRef.current : data;

  // 직접입력 값 적용
  const handleCustomSubmit = () => {
    const num = parseInt(customValue);
    if (num >= 1 && num <= 24) {
      setPeriod(customValue);
      setShowCustomInput(false);
      setCustomValue('');
    }
  };

  // 기간에 따른 데이터 필터링
  const filteredData = useMemo(() => {
    return filterDataByPeriod(displayData, period, headerMonth);
  }, [displayData, period, headerMonth]);

  // AI 인사이트 훅
  const { insight, isLoading: insightLoading } = useTrendInsight({
    period,
    owner,
    trendData: filteredData,
    enabled: !isLoading && filteredData.length > 0,
  });

  // 소득/지출 분석용 차트 데이터 (지출을 음수로)
  const mainChartData = useMemo(() => buildMainChartData(filteredData), [filteredData]);

  // 카테고리 분석용 차트 데이터
  const categoryChartData = useMemo(() => {
    return buildCategoryChartData(filteredData, categorySelection);
  }, [filteredData, categorySelection]);

  // Y축 범위 계산 (메인 차트) - safeYAxisDomain으로 NaN/빈 배열 방어
  const mainYAxisDomain = useMemo(() => {
    const allValues = filteredData.flatMap((d) => [d.income, d.expense, Math.abs(d.balance)]);
    const [, maxValue] = safeYAxisDomain(allValues, 1.1, 1000000);
    return [-maxValue, maxValue] as [number, number];
  }, [filteredData]);

  // Y축 범위 계산 (카테고리 차트) - safeYAxisDomain으로 NaN/빈 배열 방어
  const categoryYAxisDomain = useMemo(() => {
    const amounts = categoryChartData.map((d) => d.amount).filter((a): a is number => a !== null);
    return safeYAxisDomain(amounts, 1.1, 100000);
  }, [categoryChartData]);

  // X축 틱 렌더링 (확장 데이터 숨김, 클릭 가능)
  const renderXAxisTick = (props: { x: number; y: number; payload: { value: string; index: number } }) => {
    const { x, y, payload } = props;
    const dataPoint = filteredData[payload.index];
    if (dataPoint?.isExtended) return null;
    return (
      <text
        x={x}
        y={y + 12}
        textAnchor="middle"
        fontSize={11}
        fill="#64748B"
        className="cursor-pointer hover:fill-slate-900"
        onClick={() => dataPoint?.fullMonth && handleChartClick(dataPoint.fullMonth)}
      >
        {payload.value}
      </text>
    );
  };

  // 선택된 월 데이터 (클릭한 월 우선, 없으면 headerMonth)
  const displayMonth = clickedMonth || headerMonth;
  const selectedMonthData = useMemo(() => {
    if (!displayMonth) return null;
    return data.find((d) => d.fullMonth === displayMonth);
  }, [data, displayMonth]);

  // 막대/노드 클릭 핸들러
  const handleChartClick = (fullMonth: string) => {
    setClickedMonth(fullMonth);
    onMonthClick?.(fullMonth);
  };

  // 현재 선택된 카테고리 색상 (지출=파랑, 소득=초록)
  const getCategorySelectionColor = () => {
    return categorySelection.transactionType === 'income'
      ? transaction.income
      : transaction.expense;
  };

  // 현재 선택된 카테고리 라벨
  const getCategorySelectionLabel = () => {
    if (categorySelection.type === 'total') {
      return categorySelection.transactionType === 'income' ? '전체 소득' : '전체 지출';
    }
    return categorySelection.category;
  };

  // 카테고리 합계 계산
  const categoryTotal = useMemo(() => calculateCategoryTotal(categoryChartData), [categoryChartData]);

  // 기간 손익 통산 계산 (isExtended 제외)
  const periodBalance = useMemo(() => calculatePeriodBalance(filteredData), [filteredData]);

  // 카테고리 차트 툴팁 클릭 핸들러
  const handleCategoryTooltipClick = (
    fullMonth: string,
    category: string,
    transactionType: TransactionType,
    amount: number
  ) => {
    setPopupState({
      isOpen: true,
      month: fullMonth,
      category: category === '전체' ? null : category,
      transactionType,
      amount,
    });
  };

  // 이전 데이터도 없는 초기 로딩 상태
  if (isLoading && previousDataRef.current.length === 0) {
    return (
      <Card className="rounded-2xl">
        <CardHeader className="pb-2">
          <Skeleton className="h-6 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[400px] w-full" />
        </CardContent>
      </Card>
    );
  }

  if (filteredData.length === 0) {
    return (
      <Card className="rounded-2xl">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">소득/지출 추세</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[200px] text-slate-400">
            데이터가 없습니다
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl relative">
      {/* 로딩 오버레이 (이전 데이터 위에 표시) */}
      {isLoading && (
        <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] z-10 flex items-center justify-center rounded-2xl">
          <div className="flex items-center gap-2 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">로딩 중...</span>
          </div>
        </div>
      )}
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-medium">소득/지출 추세</CardTitle>
          <IncomeExpensePeriodSelector
            period={period}
            onPeriodChange={setPeriod}
            showCustomInput={showCustomInput}
            onShowCustomInputChange={setShowCustomInput}
            customValue={customValue}
            onCustomValueChange={setCustomValue}
            onCustomSubmit={handleCustomSubmit}
          />
        </div>
        <InsightText insight={insight} isLoading={insightLoading} className="mt-2" />
      </CardHeader>

      <CardContent className="px-2 space-y-6">
        {/* ===== 섹션 1: 소득/지출 분석 ===== */}
        <div>
          <div className="flex items-center justify-between mb-2 px-2">
            <h4 className="text-sm font-medium text-slate-700">소득/지출 분석</h4>
            {periodBalance.monthCount > 0 && (
              <span
                className="text-xs font-medium"
                style={{
                  color: periodBalance.totalBalance >= 0 ? transaction.income : transaction.expense,
                }}
              >
                {periodBalance.totalBalance >= 0 ? '+' : ''}
                {formatManwon(periodBalance.totalBalance)}/{periodBalance.monthCount}개월
              </span>
            )}
          </div>
          <IncomeExpenseMainChart
            data={mainChartData}
            yAxisDomain={mainYAxisDomain}
            onBarClick={handleChartClick}
            renderXAxisTick={renderXAxisTick}
          />

          {/* 선택된 월 소득/지출 */}
          {selectedMonthData && <IncomeExpenseSummaryPanel data={selectedMonthData} />}
        </div>

        {/* ===== 섹션 2: 카테고리 분석 ===== */}
        <div className="pt-4 border-t border-slate-100">
          <h4 className="text-sm font-medium text-slate-700 mb-3 px-2">카테고리 분석</h4>

          {/* 카테고리 태그 선택 (두 줄: 소득/지출) */}
          <IncomeExpenseCategorySelector
            categorySelection={categorySelection}
            onCategoryChange={setCategorySelection}
          />

          {/* 카테고리 차트 (막대 위쪽 방향) */}
          <IncomeExpenseCategoryChart
            data={categoryChartData}
            categorySelection={categorySelection}
            yAxisDomain={categoryYAxisDomain}
            onBarClick={handleChartClick}
            renderXAxisTick={renderXAxisTick}
            getCategoryColor={getCategorySelectionColor}
            getCategoryLabel={getCategorySelectionLabel}
            onTooltipClick={handleCategoryTooltipClick}
          />

          {/* 합계 표시 */}
          <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between items-center px-2">
            <span className="text-xs text-slate-500">{period}개월 합계</span>
            <span className="text-sm font-medium" style={{ color: getCategorySelectionColor() }}>
              {formatManwon(categoryTotal)}
            </span>
          </div>
        </div>
      </CardContent>

      {/* 카테고리 상세 팝업 */}
      <CategoryPopup
        isOpen={popupState.isOpen}
        onClose={() => setPopupState(prev => ({ ...prev, isOpen: false }))}
        category={popupState.category}
        month={popupState.month}
        totalAmount={popupState.amount}
        transactionType={popupState.transactionType}
      />
    </Card>
  );
}
