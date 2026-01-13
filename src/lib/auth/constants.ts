/**
 * 인증 시스템 상수
 * PIN 인증 및 세션 관리에 사용되는 상수 정의
 */

/**
 * 정확한 PIN 번호 (환경변수에서 로드)
 * 환경변수가 없으면 빈 문자열 (보안상 기본값 없음)
 */
export const CORRECT_PIN = process.env.NEXT_PUBLIC_PIN || '';

/**
 * 세션 타임아웃 시간 (밀리초)
 * 5분 = 300,000ms
 */
export const SESSION_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * sessionStorage 키: 인증 토큰
 */
export const AUTH_TOKEN_KEY = 'wallet_auth_token';

/**
 * sessionStorage 키: 마지막 활동 시간
 */
export const LAST_ACTIVITY_KEY = 'wallet_last_activity';

/**
 * localStorage 키: 계정 모드
 * 인증 후 'couple'로 설정됨
 */
export const ACCOUNT_MODE_KEY = 'wallet_account_mode';

/**
 * 활동 추적 이벤트 스로틀 시간 (밀리초)
 * 1초 = 1,000ms
 */
export const ACTIVITY_THROTTLE_MS = 1000;

/**
 * 세션 유효성 체크 주기 (밀리초)
 * 30초 = 30,000ms
 */
export const SESSION_CHECK_INTERVAL_MS = 30 * 1000;
