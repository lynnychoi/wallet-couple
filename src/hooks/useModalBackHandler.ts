/**
 * 모달 뒤로가기 핸들러 훅
 * 모달이 열렸을 때 뒤로가기 버튼으로 모달을 닫도록 처리
 */

'use client';

import { useEffect, useCallback, useRef } from 'react';

/**
 * 프로그래밍 방식 history.back() 호출 시 부모 모달의 popstate 핸들러가
 * 잘못 반응하는 것을 방지하기 위한 타임스탬프.
 * 자식 모달이 닫히면서 cleanup back()을 호출할 때 설정되며,
 * 유예 기간 동안 다른 모달의 popstate 핸들러가 무시함.
 */
let lastCleanupBackTime = 0;
const CLEANUP_GRACE_MS = 150;

interface UseModalBackHandlerOptions {
  /** 모달 열림 상태 */
  isOpen: boolean;
  /** 모달 닫기 함수 */
  onClose: () => void;
  /** 모달 고유 ID (여러 모달 구분용) */
  modalId: string;
  /** 핸들러 비활성화 (history state는 유지하되 back 처리는 하지 않음) */
  disabled?: boolean;
}

/**
 * 모달 뒤로가기 핸들러
 * - 모달이 열리면 history state를 push
 * - 뒤로가기 버튼 누르면 모달을 닫음 (페이지 이동 없음)
 * - modalId가 바뀌면 새로운 history state를 push (예: phase 변경)
 */
export function useModalBackHandler({
  isOpen,
  onClose,
  modalId,
  disabled = false,
}: UseModalBackHandlerOptions) {
  const isHandlingBack = useRef(false);
  const historyPushed = useRef(false);
  const currentModalId = useRef<string | null>(null);

  // 뒤로가기 이벤트 핸들러
  const handlePopState = useCallback(
    (event: PopStateEvent) => {
      // disabled 상태면 아무것도 하지 않음 (자식 모달이 처리)
      if (disabled) return;

      // 자식 모달의 cleanup back()에 의한 popstate는 무시
      if (Date.now() - lastCleanupBackTime < CLEANUP_GRACE_MS) return;

      // 이 모달의 state인지 확인
      const state = event.state as { modalId?: string } | null;

      // 모달이 열려있고, 뒤로가기로 인해 state가 사라졌으면 모달 닫기
      if (isOpen && historyPushed.current && state?.modalId !== modalId) {
        isHandlingBack.current = true;
        historyPushed.current = false;
        onClose();
      }
    },
    [isOpen, onClose, modalId, disabled]
  );

  useEffect(() => {
    if (isOpen) {
      // modalId가 바뀌었는지 확인 (예: phase 변경)
      const modalIdChanged = currentModalId.current !== null && currentModalId.current !== modalId;

      // 모달이 열리면 history state push
      // 또는 modalId가 바뀌면 새로운 history state push
      if (!historyPushed.current || modalIdChanged) {
        window.history.pushState({ modalId }, '', window.location.href);
        historyPushed.current = true;
        currentModalId.current = modalId;
      }

      // popstate 이벤트 리스너 등록
      window.addEventListener('popstate', handlePopState);

      return () => {
        window.removeEventListener('popstate', handlePopState);
      };
    } else {
      // 모달이 닫힐 때
      if (historyPushed.current && !isHandlingBack.current) {
        // 뒤로가기가 아닌 다른 방법으로 닫힌 경우 (X 버튼, 배경 클릭 등)
        // history를 정리 — 타임스탬프 기록으로 부모 모달 보호
        lastCleanupBackTime = Date.now();
        window.history.back();
      }
      historyPushed.current = false;
      isHandlingBack.current = false;
      currentModalId.current = null;
    }
  }, [isOpen, modalId, handlePopState]);
}
