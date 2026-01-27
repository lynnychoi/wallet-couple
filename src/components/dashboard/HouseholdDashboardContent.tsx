/**
 * 가계분석 페이지 컴포넌트
 * 소득+지출 통합 분석
 */

'use client';

import { useRef, useState, useMemo, useEffect } from 'react';
import { DualPieChartCard } from './DualPieChartCard';
import { IncomeExpenseBarCard } from './IncomeExpenseBarCard';
import { BillingComparisonCard } from './BillingComparisonCard';
import { SharedHeader, SharedBottomNav } from '@/components/layout';
import { FileUploader, EditModal, type FileUploaderRef } from '@/components/transactions';
import { FloatingActionButtons } from '@/components/common/FloatingActionButtons';
import { useAppContext } from '@/contexts/AppContext';
import { useTransactionEditFlow } from '@/hooks/useTransactionEditFlow';
import { useTransactions } from '@/hooks/useTransactions';
import { useMultiMonthBothAggregation } from '@/hooks/useDashboard';
import type { Transaction, Category } from '@/types';

export function HouseholdDashboardContent() {
  const fileUploaderRef = useRef<FileUploaderRef>(null);
  const billingCardRef = useRef<HTMLDivElement>(null);

  // 전역 상태
  const { selectedMonth, selectedOwner, currentUser } = useAppContext();

  // 기간 상태 (기본 3개월 - 빠른 초기 로딩)
  const [period, setPeriod] = useState<string>('3');

  // BillingComparisonCard lazy loading
  const [billingVisible, setBillingVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setBillingVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '100px' }
    );

    if (billingCardRef.current) {
      observer.observe(billingCardRef.current);
    }

    return () => observer.disconnect();
  }, []);

  const editFlow = useTransactionEditFlow({
    owner: currentUser,
    enableSimilarModal: false,
    modalIdBase: 'household-dashboard',
  });

  // 월별 소득+지출 데이터 - 소득/지출 탭과 동일한 데이터 소스 사용
  const { data: allData, isLoading: isLoadingMonthly } = useTransactions({
    month: selectedMonth,
    owner: selectedOwner || undefined,
    includeSummary: true,
    transactionType: 'all',
  });

  // 클라이언트에서 income/expense 분리 및 카테고리별 집계
  const { incomeData, incomeTotal, expenseData, expenseTotal } = useMemo(() => {
    const transactions = allData?.data || [];

    const incomeTransactions = transactions.filter(
      (tx) => tx.transaction_type === 'income'
    );
    const expenseTransactions = transactions.filter(
      (tx) => tx.transaction_type !== 'income'
    );

    // 카테고리별 집계 함수
    const aggregateByCategory = (txs: Transaction[]) => {
      const map = new Map<string, { total: number; count: number }>();
      txs.forEach((tx) => {
        const existing = map.get(tx.category) || { total: 0, count: 0 };
        map.set(tx.category, {
          total: existing.total + tx.amount,
          count: existing.count + 1,
        });
      });
      return Array.from(map.entries())
        .map(([category, stats]) => ({
          category: category as Category,
          total_amount: stats.total,
          count: stats.count,
        }))
        .sort((a, b) => b.total_amount - a.total_amount); // 금액 내림차순 정렬
    };

    // 소득도 단순 카테고리별 집계 사용 (기타로 합치지 않음)
    const incomeResult = aggregateByCategory(incomeTransactions);

    return {
      incomeData: incomeResult,
      incomeTotal: incomeTransactions.reduce((sum, tx) => sum + tx.amount, 0),
      expenseData: aggregateByCategory(expenseTransactions),
      expenseTotal: expenseTransactions.reduce((sum, tx) => sum + tx.amount, 0),
    };
  }, [allData, selectedOwner]);

  // 추세 데이터 로딩 지연 - 도넛차트 완료 후 로드 (서버 과부하 방지)
  const [trendEnabled, setTrendEnabled] = useState(false);

  useEffect(() => {
    // 도넛차트 로딩 완료 후 500ms 대기 후 추세 데이터 로드
    if (!isLoadingMonthly) {
      const timer = setTimeout(() => setTrendEnabled(true), 500);
      return () => clearTimeout(timer);
    }
    setTrendEnabled(false);
  }, [isLoadingMonthly, selectedMonth]);

  // 추세 데이터 - 기간에 따라 필요한 데이터만 로드
  // period * 2 + 2: 과거 월 탐색 지원 (현재 월에서 period개월 전까지 탐색 가능)
  const monthCountForPeriod = {
    '3': 8,   // 3개월 * 2 + 2 = 8개월 (3개월 전 월에서도 3개월 표시 가능)
    '6': 14,  // 6개월 * 2 + 2 = 14개월
    '12': 26, // 12개월 * 2 + 2 = 26개월
    '24': 26, // 최대 26개월
  }[period] || 8;

  const { data: trendData, isLoading: isLoadingTrend } =
    useMultiMonthBothAggregation(
      trendEnabled ? monthCountForPeriod : 0, // enabled가 false면 0개월 요청
      selectedOwner || undefined
    );

  // 업로드 버튼 클릭
  const handleUploadClick = () => {
    fileUploaderRef.current?.trigger();
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-40">
      {/* 공통 헤더 */}
      <div className="sticky top-0 z-40 bg-white border-b border-slate-100">
        <SharedHeader />
      </div>

      {/* 차트 영역 */}
      <div className="px-5 pt-5">
        <div className="max-w-lg mx-auto space-y-6">
          {/* 듀얼 도넛 차트: 소득/지출 비중 */}
          <DualPieChartCard
            incomeData={incomeData}
            incomeTotal={incomeTotal}
            expenseData={expenseData}
            expenseTotal={expenseTotal}
            month={selectedMonth}
            isLoading={isLoadingMonthly}
            owner={selectedOwner || undefined}
          />

          {/* 월별 소득/지출 변화 (통합 차트) */}
          <IncomeExpenseBarCard
            data={trendData}
            isLoading={isLoadingTrend}
            headerMonth={selectedMonth}
            period={period}
            onPeriodChange={setPeriod}
            owner={selectedOwner || undefined}
          />

          {/* 월별 청구금액 비교 - Intersection Observer로 lazy load */}
          <div ref={billingCardRef}>
            {billingVisible ? (
              <BillingComparisonCard />
            ) : (
              <div className="h-48 bg-white rounded-2xl animate-pulse" />
            )}
          </div>
        </div>
      </div>

      {/* 플로팅 액션 버튼 */}
      <FloatingActionButtons
        onUploadClick={handleUploadClick}
        onAddClick={() => editFlow.openEdit(null)}
      />

      {/* 숨겨진 파일 업로더 */}
      <FileUploader ref={fileUploaderRef} owner={currentUser} hidden />

      {/* 공통 하단 네비게이션 */}
      <SharedBottomNav />

      {/* 편집/추가 모달 */}
      <EditModal {...editFlow.editModalProps} />
    </div>
  );
}
