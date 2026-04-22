/**
 * 거래 일괄 작업 공통 모달 컴포넌트
 * 삭제 확인 모달과 유사 거래 수정 모달의 공통 구조
 */

'use client';

import { useState, useCallback, useMemo, ReactNode } from 'react';
import { X, Check, Loader2, ChevronDown, ChevronRight } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import type { Transaction } from '@/types';
import { formatCurrency, formatShortDate } from '@/lib/utils/format';
import { useModalBackHandler } from '@/hooks/useModalBackHandler';
import { ownerTw } from '@/constants/colors';
import { OWNER_NAMES } from '@/lib/ingestion/constants';

// 색상 테마 정의
export type ColorTheme = 'destructive' | 'primary';

const THEME_COLORS = {
  destructive: {
    title: 'text-red-600',
    selected: 'bg-red-50',
    checkbox: 'bg-red-500 border-red-500',
    checkboxHover: 'hover:border-red-500',
    groupSelected: 'bg-red-100',
    groupPartial: 'bg-red-50',
    groupCheckboxPartial: 'bg-red-200 border-red-500',
    primaryButton: 'bg-red-500 hover:bg-red-600',
  },
  primary: {
    title: 'text-brand-primary',
    selected: 'bg-blue-50',
    checkbox: 'bg-brand-primary border-brand-primary',
    checkboxHover: 'hover:border-brand-primary',
    groupSelected: 'bg-blue-100',
    groupPartial: 'bg-blue-50',
    groupCheckboxPartial: 'bg-blue-200 border-brand-primary',
    primaryButton: 'bg-brand-primary hover:bg-brand-primary-hover',
  },
};

export interface TransactionBulkActionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modalId?: string;

  // 헤더
  titleIcon: ReactNode;
  title: string;
  titleBadges?: ReactNode;
  description: string;

  // 거래 목록
  transactions: Transaction[];
  selectedIds: Set<string>;
  onSelectionChange: (ids: Set<string>) => void;
  isLoading?: boolean;

  // 제거 기능 (선택적)
  showRemoveButton?: boolean;
  onRemoveItem?: (id: string) => void;
  onRemoveGroup?: (merchantName: string) => void;

  // 하단 체크박스
  checkboxIcon?: ReactNode;
  checkboxLabel: string;
  checkboxDescription?: string;
  checkboxChecked: boolean;
  onCheckboxChange: (checked: boolean) => void;
  /** 체크박스 색상: amber (삭제용 무시패턴), primary (수정용 매핑저장) */
  checkboxColor?: 'amber' | 'primary';

  // 버튼
  cancelButtonText?: string;
  primaryButtonText: string;
  onPrimaryAction: () => void;
  isPending?: boolean;
  isCompleted?: boolean;
  completedText?: string;
  pendingText?: string;

  // 결과 메시지 (선택적)
  resultMessage?: string | null;

  // owner 배지 표시 여부
  showOwnerBadge?: boolean;

  // 테마
  colorTheme: ColorTheme;
}

