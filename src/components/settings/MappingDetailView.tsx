/**
 * 매핑 상세 뷰 컴포넌트
 * 단일 Dialog 내 드릴다운 패턴으로 상세 정보 표시
 */

'use client';

import { useState, useRef, useEffect } from 'react';
import { ArrowLeft, RotateCcw, Loader2, Clock, ChevronDown, Check, Pencil, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { getBadgeColorClass, ownerTw } from '@/constants/colors';
import { formatDate, formatDateTime } from '@/lib/utils/format';
import { useCategories, type DynamicCategory } from '@/hooks/useCategories';
import { useQueryClient } from '@tanstack/react-query';
import { useAppContext } from '@/contexts/AppContext';
import type { Category, Owner } from '@/types';
import { OWNER_NAMES } from '@/lib/ingestion/constants';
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
  onMerchantNameChange?: (mappingId: string, newName: string) => void;
  onOwnerChange?: (type: 'category' | 'merchant', mappingId: string, newOwner: Owner | null) => void;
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
  onMerchantNameChange,
  onOwnerChange,
  owner,
}: MappingDetailViewProps) {
  const queryClient = useQueryClient();
  const { accountMode } = useAppContext();
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [localCategory, setLocalCategory] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 이용처명 편집 상태
  const [isEditingMerchant, setIsEditingMerchant] = useState(false);
  const [merchantEditValue, setMerchantEditValue] = useState('');
  const [isSavingMerchant, setIsSavingMerchant] = useState(false);
  const merchantInputRef = useRef<HTMLInputElement>(null);

  // owner 변경 상태
  const [isSavingOwner, setIsSavingOwner] = useState(false);
  const [localOwner, setLocalOwner] = useState<Owner | null | undefined>(undefined);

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

  // 카테고리 변경 핸들러 (없으면 생성, 있으면 수정)
  const handleCategorySelect = async (newCategory: string) => {
    if (newCategory === currentCategory) {
      setIsCategoryDropdownOpen(false);
      return;
    }

    const pattern = categoryMapping?.pattern || merchantMapping?.original_pattern || merchantMapping?.preferred_name;
    if (!pattern) { setIsCategoryDropdownOpen(false); return; }

    setIsSavingCategory(true);
    setLocalCategory(newCategory);
    setIsCategoryDropdownOpen(false);

    try {
      let res: Response;
      if (categoryMapping) {
        res = await fetch('/api/mappings', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'category', id: categoryMapping.id, category: newCategory, owner }),
        });
      } else {
        // merchant 탭에서 카테고리 없는 경우 → 신규 생성
        res = await fetch('/api/mappings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ merchantName: pattern, category: newCategory, owner: displayOwner }),
        });
      }

      const data = await res.json();
      if (!data.success) {
        setLocalCategory(null);
        alert(`카테고리 변경 실패: ${data.error}`);
        return;
      }

      const id = categoryMapping?.id || data.data?.id || '';
      onCategoryChange?.(id, newCategory);
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      window.dispatchEvent(new CustomEvent('mapping-changed'));
    } catch {
      setLocalCategory(null);
      alert('카테고리 변경 중 오류가 발생했습니다.');
    } finally {
      setIsSavingCategory(false);
    }
  };

  // 이용처명 편집 시작
  const handleStartEditMerchant = () => {
    setMerchantEditValue(merchantMapping?.preferred_name || '');
    setIsEditingMerchant(true);
    setTimeout(() => merchantInputRef.current?.focus(), 50);
  };

  // 이용처명 저장 (없으면 생성, 있으면 수정)
  const handleSaveMerchant = async () => {
    if (!merchantEditValue.trim()) return;
    const pattern = merchantMapping?.original_pattern || categoryMapping?.pattern;
    if (!pattern) return;

    // 변경 없으면 닫기만
    if (merchantMapping && merchantEditValue.trim() === merchantMapping.preferred_name) {
      setIsEditingMerchant(false);
      return;
    }

    setIsSavingMerchant(true);
    try {
      let res: Response;
      if (merchantMapping) {
        // 기존 매핑 수정
        res = await fetch('/api/mappings', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'merchant', id: merchantMapping.id, preferredName: merchantEditValue.trim() }),
        });
      } else {
        // 신규 생성
        res = await fetch('/api/mappings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'merchant',
            originalPattern: pattern,
            preferredName: merchantEditValue.trim(),
            owner: displayOwner,
          }),
        });
      }
      const data = await res.json();
      if (!data.success) { alert(`이용처명 변경 실패: ${data.error}`); return; }
      const id = merchantMapping?.id || data.data?.id || '';
      onMerchantNameChange?.(id, merchantEditValue.trim());
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      window.dispatchEvent(new CustomEvent('mapping-changed'));
      setIsEditingMerchant(false);
    } catch {
      alert('이용처명 변경 중 오류가 발생했습니다.');
    } finally {
      setIsSavingMerchant(false);
    }
  };

  // owner 변경
  const handleOwnerChange = async (newOwner: Owner | null) => {
    const targetMapping = categoryMapping || merchantMapping;
    const type = categoryMapping ? 'category' : 'merchant';
    if (!targetMapping) return;

    const currentOwner = localOwner !== undefined ? localOwner : targetMapping.owner;
    if (currentOwner === newOwner) return;

    setIsSavingOwner(true);
    setLocalOwner(newOwner);
    try {
      const res = await fetch('/api/mappings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, id: targetMapping.id, newOwner }),
      });
      const data = await res.json();
      if (!data.success) {
        setLocalOwner(undefined);
        alert(`소유자 변경 실패: ${data.error}`);
        return;
      }
      onOwnerChange?.(type, targetMapping.id, newOwner);
    } catch {
      setLocalOwner(undefined);
      alert('소유자 변경 중 오류가 발생했습니다.');
    } finally {
      setIsSavingOwner(false);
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
  const currentPreferredName = merchantEditValue && isEditingMerchant
    ? merchantEditValue
    : merchantMapping?.preferred_name;
  const hasMerchantChange = merchantMapping && merchantMapping.original_pattern !== currentPreferredName;

  // 원본 이용처명
  const originalMerchantName = merchantMapping?.original_pattern || categoryMapping?.pattern || '-';

  // 현재 owner (로컬 변경 반영)
  const displayOwner = localOwner !== undefined ? localOwner
    : (categoryMapping?.owner ?? merchantMapping?.owner ?? null) as Owner | null;

  // owner 선택지: couple 모드면 Terry/Lynn/공통, single이면 표시 안 함
  const ownerOptions: { value: Owner | null; label: string }[] = [
    { value: 'husband', label: OWNER_NAMES.husband },
    { value: 'wife', label: OWNER_NAMES.wife },
    { value: null, label: '공통' },
  ];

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
            {isEditingMerchant ? (
              <div className="flex items-center gap-1 flex-1 justify-end">
                <input
                  ref={merchantInputRef}
                  value={merchantEditValue}
                  onChange={e => setMerchantEditValue(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleSaveMerchant(); if (e.key === 'Escape') setIsEditingMerchant(false); }}
                  className="text-sm text-right border border-brand-primary/40 rounded-lg px-2 py-0.5 w-28 focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
                />
                {isSavingMerchant ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400 shrink-0" />
                ) : (
                  <>
                    <button onClick={handleSaveMerchant} className="p-1 text-brand-primary hover:bg-brand-primary/10 rounded"><Check className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setIsEditingMerchant(false)} className="p-1 text-slate-400 hover:bg-slate-200 rounded"><X className="w-3.5 h-3.5" /></button>
                  </>
                )}
              </div>
            ) : (
              <button onClick={handleStartEditMerchant} className="flex items-center gap-1 group">
                <span className={`text-sm ${hasMerchantChange ? 'text-brand-primary font-medium' : 'text-slate-400'}`}>
                  {hasMerchantChange ? currentPreferredName : '변경 없음'}
                </span>
                <Pencil className="w-3 h-3 text-slate-300 group-hover:text-slate-500 transition-colors" />
              </button>
            )}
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
              <button
                onClick={() => setIsCategoryDropdownOpen(!isCategoryDropdownOpen)}
                disabled={isSavingCategory}
                className="inline-flex items-center gap-1 hover:opacity-80 transition-opacity disabled:opacity-50"
              >
                {currentCategory ? (
                  <Badge className={`${getBadgeColorClass(currentCategory)} text-xs`}>
                    {currentCategory}
                  </Badge>
                ) : (
                  <span className="text-sm text-slate-400">변경 없음</span>
                )}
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

        {/* Owner 선택 (couple 모드에서만 표시) */}
        {accountMode === 'couple' && (
          <div className="mt-3 pt-3 border-t border-slate-200">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 w-14 shrink-0">적용 범위</span>
              <div className="flex gap-1.5">
                {ownerOptions.map(({ value, label }) => {
                  const isSelected = displayOwner === value;
                  const colorClass = value !== null ? ownerTw[value].bg : 'bg-slate-600';
                  return (
                    <button
                      key={String(value)}
                      onClick={() => handleOwnerChange(value)}
                      disabled={isSavingOwner}
                      className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors disabled:opacity-50 ${
                        isSelected ? `${colorClass} text-white` : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
                {isSavingOwner && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400 self-center" />}
              </div>
            </div>
          </div>
        )}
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
