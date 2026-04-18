/**
 * 업로드 결과 팝업 컴포넌트
 * 업로드된 거래 내역을 보여주고 클릭 시 EditModal로 편집
 * iOS 스타일 스와이프/롱프레스 삭제 지원
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatShortDate, formatNumber } from '@/lib/utils/format';
import { EditModal } from './EditModal';
import { SimilarTransactionsModal } from './SimilarTransactionsModal';
import { SwipeableRow } from './SwipeableRow';
import { getBadgeColorClass } from '@/constants/colors';
import { useDeleteTransaction } from '@/hooks/useTransactions';
import { useTransactionEditFlow } from '@/hooks/useTransactionEditFlow';
import { useModalBackHandler } from '@/hooks/useModalBackHandler';
import type { Transaction } from '@/types';
import { useQueryClient } from '@tanstack/react-query';

/** 현재 팝업 단계 */
type PopupPhase = 'expense' | 'income' | 'done';

interface UploadResultPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fileId: string | null;
  displayName?: string;
  sourceType?: string;
}

export function UploadResultPopup({
  open,
  onOpenChange,
  fileId,
  displayName,
  sourceType,
}: UploadResultPopupProps) {
  const queryClient = useQueryClient();
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // 2단계 팝업 관련 상태
  const [phase, setPhase] = useState<PopupPhase>('expense');

  // 확인 없이 닫기 시도 시 확인 다이얼로그
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  // "확인" 버튼을 눌렀는지 여부
  const confirmedRef = useRef(false);

  // 삭제 뮤테이션
  const { mutate: deleteTransaction } = useDeleteTransaction();

  // 확인 없이 닫으려 할 때 → 다이얼로그 표시
  const handleRequestClose = useCallback(() => {
    if (confirmedRef.current || !fileId || allTransactions.length === 0) {
      onOpenChange(false);
      return;
    }
    setShowCancelConfirm(true);
  }, [fileId, allTransactions.length, onOpenChange]);

  // 삭제 후 닫기
  const handleDeleteAndClose = useCallback(async () => {
    if (!fileId) return;
    setIsDeleting(true);
    try {
      await fetch(`/api/transactions/by-file/${fileId}`, { method: 'DELETE' });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    } finally {
      setIsDeleting(false);
      setShowCancelConfirm(false);
      confirmedRef.current = true;
      onOpenChange(false);
    }
  }, [fileId, queryClient, onOpenChange]);

  // 지출/소득 분리
  const expenseTransactions = allTransactions.filter(
    (t) => t.transaction_type !== 'income'
  );
  const incomeTransactions = allTransactions.filter(
    (t) => t.transaction_type === 'income'
  );

  // 실제 데이터 기반으로 2단계 팝업 여부 판단
  const isDualPhase = expenseTransactions.length > 0 && incomeTransactions.length > 0;

  // 현재 단계에서 보여줄 거래 목록
  const transactions = phase === 'income' ? incomeTransactions : expenseTransactions;

  // 현재 단계 제목
  const phaseTitle = isDualPhase
    ? phase === 'income'
      ? '업로드 내역 (소득)'
      : '업로드 내역 (지출)'
    : displayName || '업로드 내역';

  // 파일 ID로 거래 내역 조회 (재사용 가능한 함수)
  const fetchTransactions = useCallback(async (resetPhase = true) => {
    if (!fileId) return;

    setIsLoading(true);
    try {
      const response = await fetch(`/api/transactions/by-file/${fileId}`);
      if (response.ok) {
        const data = await response.json();
        setAllTransactions(data.data || []);
        if (resetPhase) {
          setPhase('expense'); // 새로 열릴 때 지출 단계부터 시작
        }
      }
    } catch (error) {
      console.error('거래 내역 조회 실패:', error);
    } finally {
      setIsLoading(false);
    }
  }, [fileId]);

  const editFlow = useTransactionEditFlow({
    openSimilarDelayMs: 50,
    modalIdBase: `upload-result-${fileId ?? 'unknown'}`,
    onEditClose: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      // 삭제 후 로컬 상태 반영을 위해 재조회 (필드 변경은 onFieldsChanged에서 처리)
      fetchTransactions(false);
    },
    onFieldsChanged: (transaction, changes) => {
      // 로컬 상태 즉시 업데이트 (Optimistic Update)
      setAllTransactions((prev) =>
        prev.map((t) => {
          if (t.id !== transaction.id) return t;
          const updated = { ...t };
          if (changes.merchant) updated.merchant_name = changes.merchant.new;
          if (changes.category) updated.category = changes.category.new;
          return updated;
        })
      );
    },
  });

  // 자식 모달이 열려있는지 체크 (열려있으면 뒤로가기로 닫지 않음)
  const isChildModalOpen = editFlow.isSubModalOpen;

  // 부모 팝업의 history state는 유지하되, 자식 모달이 열려있으면 back 핸들러만 비활성화
  // phase가 바뀌면 새로운 modalId를 사용하여 history state를 갱신
  useModalBackHandler({
    isOpen: open,
    onClose: handleRequestClose,
    modalId: `upload-result-popup-${phase}`, // phase별 다른 modalId
    disabled: isChildModalOpen, // 자식 모달이 열려있으면 back 핸들링 비활성화
  });

  // 팝업 열릴 때 데이터 조회 + confirmed 초기화
  useEffect(() => {
    if (!open || !fileId) {
      setAllTransactions([]);
      setPhase('expense'); // 팝업 닫힐 때 단계 초기화
      return;
    }

    confirmedRef.current = false;
    fetchTransactions(true);
  }, [open, fileId, fetchTransactions]);

  // 거래 항목 클릭 시 EditModal 열기
  const handleTransactionClick = (transaction: Transaction) => {
    editFlow.openEdit(transaction);
  };

  // 거래 삭제 (Optimistic Update)
  const handleDelete = (transaction: Transaction) => {
    // 먼저 로컬 상태에서 즉시 제거 (Optimistic Update)
    setAllTransactions((prev) => prev.filter((t) => t.id !== transaction.id));

    // 그 다음 API 호출
    deleteTransaction(transaction.id, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
      },
    });
  };

  const totalAmount = transactions.reduce((sum, t) => sum + t.amount, 0);

  return (
    <>
      <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleRequestClose(); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg mx-auto rounded-2xl max-h-[80vh] !flex !flex-col overflow-hidden p-0">
          <DialogHeader className="shrink-0 px-5 pt-5 pb-2">
            <DialogTitle className="text-lg font-bold tracking-tight text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className={`w-5 h-5 ${phase === 'income' ? 'text-blue-600' : 'text-green-600'}`} />
              {phaseTitle}
            </DialogTitle>
            <DialogDescription className="sr-only">
              업로드된 거래 내역을 확인하고 편집할 수 있습니다.
            </DialogDescription>
            {!isLoading && transactions.length > 0 && (
              <p className="text-sm text-slate-500">
                {transactions.length}건 · 총 {formatNumber(totalAmount)}원
                {isDualPhase && phase === 'expense' && incomeTransactions.length > 0 && (
                  <span className="ml-2 text-blue-500">(소득 {incomeTransactions.length}건 대기)</span>
                )}
              </p>
            )}
          </DialogHeader>

          <div className="flex-1 min-h-0 overflow-y-auto px-5">
            {isLoading ? (
              <div className="space-y-2 py-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-xl" />
                ))}
              </div>
            ) : transactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                <FileSpreadsheet className="w-12 h-12 mb-3 opacity-50" />
                <p className="text-sm">거래 내역이 없습니다</p>
              </div>
            ) : (
              <div className="space-y-1 py-2">
                {transactions.map((transaction) => (
                  <SwipeableRow
                    key={transaction.id}
                    onDelete={() => handleDelete(transaction)}
                    onClick={() => handleTransactionClick(transaction)}
                  >
                    <div className="flex items-center gap-2 p-3 cursor-pointer">
                      {/* 날짜 */}
                      <span className="text-xs text-slate-400 shrink-0 w-10">
                        {formatShortDate(transaction.transaction_date)}
                      </span>

                      {/* 이용처 */}
                      <span className="flex-1 text-sm text-slate-900 truncate font-medium">
                        {transaction.merchant_name}
                      </span>

                      {/* 카테고리 */}
                      <Badge
                        variant="secondary"
                        className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded-md font-medium ${getBadgeColorClass(transaction.category, transaction.transaction_type)}`}
                      >
                        {transaction.category}
                      </Badge>

                      {/* 금액 */}
                      <span className="text-sm font-bold tracking-tight text-slate-900 text-right shrink-0 w-16">
                        {formatNumber(transaction.amount)}
                      </span>
                    </div>
                  </SwipeableRow>
                ))}
              </div>
            )}
          </div>

          {/* 하단 안내 */}
          {!isLoading && transactions.length > 0 && (
            <p className="text-xs text-center text-slate-400 py-1.5 shrink-0">
              탭하여 편집 · 왼쪽으로 스와이프
            </p>
          )}

          {/* 하단 버튼 */}
          <div className="shrink-0 px-5 py-4 border-t border-slate-100">
            <button
              onClick={() => {
                // 2단계 팝업 로직
                if (isDualPhase && phase === 'expense' && incomeTransactions.length > 0) {
                  // 지출 단계 완료 → 소득 단계로
                  setPhase('income');
                } else {
                  // 소득 단계 완료 또는 단일 단계 → 확인 후 닫기
                  confirmedRef.current = true;
                  onOpenChange(false);
                }
              }}
              className={`w-full py-2.5 text-sm font-medium text-white rounded-xl transition-colors ${
                phase === 'income'
                  ? 'bg-blue-500 hover:bg-blue-600'
                  : 'bg-brand-primary hover:bg-brand-primary-hover'
              }`}
            >
              {isDualPhase && phase === 'expense' && incomeTransactions.length > 0
                ? '다음 (소득 내역)'
                : '확인'}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 업로드 취소 확인 다이얼로그 */}
      <Dialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm mx-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">업로드 취소</DialogTitle>
            <DialogDescription className="text-sm text-slate-500 mt-1">
              업로드한 내역 {allTransactions.length}건을 삭제할까요?
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2 mt-2">
            <button
              onClick={() => setShowCancelConfirm(false)}
              className="flex-1 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200"
            >
              계속 검토
            </button>
            <button
              onClick={handleDeleteAndClose}
              disabled={isDeleting}
              className="flex-1 py-2.5 text-sm font-medium text-white bg-red-500 rounded-xl hover:bg-red-600 disabled:opacity-50"
            >
              {isDeleting ? '삭제 중...' : '삭제하기'}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 편집 모달 */}
      <EditModal
        {...editFlow.editModalProps}
      />

      {/* 비슷한 거래 일괄 수정 모달 */}
      {editFlow.similarModalProps && (
        <SimilarTransactionsModal
          {...editFlow.similarModalProps}
          onBulkUpdated={() => fetchTransactions(false)}
        />
      )}
    </>
  );
}
