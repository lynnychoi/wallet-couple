/**
 * 비슷한 거래 내역 일괄 수정 모달
 * 카테고리 또는 이용처명 변경 시 비슷한 거래를 일괄 수정
 * TransactionBulkActionModal 공통 컴포넌트 사용
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { Sparkles } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { getBadgeColorClass } from '@/constants/colors';
import type { Transaction, Category, MappingScope } from '@/types';
import { TransactionBulkActionModal } from './TransactionBulkActionModal';

// 변경 타입: 카테고리, 이용처명, 또는 둘 다
type ChangeType = 'category' | 'merchant' | 'both';

interface SimilarTransactionsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  originalTransaction: Transaction | null;
  modalId?: string;
  // 카테고리 변경
  newCategory?: Category | null;
  // 이용처명 변경
  newMerchantName?: string | null;
  onBulkUpdated?: () => void;
  // EditModal에서 전달된 초기 체크박스 상태
  initialSaveMapping?: boolean;
  // 나만/공통 여부 (similar 조회 범위 결정)
  mappingScope?: MappingScope;
}

export function SimilarTransactionsModal({
  open,
  onOpenChange,
  originalTransaction,
  modalId = 'similar-transactions-modal',
  newCategory,
  newMerchantName,
  onBulkUpdated,
  initialSaveMapping = true,
  mappingScope = 'personal',
}: SimilarTransactionsModalProps) {
  const queryClient = useQueryClient();
  const [similarTransactions, setSimilarTransactions] = useState<Transaction[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [pattern, setPattern] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [saveMapping, setSaveMapping] = useState(true);

  // 변경 타입 결정
  const hasMerchantChange = !!newMerchantName;
  const hasCategoryChange = !!newCategory;
  const changeType: ChangeType = hasMerchantChange && hasCategoryChange
    ? 'both'
    : hasMerchantChange
      ? 'merchant'
      : 'category';
  const hasValidChange = hasMerchantChange || hasCategoryChange;

  // 비슷한 거래 조회
  useEffect(() => {
    if (!open || !originalTransaction || !hasValidChange) {
      setSimilarTransactions([]);
      setSelectedIds(new Set());
      setPattern('');
      setResult(null);
      setIsCompleted(false);
      setSaveMapping(initialSaveMapping);
      return;
    }

    const fetchSimilar = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          merchant: originalTransaction.merchant_name,
          exclude_id: originalTransaction.id,
          transaction_type: originalTransaction.transaction_type,
          // 공통이면 전체 owner 검색, 나만이면 해당 owner만
          ...(mappingScope !== 'shared' && { owner: originalTransaction.owner }),
        });

        const res = await fetch(`/api/transactions/similar?${params}`);
        const data = await res.json();

        if (data.success && data.data.length > 0) {
          setSimilarTransactions(data.data);
          setSelectedIds(new Set(data.data.map((t: Transaction) => t.id)));
          setPattern(data.pattern);
        } else {
          onOpenChange(false);
        }
      } catch {
        onOpenChange(false);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSimilar();
  }, [open, originalTransaction, hasValidChange, changeType, newCategory, newMerchantName, onOpenChange, initialSaveMapping]);

  // 항목 제거
  const handleRemoveItem = useCallback((id: string) => {
    setSimilarTransactions((prev) => prev.filter((t) => t.id !== id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  // 그룹 제거
  const handleRemoveGroup = useCallback((merchantName: string) => {
    setSimilarTransactions(prev => prev.filter(t => t.merchant_name !== merchantName));
    setSelectedIds(prev => {
      const next = new Set(prev);
      similarTransactions
        .filter(t => t.merchant_name === merchantName)
        .forEach(t => next.delete(t.id));
      return next;
    });
  }, [similarTransactions]);

  // 일괄 수정 (0건이면 건너뛰기와 동일)
  const handleBulkUpdate = useCallback(async () => {
    if (selectedIds.size === 0) {
      onOpenChange(false);
      return;
    }

    setIsUpdating(true);
    try {
      // 매핑 저장은 단건 수정 API(PATCH /api/transactions/[id])에서 이미 처리됨
      // 여기서는 비슷한 거래들의 데이터를 일괄 변경 + 기존 매핑에 히스토리 연결
      const body: Record<string, unknown> = {
        ids: Array.from(selectedIds),
        owner: originalTransaction?.owner,
        original_merchant: originalTransaction?.merchant_name,
      };

      // 카테고리 변경
      if (hasCategoryChange && newCategory) {
        body.category = newCategory;
      }

      // 이용처명 변경
      if (hasMerchantChange && newMerchantName) {
        body.merchant_name = newMerchantName;
      }

      const res = await fetch('/api/transactions/bulk', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (data.success) {
        setResult(`${data.updated}건 수정 완료`);
        setIsCompleted(true);
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['billing-comparison'] });
        onBulkUpdated?.();

        setTimeout(() => {
          onOpenChange(false);
        }, 1500);
      } else {
        setResult(`수정 실패: ${data.error}`);
      }
    } catch (error) {
      setResult(`오류: ${String(error)}`);
    } finally {
      setIsUpdating(false);
    }
  }, [selectedIds, hasCategoryChange, newCategory, hasMerchantChange, newMerchantName, originalTransaction?.owner, originalTransaction?.merchant_name, queryClient, onBulkUpdated, onOpenChange]);

  if (!originalTransaction || !hasValidChange) return null;

  // UI 표시용 변수
  const titleText = changeType === 'both'
    ? '비슷한 거래 발견'
    : changeType === 'merchant'
      ? '비슷한 이용처 발견'
      : '비슷한 거래 발견';

  const descriptionText = `"${pattern}" 패턴과 일치하는 ${similarTransactions.length}건을 수정할까요?`;

  // 타이틀 배지
  const titleBadges = (
    <>
      {hasMerchantChange && (
        <Badge className="bg-slate-100 text-slate-700 text-xs">
          {newMerchantName}
        </Badge>
      )}
      {hasCategoryChange && newCategory && (
        <Badge className={`${getBadgeColorClass(newCategory, originalTransaction.transaction_type)} text-xs`}>
          {newCategory}
        </Badge>
      )}
    </>
  );

  return (
    <TransactionBulkActionModal
      open={open}
      onOpenChange={onOpenChange}
      modalId={modalId}
      colorTheme="primary"

      // 헤더
      titleIcon={<Sparkles className="w-5 h-5" />}
      title={titleText}
      titleBadges={titleBadges}
      description={descriptionText}

      // 거래 목록
      transactions={similarTransactions}
      selectedIds={selectedIds}
      onSelectionChange={setSelectedIds}
      isLoading={isLoading}

      // 제거 기능
      showRemoveButton={true}
      onRemoveItem={handleRemoveItem}
      onRemoveGroup={handleRemoveGroup}

      // 하단 체크박스
      checkboxLabel="앞으로도 이 패턴은 자동으로 수정"
      checkboxChecked={saveMapping}
      onCheckboxChange={setSaveMapping}
      checkboxColor="primary"

      // 버튼
      cancelButtonText="건너뛰기"
      primaryButtonText={`${selectedIds.size}건 일괄 수정`}
      onPrimaryAction={handleBulkUpdate}
      isPending={isUpdating}
      isCompleted={isCompleted}
      completedText="수정 완료"
      pendingText="수정 중..."

      // 결과 메시지
      resultMessage={result}

      // owner 배지 항상 표시
      showOwnerBadge={true}
    />
  );
}
