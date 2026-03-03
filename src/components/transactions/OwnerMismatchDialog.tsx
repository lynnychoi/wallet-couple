/**
 * Owner 불일치 경고 다이얼로그
 * 업로드 시 파일의 owner가 현재 계정과 다를 때 표시
 */

'use client';

import { AlertTriangle } from 'lucide-react';
import type { OwnerMismatchWarning } from '@/types';
import { OWNER_NAMES } from '@/lib/ingestion/constants';

export type OwnerMismatchDecision = 'confirm' | 'switch' | 'cancel';

interface OwnerMismatchDialogProps {
  open: boolean;
  warning: OwnerMismatchWarning;
  onDecision: (decision: OwnerMismatchDecision) => void;
}

export function OwnerMismatchDialog({
  open,
  warning,
  onDecision,
}: OwnerMismatchDialogProps) {
  if (!open) return null;

  const detectedName = OWNER_NAMES[warning.detectedOwner];
  const currentName = OWNER_NAMES[warning.currentOwner];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-[calc(100%-2rem)] max-w-sm bg-white rounded-2xl p-5 shadow-xl">
        {/* 경고 아이콘 */}
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            계정 불일치 감지
          </h3>
        </div>

        {/* 설명 */}
        <div className="space-y-2 mb-5 text-sm text-slate-600">
          <p>
            이 파일은 <b className="text-slate-900">{detectedName}</b>의{' '}
            <b className="text-slate-900">{warning.sourceType}</b>로 보입니다.
          </p>
          <p>
            현재 <b className="text-slate-900">{currentName}</b> 계정으로 업로드하려 합니다.
          </p>
          {warning.identifierDisplay && (
            <p className="text-xs text-slate-400 font-mono">
              식별자: {warning.identifierDisplay}
            </p>
          )}
        </div>

        {/* 버튼 */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onDecision('switch')}
            className="w-full py-2.5 text-sm font-medium text-white bg-brand-primary rounded-xl hover:bg-brand-primary-hover"
          >
            {detectedName} 계정으로 전환
          </button>
          <button
            type="button"
            onClick={() => onDecision('confirm')}
            className="w-full py-2.5 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200"
          >
            이대로 업로드
          </button>
          <button
            type="button"
            onClick={() => onDecision('cancel')}
            className="w-full py-2 text-sm text-slate-400 hover:text-slate-600"
          >
            취소
          </button>
        </div>
      </div>
    </div>
  );
}
