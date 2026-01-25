/**
 * 임계값 변경 확인 다이얼로그
 * 삭제/복원 대상 건수를 미리보기하고 확인받는 모달
 */

'use client';

import { AlertTriangle, Loader2, Trash2, RotateCcw } from 'lucide-react';
import { formatNumber } from '@/lib/utils/format';
import type { ThresholdActionPreview } from '@/types';

interface ThresholdConfirmDialogProps {
  /** 다이얼로그 열림 여부 */
  open: boolean;
  /** 다이얼로그 닫기 */
  onClose: () => void;
  /** 확인 버튼 클릭 */
  onConfirm: () => void;
  /** 로딩 상태 */
  isLoading?: boolean;
  /** 삭제 모드인지 복원 모드인지 */
  mode: 'delete' | 'restore';
  /** 미리보기 결과 */
  preview: ThresholdActionPreview;
  /** 새 소득 임계값 */
  newIncomeThreshold: number;
  /** 새 지출 임계값 */
  newExpenseThreshold: number;
}

export function ThresholdConfirmDialog({
  open,
  onClose,
  onConfirm,
  isLoading,
  mode,
  preview,
  newIncomeThreshold,
  newExpenseThreshold,
}: ThresholdConfirmDialogProps) {
  if (!open) return null;

  const isDelete = mode === 'delete';
  const Icon = isDelete ? Trash2 : RotateCcw;
  const title = isDelete ? '거래 삭제 확인' : '거래 복원 확인';
  const description = isDelete
    ? '다음 거래가 삭제됩니다'
    : '다음 거래가 복원됩니다';
  const buttonText = isDelete ? '삭제' : '복원';
  const buttonClass = isDelete
    ? 'bg-red-500 hover:bg-red-600'
    : 'bg-brand-primary hover:bg-brand-primary/90';

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-[85%] max-w-sm p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="flex items-center gap-3 mb-4">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
            isDelete ? 'bg-red-100' : 'bg-blue-100'
          }`}>
            {isDelete ? (
              <AlertTriangle className="w-5 h-5 text-red-500" />
            ) : (
              <Icon className="w-5 h-5 text-brand-primary" />
            )}
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500">{description}</p>
          </div>
        </div>

        {/* 임계값 정보 */}
        <div className="p-3 bg-slate-50 rounded-xl mb-3">
          <div className="flex justify-between text-sm mb-1">
            <span className="text-slate-500">소득 임계값</span>
            <span className="font-medium text-slate-900">
              {formatNumber(newIncomeThreshold)}원 미만
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">지출 임계값</span>
            <span className="font-medium text-slate-900">
              {formatNumber(newExpenseThreshold)}원 미만
            </span>
          </div>
        </div>

        {/* 영향받는 거래 수 */}
        <div className="p-3 bg-slate-50 rounded-xl mb-4">
          {preview.incomeCount > 0 && (
            <div className="flex justify-between text-sm mb-1">
              <span className="text-emerald-600">소득 거래</span>
              <span className="font-medium text-slate-900">{preview.incomeCount}건</span>
            </div>
          )}
          {preview.expenseCount > 0 && (
            <div className="flex justify-between text-sm mb-1">
              <span className="text-blue-600">지출 거래</span>
              <span className="font-medium text-slate-900">{preview.expenseCount}건</span>
            </div>
          )}
          <div className="flex justify-between text-sm pt-2 border-t border-slate-200 mt-2">
            <span className="font-medium text-slate-700">총 {isDelete ? '삭제' : '복원'} 대상</span>
            <span className="font-bold text-slate-900">{preview.totalCount}건</span>
          </div>
        </div>

        {/* 버튼 */}
        <div className="flex gap-2">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="flex-1 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 disabled:opacity-50"
          >
            취소
          </button>
          <button
            onClick={onConfirm}
            disabled={isLoading}
            className={`flex-1 py-2.5 text-sm font-medium text-white rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 ${buttonClass}`}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                처리 중...
              </>
            ) : (
              buttonText
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