export function TransactionBulkActionModal({
  open,
  onOpenChange,
  modalId = 'transaction-bulk-action-modal',

  // 헤더
  titleIcon,
  title,
  titleBadges,
  description,

  // 거래 목록
  transactions,
  selectedIds,
  onSelectionChange,
  isLoading = false,

  // 제거 기능
  showRemoveButton = false,
  onRemoveItem,
  onRemoveGroup,

  // 하단 체크박스
  checkboxIcon,
  checkboxLabel,
  checkboxDescription,
  checkboxChecked,
  onCheckboxChange,
  checkboxColor = 'primary',

  // 버튼
  cancelButtonText = '취소',
  primaryButtonText,
  onPrimaryAction,
  isPending = false,
  isCompleted = false,
  completedText,
  pendingText,

  // 결과 메시지
  resultMessage,

  // owner 배지
  showOwnerBadge = false,

  // 테마
  colorTheme,
}: TransactionBulkActionModalProps) {
  const handleClose = useCallback(() => onOpenChange(false), [onOpenChange]);
  useModalBackHandler({
    isOpen: open,
    onClose: handleClose,
    modalId,
  });

  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const colors = THEME_COLORS[colorTheme];

  // 선택 토글
  const toggleSelection = useCallback((id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    onSelectionChange(next);
  }, [selectedIds, onSelectionChange]);

  // 전체 선택/해제
  const toggleAll = useCallback(() => {
    if (selectedIds.size === transactions.length) {
      onSelectionChange(new Set());
    } else {
      onSelectionChange(new Set(transactions.map((t) => t.id)));
    }
  }, [selectedIds.size, transactions, onSelectionChange]);

  // 거래를 merchant_name별로 그룹화
  const groupedTransactions = useMemo(() => {
    const groups = new Map<string, Transaction[]>();
    for (const tx of transactions) {
      const key = tx.merchant_name;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(tx);
    }
    return Array.from(groups.entries());
  }, [transactions]);

  // 그룹 선택/해제
  const toggleGroup = useCallback((merchantName: string) => {
    const groupTxs = transactions.filter(t => t.merchant_name === merchantName);
    const groupIds = groupTxs.map(t => t.id);
    const allSelected = groupIds.every(id => selectedIds.has(id));

    const next = new Set(selectedIds);
    if (allSelected) {
      groupIds.forEach(id => next.delete(id));
    } else {
      groupIds.forEach(id => next.add(id));
    }
    onSelectionChange(next);
  }, [transactions, selectedIds, onSelectionChange]);

  // 그룹 접기/펼치기
  const toggleCollapse = useCallback((merchantName: string) => {
    setCollapsedGroups(prev => {
      const next = new Set(prev);
      if (next.has(merchantName)) {
        next.delete(merchantName);
      } else {
        next.add(merchantName);
      }
      return next;
    });
  }, []);

  // 체크박스 색상 클래스
  const checkboxColorClass = checkboxColor === 'amber'
    ? {
        checked: 'bg-amber-500 border-amber-500 text-white',
        unchecked: 'border-slate-300 hover:border-amber-500',
      }
    : {
        checked: 'bg-brand-primary border-brand-primary text-white',
        unchecked: 'border-slate-300 hover:border-brand-primary',
      };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className={`flex items-center gap-2 flex-wrap ${colors.title}`}>
            {titleIcon}
            {title}
            {titleBadges}
          </DialogTitle>
          <DialogDescription className="text-left">{description}</DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
          </div>
        ) : (
          <>
            {/* 거래 목록이 있을 때만 표시 */}
            {transactions.length > 0 && (
              <div className="flex flex-col flex-1 min-h-0">
                {/* 전체 선택 헤더 */}
                <div className="flex items-center justify-between px-1 py-1.5 text-xs">
                  <button
                    onClick={toggleAll}
                    className="text-brand-primary hover:text-brand-primary-hover"
                  >
                    {selectedIds.size === transactions.length ? '전체 해제' : '전체 선택'}
                  </button>
                  <span className="text-slate-500">
                    {selectedIds.size}건 선택
                  </span>
                </div>

                {/* 그룹화된 거래 목록 */}
                <div className="flex-1 overflow-y-auto min-h-0 -mx-6 px-6">
                  <div className="space-y-1.5 py-1">
                    {groupedTransactions.map(([merchantName, txs]) => {
                      const groupIds = txs.map(t => t.id);
                      const selectedCount = groupIds.filter(id => selectedIds.has(id)).length;
                      const allSelected = selectedCount === txs.length;
                      const someSelected = selectedCount > 0 && !allSelected;
                      const isCollapsed = collapsedGroups.has(merchantName);

                      return (
                        <div key={merchantName} className="rounded-lg overflow-hidden">
                          {/* 그룹 헤더 */}
                          <div
                            className={`flex items-center gap-2 px-2 py-1.5 transition-colors ${
                              allSelected ? colors.groupSelected : someSelected ? colors.groupPartial : 'bg-slate-100'
                            }`}
                          >
                            {/* 그룹 체크박스 */}
                            <button
                              onClick={() => toggleGroup(merchantName)}
                              className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                                allSelected
                                  ? `${colors.checkbox} text-white`
                                  : someSelected
                                    ? colors.groupCheckboxPartial
                                    : `border-slate-300 ${colors.checkboxHover}`
                              }`}
                            >
                              {(allSelected || someSelected) && <Check className="w-3 h-3" />}
                            </button>

                            {/* 접기/펼치기 버튼 */}
                            <button
                              onClick={() => toggleCollapse(merchantName)}
                              className="p-0.5 rounded hover:bg-slate-200 text-slate-500 shrink-0"
                            >
                              {isCollapsed ? (
                                <ChevronRight className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>

                            {/* 그룹 정보 */}
                            <button
                              onClick={() => toggleGroup(merchantName)}
                              className="flex-1 min-w-0 text-left"
                            >
                              <span className="text-sm font-medium text-slate-900 truncate block">
                                {merchantName}
                              </span>
                              <span className="text-xs text-slate-500">
                                {selectedCount}/{txs.length}건 선택
                              </span>
                            </button>

                            {/* 그룹 제거 버튼 */}
                            {showRemoveButton && onRemoveGroup && (
                              <button
                                onClick={() => onRemoveGroup(merchantName)}
                                className="p-1 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600 shrink-0"
                                aria-label={`그룹 제외: ${merchantName}`}
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          {/* 그룹 내 개별 항목 */}
                          {!isCollapsed && (
                            <div className="pl-8 bg-white">
                              {txs.map((tx) => {
                                const isSelected = selectedIds.has(tx.id);
                                return (
                                  <div
                                    key={tx.id}
                                    className={`flex items-center gap-2 px-1.5 py-1 rounded transition-colors ${
                                      isSelected ? colors.selected : 'hover:bg-slate-50'
                                    }`}
                                  >
                                    {/* 체크박스 */}
                                    <button
                                      onClick={() => toggleSelection(tx.id)}
                                      className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                                        isSelected
                                          ? `${colors.checkbox} text-white`
                                          : `border-slate-300 ${colors.checkboxHover}`
                                      }`}
                                    >
                                      {isSelected && <Check className="w-2.5 h-2.5" />}
                                    </button>

                                    {/* 거래 정보 */}
                                    <div className="flex-1 min-w-0 flex items-center gap-2">
                                      <span className="text-xs text-slate-500">
                                        {formatShortDate(tx.transaction_date)}
                                      </span>
                                      <span className="text-xs text-slate-700">
                                        {formatCurrency(tx.amount)}
                                      </span>
                                      {showOwnerBadge && (
                                        <span className={`text-xs px-1.5 py-0.5 rounded-full shrink-0 ${ownerTw[tx.owner].badge}`}>
                                          {OWNER_NAMES[tx.owner]}
                                        </span>
                                      )}
                                    </div>

                                    {/* 제거 버튼 */}
                                    {showRemoveButton && onRemoveItem && (
                                      <button
                                        onClick={() => onRemoveItem(tx.id)}
                                        className="p-0.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600 shrink-0"
                                        aria-label="항목 제외"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 결과 메시지 */}
            {resultMessage && (
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${
                  resultMessage.includes('실패') || resultMessage.includes('오류')
                    ? 'bg-red-50 text-red-700'
                    : 'bg-green-50 text-green-700'
                }`}
              >
                <Check className="w-4 h-4" />
                {resultMessage}
              </div>
            )}

            {/* 하단 체크박스 */}
            <label className="flex items-start gap-2 py-2 cursor-pointer select-none">
              <button
                type="button"
                role="checkbox"
                aria-checked={checkboxChecked}
                onClick={() => onCheckboxChange(!checkboxChecked)}
                className={`w-5 h-5 mt-0.5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                  checkboxChecked ? checkboxColorClass.checked : checkboxColorClass.unchecked
                }`}
              >
                {checkboxChecked && <Check className="w-3 h-3" />}
              </button>
              <div className="flex-1">
                <span className="text-sm text-slate-700 flex items-center gap-1.5">
                  {checkboxIcon}
                  {checkboxLabel}
                </span>
                {checkboxDescription && (
                  <p className="text-xs text-slate-500 mt-0.5">{checkboxDescription}</p>
                )}
              </div>
            </label>

            {/* 버튼 영역 */}
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => onOpenChange(false)}
                disabled={isPending || isCompleted}
                className={`flex-1 py-2.5 text-sm font-medium rounded-xl transition-colors ${
                  isCompleted
                    ? 'text-slate-400 bg-slate-100 cursor-not-allowed'
                    : 'text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-50'
                }`}
              >
                {cancelButtonText}
              </button>
              <button
                onClick={onPrimaryAction}
                disabled={isPending || isCompleted}
                className={`flex-1 py-2.5 text-sm font-medium text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 ${colors.primaryButton}`}
              >
                {isCompleted && completedText ? (
                  <>
                    <Check className="w-4 h-4" />
                    {completedText}
                  </>
                ) : isPending && pendingText ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {pendingText}
                  </>
                ) : (
                  primaryButtonText
                )}
              </button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
