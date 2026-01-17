/**
 * 지출/소득 분석 공통 페이지 컴포넌트
 * 두 탭이 완벽히 동일한 UI/UX를 공유
 */

'use client';

import { useRef, useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PieChartCard, StackedBarCard, BillingComparisonCard } from '@/components/dashboard';
import { SharedHeader, SharedBottomNav } from '@/components/layout';
import { FileUploader, EditModal, type FileUploaderRef } from '@/components/transactions';
import { FloatingActionButtons } from '@/components/common/FloatingActionButtons';
import { useAppContext } from '@/contexts/AppContext';
import { useTransactionEditFlow } from '@/hooks/useTransactionEditFlow';
import {
  useMonthlyAggregation,
  useMultiMonthAggregation,
} from '@/hooks/useDashboard';
import type { Category } from '@/types';

type TransactionType = 'expense' | 'income';

interface DashboardPageContentProps {
  /** 거래 유형: expense 또는 income */
  transactionType: TransactionType;
  /** 모달 ID 접두사 */
  modalIdBase: string;
  /** 카테고리 클릭 시 이동할 경로 ('/' 또는 '/income') */
  categoryClickPath: string;
  /** 청구금액 비교 카드 표시 여부 */
  showBillingComparison?: boolean;
}

export function DashboardPageContent({
  transactionType,
  modalIdBase,
  categoryClickPath,
  showBillingComparison = false,
}: DashboardPageContentProps) {
  const router = useRouter();
  const fileUploaderRef = useRef<FileUploaderRef>(null);

  // 전역 상태
  const { selectedMonth, selectedOwner, currentUser } = useAppContext();

  const editFlow = useTransactionEditFlow({
    owner: currentUser,
    enableSimilarModal: false,
    modalIdBase,
  });

  // 양쪽 차트 동기화용 하이라이트 카테고리
  const [highlightedCategory, setHighlightedCategory] = useState<string | null>(null);

  // 월별 집계 데이터
  const { data: monthlyData, isLoading: isLoadingMonthly } =
    useMonthlyAggregation(selectedMonth, selectedOwner || undefined, transactionType);

  // 추세 데이터 (12개월)
  const { data: trendData, isLoading: isLoadingTrend } =
    useMultiMonthAggregation(12, selectedOwner || undefined, transactionType);

  // 카테고리 클릭 시 내역 페이지로 이동
  const handleCategoryClick = (category: Category) => {
    router.push(`${categoryClickPath}?month=${selectedMonth}&category=${category}`);
  };

  // 업로드 버튼 클릭
  const handleUploadClick = () => {
    fileUploaderRef.current?.trigger();
  };

  // 하이라이트 토글 핸들러 (양쪽 차트 동기화)
  const handleHighlightChange = useCallback((category: string | null) => {
    setHighlightedCategory((prev) => (prev === category ? null : category));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 pb-40">
      {/* 공통 헤더 */}
      <div className="sticky top-0 z-40 bg-white border-b border-slate-100">
        <SharedHeader />
      </div>

      {/* 차트 영역 - 수직 스크롤 */}
      <div className="px-5 pt-5">
        <div className="max-w-lg mx-auto space-y-6">
          {/* 도넛 차트: 카테고리별 비중 */}
          <PieChartCard
            data={monthlyData?.data || []}
            total={monthlyData?.total || 0}
            month={selectedMonth}
            isLoading={isLoadingMonthly}
            onCategoryClick={handleCategoryClick}
            trendData={trendData || []}
            highlightedCategory={highlightedCategory}
            onHighlightChange={handleHighlightChange}
            transactionType={transactionType}
          />

          {/* 스택 바 차트: 월별 변화 */}
          <StackedBarCard
            data={trendData || []}
            isLoading={isLoadingTrend}
            headerMonth={selectedMonth}
            highlightedCategory={highlightedCategory}
            onHighlightChange={handleHighlightChange}
            transactionType={transactionType}
          />

          {/* 청구금액 비교 (지출 분석에서만 표시) */}
          {showBillingComparison && <BillingComparisonCard />}
        </div>
      </div>

      {/* 플로팅 액션 버튼 - 하단 중앙 */}
      <FloatingActionButtons
        onUploadClick={handleUploadClick}
        onAddClick={() => editFlow.openEdit(null)}
      />

      {/* 숨겨진 파일 업로더 */}
      <FileUploader ref={fileUploaderRef} owner={currentUser} hidden />

      {/* 공통 하단 네비게이션 */}
      <SharedBottomNav />

      {/* 편집/추가 모달 */}
      <EditModal
        {...editFlow.editModalProps}
      />
    </div>
  );
}
