/**
 * 삭제 확인 모달 컴포넌트
 * 유사 패턴 찾기 및 무시패턴 등록 기능 포함
 * TransactionBulkActionModal 공통 컴포넌트 사용
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { Trash2, Ban } from 'lucide-react';
import type { Transaction } from '@/types';
import { formatCurrency } from '@/lib/utils/format';
import { useDeleteTransaction, useBulkDeleteTransactions } from '@/hooks/useTransactions';
import { useAddIgnorePattern } from '@/hooks/useIgnorePatterns';
import { TransactionBulkActionModal } from './TransactionBulkActionModal';

interface DeleteConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: Transaction | null;
  modalId?: string;
  onDeleted?: () => void;
  /** 패턴 무시 체크박스 초기값 (부모에서 전달받음) */
  initialAddToIgnore?: boolean;
}

export function DeleteConfirmModal({
  open,
  onOpenChange,
  transaction,
  modalId = 'delete-confirm-modal',
  onDeleted,
  initialAddToIgnore = true,
}: DeleteConfirmModalProps) {
  const [similarTransactions, setSimilarTransactions] = useState<Transaction[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [pattern, setPattern] = useState('');
  const [addToIgnore, setAddToIgnore] = useState(initialAddToIgnore);

  const { mutate: deleteTransaction, isPending: isDeleting } = useDeleteTransaction();
  const { mutate: bulkDelete, isPending: isBulkDeleting } = useBulkDeleteTransactions();
  const { mutate: addIgnorePattern, isPending: isAddingPattern } = useAddIgnorePattern();

  const isPending = isDeleting || isBulkDeleting || isAddingPattern;

  // 유사 거래 조회
  useEffect(() => {
    if (!open || !transaction) {
      setSimilarTransactions([]);
      setSelectedIds(new Set());
      setPattern('');
      setAddToIgnore(initialAddToIgnore);
      return;
    }

    const fetchSimilar = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          merchant: transaction.merchant_name,
          exclude_id: transaction.id,
          transaction_type: transaction.transaction_type, // 지출은 지출끼리, 소득은 소득끼리
          owner: transaction.owner, // 같은 owner의 거래만
        });

        const res = await fetch(`/api/transactions/similar?${params}`);
        const data = await res.json();

        if (data.success && data.data.length > 0) {
          setSimilarTransactions(data.data);
          // 기본적으로 모두 선택
          setSelectedIds(new Set(data.data.map((t: Transaction) => t.id)));
          setPattern(data.pattern);
        }
      } catch {
        // 에러 시 무시
      } finally {
        setIsLoading(false);
      }
    };

    fetchSimilar();
  }, [open, transaction, initialAddToIgnore]);

  // 삭제 실행
  const handleDelete = useCallback(async () => {
    if (!transaction) return;

    const idsToDelete = [transaction.id, ...Array.from(selectedIds)];

    const executeDelete = () => {
      // 일괄 삭제 또는 단일 삭제
      if (idsToDelete.length > 1) {
        bulkDelete(idsToDelete, {
          onSuccess: () => {
            onDeleted?.();
            onOpenChange(false);
          },
          onError: (err) => {
            console.error('일괄 삭제 실패:', err);
          },
        });
      } else {
        deleteTransaction(transaction.id, {
          onSuccess: () => {
            onDeleted?.();
            onOpenChange(false);
          },
          onError: (err) => {
            console.error('삭제 실패:', err);
          },
        });
      }
    };

    // 무시패턴 등록 (완료 대기 후 삭제 실행)
    if (addToIgnore && pattern) {
      addIgnorePattern(
        {
          pattern: pattern,
          pattern_type: 'merchant',
          description: `${transaction.merchant_name} 삭제 시 등록`,
          owner: transaction.owner,
          affected_transaction_ids: idsToDelete,
        },
        {
          onSuccess: () => {
            executeDelete();
          },
          onError: (err) => {
            console.error('무시패턴 등록 실패:', err);
            // 무시패턴 등록 실패해도 삭제는 진행
            executeDelete();
          },
        }
      );
    } else {
      // 무시패턴 등록 없이 바로 삭제
      executeDelete();
    }
  }, [transaction, selectedIds, addToIgnore, pattern, addIgnorePattern, bulkDelete, deleteTransaction, onDeleted, onOpenChange]);

  if (!transaction) return null;

  const totalDeleteCount = 1 + selectedIds.size;
  const description = similarTransactions.length > 0
    ? `"${pattern}" 패턴과 일치하는 ${similarTransactions.length}건의 거래를 함께 삭제할까요?`
    : `${transaction.merchant_name} - ${formatCurrency(transaction.amount)}`;

  return (
    <TransactionBulkActionModal
      open={open}
      onOpenChange={onOpenChange}
      modalId={modalId}
      colorTheme="destructive"

      // 헤더
      titleIcon={<Trash2 className="w-5 h-5" />}
      title="거래 삭제"
      description={description}

      // 거래 목록
      transactions={similarTransactions}
      selectedIds={selectedIds}
      onSelectionChange={setSelectedIds}
      isLoading={isLoading}

      // 제거 기능 (삭제 모달에서는 숨김)
      showRemoveButton={false}

      // 하단 체크박스
      checkboxIcon={<Ban className="w-3.5 h-3.5 text-amber-500" />}
      checkboxLabel="앞으로 이 패턴 무시"
      checkboxDescription={pattern ? `"${pattern}" 패턴을 업로드 시 자동으로 제외합니다` : undefined}
      checkboxChecked={addToIgnore}
      onCheckboxChange={setAddToIgnore}
      checkboxColor="amber"

      // 버튼
      cancelButtonText="취소"
      primaryButtonText={`${totalDeleteCount}건 삭제`}
      onPrimaryAction={handleDelete}
      isPending={isPending}
      pendingText="삭제 중..."
    />
  );
}
