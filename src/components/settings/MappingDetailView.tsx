/**
 * 매핑 상세 뷰 컴포넌트
 * 단일 Dialog 내 드릴다운 패턴으로 상세 정보 표시
 */

'use client';

import { useState, useRef, useEffect } from 'react';
import { ArrowLeft, RotateCcw, Loader2, Clock, ChevronDown, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { getBadgeColorClass } from '@/constants/colors';
import { formatDate, formatDateTime } from '@/lib/utils/format';
import { useCategories, type DynamicCategory } from '@/hooks/useCategories';
import { useQueryClient } from '@tanstack/react-query';
import type { Category, Owner } from '@/types';
import type {
  CategoryMapping,
  MerchantNameMapping,
  MappingHistoryData,
} from './MappingDetailPopup';

export interface MappingDetailViewProps {
  onBack: () => void;
  categoryMapping: CategoryMapping | null;
  merchantMapping: MerchantNameMapping | null;
  historyData: MappingHistoryData | null;
  isLoadingHistory: boolean;
  onRestore: (historyId: string) => Promise<void>;
  onDelete: () => void;
  onCategoryChange?: (mappingId: string, newCategory: string) => void;
  owner?: Owner;
}

function formatAmount(amount: number): string {
  return amount.toLocaleString('ko-KR') + '원';
}

export function MappingDetailView({
  onBack,
  categoryMapping,
  merchantMapping,
  historyData,
  isLoadingHistory,
  onRestore,
  onDelete,
  onCategoryChange,
  owner,
}: MappingDetailViewProps) {
  const queryClient = useQueryClient();
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [localCategory, setLocalCategory] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 카테고리 목록 조회
  const { data: categories = [] } = useCategories({ transactionType: 'expense' });

  // 드롭다운 외부 클릭 시 닫기
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsCategoryDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 현재 표시할 카테고리 (로컬 변경 또는 매핑 값)
  const currentCategory = localCategory || categoryMapping?.category;

  // 카테고리 변경 핸들러
  const handleCategorySelect = async (newCategory: string) => {
    if (!categoryMapping || newCategory === currentCategory) {
      setIsCategoryDropdownOpen(false);
      return;
    }

    setIsSavingCategory(true);
    setLocalCategory(newCategory); // 즉시 UI 업데이트
    setIsCategoryDropdownOpen(false);

    try {
      const res = await fetch('/api/mappings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'category',
          id: categoryMapping.id,
          category: newCategory,
          owner: owner,
        }),
      });

      const data = await res.json();
      if (!data.success) {
        // 실패 시 롤백
        setLocalCategory(null);
        alert(`카테고리 변경 실패: ${data.error}`);
        return;
      }

      // 성공 시 콜백 호출 및 쿼리 무효화
      onCategoryChange?.(categoryMapping.id, newCategory);
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      window.dispatchEvent(new CustomEvent('mapping-changed'));
    } catch (err) {
      setLocalCategory(null);
      alert('카테고리 변경 중 오류가 발생했습니다.');
    } finally {
      setIsSavingCategory(false);
    }
  };

  if (!categoryMapping && !merchantMapping) return null;

  const handleRestore = async (historyId: string) => {
    setRestoringId(historyId);
    try {
      await onRestore(historyId);
      // 복구 성공 시 리스트에서 제거
      setRemovedIds(prev => new Set(prev).add(historyId));
    } finally {
      setRestoringId(null);
    }
  };

  // 매핑 생성 시간
  const mappingCreatedAt = historyData?.mappingCreatedAt || categoryMapping?.created_at || merchantMapping?.created_at || '';

  // 영향받은 트랜잭션에서 이전 카테고리 추출 (첫 번째 항목 기준)
  const firstAffected = historyData?.affectedTransactions?.[0];
  const previousCategory = firstAffected?.originalCategory || '자동 분류';

  // 이용처명 변경 여부
  const hasMerchantChange = merchantMapping && merchantMapping.original_pattern !== merchantMapping.preferred_name;

  // 원본 이용처명
  const originalMerchantName = merchantMapping?.original_pattern || categoryMapping?.pattern || '-';

  // 제거된 항목을 필터링한 거래 목록
  const visibleTransactions = historyData?.affectedTransactions?.filter(
    tx => !removedIds.has(tx.historyId)
  ) || [];

  // 남은 거래 수
  const remainingCount = (historyData?.totalCount || 0) - removedIds.size;

  return (
    <div className="flex flex-col h-full">
      {/* 헤더 - 고정 */}
      <div className="flex-shrink-0 px-4 py-3 flex items-center gap-2 border-b border-slate-100">
        <button
          onClick={onBack}
          className="p-1.5 -ml-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h3 className="text-base font-bold text-slate-900">매핑 상세</h3>
      </div>

      {/* 변경 정보 섹션 - 고정 */}
      <div className="flex-shrink-0 p-4 border-b border-slate-100">
        <div className="p-3 bg-slate-50 rounded-xl space-y-2">
          {/* 이용처명 행 */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 w-14 shrink-0">이용처명</span>
            <span className="flex-1 text-sm text-slate-600 truncate">{originalMerchantName}</span>
            <span className="text-slate-300 shrink-0">→</span>
            <span className={`flex-1 text-sm truncate text-right ${hasMerchantChange ? 'text-brand-primary font-medium' : 'text-slate-400'}`}>
              {hasMerchantChange ? merchantMapping!.preferred_name : '변경 없음'}
            </span>
          </div>

          {/* 카테고리 행 */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 w-14 shrink-0">카테고리</span>
            <div className="flex-1">
              {previousCategory && previousCategory !== '자동 분류' ? (
                <Badge className={`${getBadgeColorClass(previousCategory as string)} text-xs`}>
                  {previousCategory}
                </Badge>
              ) : (
                <span className="text-sm text-slate-400">자동 분류</span>
              )}
            </div>
            <span className="text-slate-300 shrink-0">→</span>
            <div className="flex-1 text-right relative" ref={dropdownRef}>
              {categoryMapping ? (
                <>
                  <button
                    onClick={() => setIsCategoryDropdownOpen(!isCategoryDropdownOpen)}
                    disabled={isSavingCategory}
                    className="inline-flex items-center gap-1 hover:opacity-80 transition-opacity disabled:opacity-50"
                  >
                    <Badge className={`${getBadgeColorClass(currentCategory || categoryMapping.category)} text-xs`}>
                      {currentCategory || categoryMapping.category}
                    </Badge>
                    {isSavingCategory ? (
                      <Loader2 className="w-3 h-3 animate-spin text-slate-400" />
                    ) : (
                      <ChevronDown className="w-3 h-3 text-slate-400" />
                    )}
                  </button>
                  {/* 카테고리 드롭다운 */}
                  {isCategoryDropdownOpen && (
                    <div className="absolute right-0 top-full mt-1 z-50 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto min-w-[140px]">
                      {categories.map((cat: DynamicCategory) => (
                        <button
                          key={cat.id}
                          onClick={() => handleCategorySelect(cat.name)}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50 flex items-center gap-2"
                        >
                          <Badge className={`${getBadgeColorClass(cat.name)} text-xs`}>
                            {cat.name}
                          </Badge>
                          {cat.name === currentCategory && (
                            <Check className="w-3.5 h-3.5 text-brand-primary ml-auto" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <span className="text-sm text-slate-400">변경 없음</span>
              )}
            </div>
          </div>
        </div>

        {/* 메타 정보 */}
        <div className="flex items-center justify-between text-xs text-slate-500 mt-2">
          <span>{remainingCount}건 적용됨</span>
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>{formatDateTime(mappingCreatedAt)}</span>
          </div>
        </div>
      </div>

      {/* 거래 목록 - 스크롤 영역 */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {isLoadingHistory ? (
          <div className="p-4 space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 rounded-lg" />
            ))}
          </div>
        ) : visibleTransactions.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">영향받은 거래가 없습니다</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleTransactions.map((tx) => (
              <div key={tx.historyId} className="flex items-center gap-2 px-4 py-2.5">
                {/* 날짜 */}
                <span className="text-xs text-slate-400 shrink-0 w-[72px]">
                  {formatDate(tx.transactionDate)}
                </span>
                {/* 이용처명 */}
                <span className="flex-1 text-sm text-slate-700 truncate">
                  {tx.originalMerchantName}
                </span>
                {/* 금액 */}
                <span className="text-sm text-slate-600 shrink-0 tabular-nums">
                  {formatAmount(tx.amount)}
                </span>
                {/* 복구 버튼 */}
                <button
                  onClick={() => handleRestore(tx.historyId)}
                  disabled={restoringId === tx.historyId}
                  className="p-1.5 text-slate-400 hover:text-brand-primary hover:bg-brand-primary/10 rounded-lg disabled:opacity-50 shrink-0"
                >
                  {restoringId === tx.historyId ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RotateCcw className="w-4 h-4" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 하단 삭제 버튼 - 고정 */}
      <div className="flex-shrink-0 p-4 border-t border-slate-100">
        <button
          onClick={onDelete}
          className="w-full py-2.5 text-sm font-medium text-red-500 bg-red-50 rounded-xl hover:bg-red-100"
        >
          매핑 삭제
        </button>
      </div>
    </div>
  );
}
