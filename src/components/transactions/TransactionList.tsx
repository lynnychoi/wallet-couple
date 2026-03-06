/**
 * 거래 내역 리스트 컴포넌트
 * Design System: Apple/Clean Style
 */

'use client';

import { useMemo } from 'react';
import { TransactionRow } from './TransactionRow';
import { Skeleton } from '@/components/ui/skeleton';
import { Upload, ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import { useAppContext } from '@/contexts/AppContext';
import { ownerTw } from '@/constants/colors';
import type { Transaction } from '@/types';

export type SortColumn = 'date' | 'amount';
export type SortDirection = 'asc' | 'desc';

interface TransactionListProps {
  transactions: Transaction[];
  isLoading?: boolean;
  onLongPress?: (transaction: Transaction) => void;
  onDelete?: (transaction: Transaction) => void;
  onUploadClick?: () => void;
  /** 빈 상태일 때 표시할 메시지 */
  emptyMessage?: string;
  /** 빈 상태일 때 표시할 설명 */
  emptyDescription?: string;
  /** 무한 스크롤: 다음 페이지 존재 여부 */
  hasNextPage?: boolean;
  /** 무한 스크롤: 다음 페이지 로딩 중 */
  isFetchingNextPage?: boolean;
  /** 무한 스크롤: 다음 페이지 로드 함수 */
  onLoadMore?: () => void;
  /** 전체 거래 건수 (무한 스크롤용) */
  totalCount?: number;
  /** 카테고리 배지 더블클릭 시 호출 (카테고리 편집용) */
  onCategoryDoubleClick?: (category: string, transactionType: 'expense' | 'income') => void;
  /** 현재 정렬 컬럼 */
  sortColumn?: SortColumn;
  /** 현재 정렬 방향 */
  sortDirection?: SortDirection;
  /** 정렬 변경 콜백 */
  onSortChange?: (column: SortColumn, direction: SortDirection) => void;
  /** 소스 배지에 owner 색상 표시 (전체 보기에서 남편/아내 구분) */
  showOwnerColor?: boolean;
}

/** 스켈레톤 로딩 UI */
function TransactionSkeleton() {
  return (
    <div className="flex items-center gap-4 px-5 py-4 bg-white border-b border-slate-100">
      <Skeleton className="w-12 h-4 rounded-lg" />
      <Skeleton className="flex-1 h-4 rounded-lg" />
      <Skeleton className="w-16 h-6 rounded-lg" />
      <Skeleton className="w-20 h-4 rounded-lg" />
    </div>
  );
}

/** 빈 상태 UI */
function EmptyState({
  onUploadClick,
  message = '내역이 없습니다',
  description = `카드 명세서를 업로드하여
지출 내역을 확인해보세요`,
  isWife = false,
}: {
  onUploadClick?: () => void;
  message?: string;
  description?: string;
  isWife?: boolean;
}) {
  const bgColor = isWife ? ownerTw.wife.bg : 'bg-brand-primary';
  const hoverColor = isWife ? ownerTw.wife.bgHover : 'hover:bg-brand-primary-hover';

  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mb-5">
        <Upload className="w-8 h-8 text-slate-400" />
      </div>
      <h3 className="text-lg font-bold tracking-tight text-slate-900 mb-2">
        {message}
      </h3>
      <p className="text-sm text-slate-500 mb-6 leading-relaxed whitespace-pre-line">
        {description}
      </p>
      {onUploadClick && (
        <button
          onClick={onUploadClick}
          className={`h-12 px-6 ${bgColor} text-white text-sm font-medium rounded-xl ${hoverColor} active:scale-[0.98] transition-all shadow-sm`}
        >
          명세서 업로드
        </button>
      )}
    </div>
  );
}

/** 정렬 헤더 버튼 컴포넌트 */
function SortHeader({
  label,
  column,
  currentColumn,
  direction,
  onSort,
  className = '',
}: {
  label: string;
  column: SortColumn;
  currentColumn: SortColumn;
  direction: SortDirection;
  onSort: (column: SortColumn) => void;
  className?: string;
}) {
  const isActive = currentColumn === column;

  return (
    <button
      onClick={() => onSort(column)}
      className={`flex items-center gap-0.5 text-xs font-medium transition-colors ${
        isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-700'
      } ${className}`}
    >
      {label}
      {isActive ? (
        direction === 'asc' ? (
          <ChevronUp className="w-3.5 h-3.5" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5" />
        )
      ) : (
        <ChevronsUpDown className="w-3.5 h-3.5 opacity-50" />
      )}
    </button>
  );
}

