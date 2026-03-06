/**
 * 전체 초기화 확인 다이얼로그
 * FileManagement와 SettingsDropdown에서 공유하여 사용
 */

'use client';

import { useCallback, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useResetAllData } from '@/hooks/useFiles';
import { useModalBackHandler } from '@/hooks/useModalBackHandler';
import { useAppContext } from '@/contexts/AppContext';
import { clearAllPasswords, clearPasswordsForOwner } from '@/lib/upload/passwordStorage';
import { OWNER_NAMES } from '@/lib/ingestion/constants';
import type { Owner } from '@/types';

interface ResetConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ResetConfirmDialog({ open, onOpenChange }: ResetConfirmDialogProps) {
  const { currentUser, accountMode } = useAppContext();

  // 사용자 커스텀 설정 유지 여부 (카테고리 매핑, 이용처명 매핑 등)
  const [preserveCustomizations, setPreserveCustomizations] = useState(true);
  // 다른 계정 데이터/설정 유지 여부 (couple 모드에서만 표시)
  const [preserveOtherOwner, setPreserveOtherOwner] = useState(false);
  // 에러 상태
  const [error, setError] = useState<string | null>(null);
  const { mutate: resetAll, isPending: isResetting } = useResetAllData();

  // 현재 사용자의 반대 owner 계산
  const otherOwner: Owner | undefined =
    accountMode === 'couple'
      ? currentUser === 'husband'
        ? 'wife'
        : 'husband'
      : undefined;

  const handleClose = useCallback(() => {
    onOpenChange(false);
    setError(null);
  }, [onOpenChange]);

  useModalBackHandler({
    isOpen: open,
    onClose: handleClose,
    modalId: 'reset-confirm-dialog',
  });

  const handleResetConfirm = () => {
    setError(null);
    resetAll(
      {
        preserveCustomizations,
        preserveOwner: preserveOtherOwner ? otherOwner : undefined,
      },
      {
        onSuccess: () => {
          // 비밀번호는 항상 삭제 (캐시된 자격증명이므로 설정 유지와 무관)
          if (preserveOtherOwner && otherOwner) {
            clearPasswordsForOwner(currentUser);
          } else {
            clearAllPasswords();
          }
          onOpenChange(false);
          setPreserveCustomizations(true); // 초기화 후 기본값으로 복원
          setPreserveOtherOwner(false);
          setError(null);
        },
        onError: (err) => {
          setError(err instanceof Error ? err.message : '초기화에 실패했습니다.');
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-sm mx-auto rounded-2xl">
        <DialogTitle className="sr-only">전체 초기화 확인</DialogTitle>
        <DialogDescription className="sr-only">
          모든 거래와 업로드 파일을 삭제하고 초기 상태로 되돌립니다.
        </DialogDescription>
        <div className="flex flex-col items-center text-center pt-4">
          <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mb-4">
            <AlertTriangle className="w-8 h-8 text-red-500" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">
            전체 초기화
          </h3>
          <p className="text-sm text-slate-500 mb-4">
            모든 거래/파일이<span className="text-red-500 font-medium"> 영구 삭제</span>되며 복구할 수 없습니다.
          </p>

          {/* 옵션 체크박스들 */}
          <div className="flex flex-col gap-3 mb-6 self-start px-2">
            {/* 사용자 설정 유지 체크박스 */}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={preserveCustomizations}
                onChange={(e) => setPreserveCustomizations(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-brand-primary focus:ring-brand-primary"
              />
              <span className="text-sm text-slate-600">
                사용자 설정 유지 (이용처/카테고리 매핑 등)
              </span>
            </label>

            {/* 다른 계정 데이터 유지 체크박스 (couple 모드에서만) */}
            {accountMode === 'couple' && otherOwner && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preserveOtherOwner}
                  onChange={(e) => setPreserveOtherOwner(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-brand-primary focus:ring-brand-primary"
                />
                <span className="text-sm text-slate-600">
                  {OWNER_NAMES[otherOwner]} 데이터/설정 유지 ({OWNER_NAMES[currentUser]} 데이터만 삭제)
                </span>
              </label>
            )}
          </div>

          {/* 에러 메시지 */}
          {error && (
            <p className="text-sm text-red-500 mb-4 w-full text-left px-2">
              {error}
            </p>
          )}

          <div className="flex gap-3 w-full">
            <button
              onClick={handleClose}
              disabled={isResetting}
              className="flex-1 py-3 text-sm font-medium text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors"
            >
              취소
            </button>
            <button
              onClick={handleResetConfirm}
              disabled={isResetting}
              className="flex-1 py-3 text-sm font-medium text-white bg-red-500 rounded-xl hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isResetting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  초기화 중...
                </>
              ) : (
                '초기화'
              )}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
