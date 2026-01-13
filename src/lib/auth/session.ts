/**
 * 세션 관리 유틸리티
 * sessionStorage를 사용한 클라이언트 세션 관리
 */

import {
  AUTH_TOKEN_KEY,
  LAST_ACTIVITY_KEY,
  SESSION_TIMEOUT_MS,
} from './constants';

/**
 * 새 세션 생성
 * 인증 토큰과 현재 시간을 sessionStorage에 저장
 */
export function setSession(): void {
  if (typeof window === 'undefined') return;

  sessionStorage.setItem(AUTH_TOKEN_KEY, 'authenticated');
  sessionStorage.setItem(LAST_ACTIVITY_KEY, Date.now().toString());
}

/**
 * 세션 삭제
 * sessionStorage에서 인증 관련 데이터 제거
 */
export function clearSession(): void {
  if (typeof window === 'undefined') return;

  sessionStorage.removeItem(AUTH_TOKEN_KEY);
  sessionStorage.removeItem(LAST_ACTIVITY_KEY);
}

/**
 * 세션 유효성 검사
 * 인증 토큰이 존재하고 마지막 활동 시간이 타임아웃 범위 내인지 확인
 * @returns 세션이 유효하면 true, 그렇지 않으면 false
 */
export function isSessionValid(): boolean {
  if (typeof window === 'undefined') return false;

  const token = sessionStorage.getItem(AUTH_TOKEN_KEY);
  const lastActivity = sessionStorage.getItem(LAST_ACTIVITY_KEY);

  // 토큰이나 활동 시간이 없으면 유효하지 않음
  if (!token || !lastActivity) return false;

  // 마지막 활동 이후 경과 시간 계산
  const timeSinceActivity = Date.now() - parseInt(lastActivity, 10);

  // 타임아웃 범위 내인지 확인
  return timeSinceActivity < SESSION_TIMEOUT_MS;
}

/**
 * 활동 시간 업데이트
 * 사용자 활동이 있을 때 마지막 활동 시간을 현재 시간으로 갱신
 */
export function updateActivity(): void {
  if (typeof window === 'undefined') return;

  // 인증된 상태일 때만 업데이트
  const token = sessionStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    sessionStorage.setItem(LAST_ACTIVITY_KEY, Date.now().toString());
  }
}

/**
 * 남은 세션 시간 계산 (밀리초)
 * 디버깅이나 UI 표시용
 * @returns 남은 시간(ms) 또는 null (세션 없음)
 */
export function getRemainingSessionTime(): number | null {
  if (typeof window === 'undefined') return null;

  const lastActivity = sessionStorage.getItem(LAST_ACTIVITY_KEY);
  if (!lastActivity) return null;

  const timeSinceActivity = Date.now() - parseInt(lastActivity, 10);
  const remaining = SESSION_TIMEOUT_MS - timeSinceActivity;

  return remaining > 0 ? remaining : 0;
}