export function TransactionList({
  transactions,
  isLoading,
  onLongPress,
  onDelete,
  onUploadClick,
  emptyMessage,
  emptyDescription,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  totalCount,
  onCategoryDoubleClick,
  sortColumn = 'date',
  sortDirection = 'asc',
  onSortChange,
  showOwnerColor = false,
}: TransactionListProps) {
  const { currentUser, accountMode } = useAppContext();
  const isWife = accountMode === 'couple' && currentUser === 'wife';

  // 정렬 핸들러 (서버 사이드 정렬 - 부모 컴포넌트에 위임)
  const handleSort = (column: SortColumn) => {
    if (!onSortChange) return;

    if (sortColumn === column) {
      // 같은 컬럼 클릭 시 방향 전환
      onSortChange(column, sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      // 다른 컬럼 클릭 시 해당 컬럼으로 변경 (기본 내림차순)
      onSortChange(column, 'desc');
    }
  };

  // 서버에서 이미 정렬된 데이터를 사용 (클라이언트 사이드 정렬 제거)
  const sortedTransactions = useMemo(() => {
    return transactions || [];
  }, [transactions]);

  // 로딩 상태
  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl overflow-hidden shadow-sm">
        {Array.from({ length: 8 }).map((_, i) => (
          <TransactionSkeleton key={i} />
        ))}
      </div>
    );
  }

  // 빈 상태
  if (!transactions || transactions.length === 0) {
    return (
      <div className="bg-white rounded-2xl overflow-hidden shadow-sm">
        <EmptyState
          onUploadClick={onUploadClick}
          message={emptyMessage}
          description={emptyDescription}
          isWife={isWife}
        />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl overflow-hidden shadow-sm">
      {/* 정렬 헤더 */}
      <div className="flex items-center gap-1.5 px-3 py-3 bg-slate-50 border-b border-slate-100">
        <SortHeader
          label="날짜"
          column="date"
          currentColumn={sortColumn}
          direction={sortDirection}
          onSort={handleSort}
          className="w-10 justify-start"
        />
        {/* 이용처, 카테고리, 소스는 서버 정렬 미지원 - 라벨만 표시 */}
        <span className="flex-1 text-left text-xs font-medium text-slate-500">이용처</span>
        <span className="w-16 text-right text-xs font-medium text-slate-500">카테고리</span>
        <span className="w-12 text-right text-xs font-medium text-slate-500">소스</span>
        <SortHeader
          label="금액"
          column="amount"
          currentColumn={sortColumn}
          direction={sortDirection}
          onSort={handleSort}
          className="w-20 justify-end"
        />
      </div>

      {/* 거래 내역 */}
      {sortedTransactions.map((transaction) => (
        <TransactionRow
          key={transaction.id}
          transaction={transaction}
          onLongPress={onLongPress}
          onDelete={onDelete}
          onCategoryDoubleClick={onCategoryDoubleClick}
          showOwnerColor={showOwnerColor}
        />
      ))}

      {/* 무한 스크롤: 더보기 버튼 */}
      {hasNextPage && onLoadMore && (
        <div className="flex flex-col items-center py-4 border-t border-slate-100">
          {totalCount !== undefined && (
            <p className="text-xs text-slate-400 mb-2">
              {transactions.length}건 / {totalCount}건
            </p>
          )}
          <button
            onClick={onLoadMore}
            disabled={isFetchingNextPage}
            className="px-6 py-2 text-sm font-medium text-brand-primary bg-blue-50 rounded-xl hover:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isFetchingNextPage ? '로딩 중...' : '더보기'}
          </button>
        </div>
      )}

      {/* 무한 스크롤: 다음 페이지 로딩 중 스켈레톤 */}
      {isFetchingNextPage && (
        <div className="border-t border-slate-100">
          {Array.from({ length: 3 }).map((_, i) => (
            <TransactionSkeleton key={`loading-${i}`} />
          ))}
        </div>
      )}
    </div>
  );
}
