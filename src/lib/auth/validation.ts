/**
 * PIN 유효성 검사 유틸리티
 */

import { CORRECT_PIN } from './constants';

/**
 * PIN 유효성 검사
 * 4자리 숫자인지, 올바른 PIN인지 확인
 * @param pin 검증할 PIN 문자열
 * @returns PIN이 유효하면 true, 그렇지 않으면 false
 */
export function validatePin(pin: string): boolean {
  // 빈 문자열 체크
  if (!pin) return false;

  // 길이 체크 (정확히 4자리)
  if (pin.length !== 4) return false;

  // 숫자만 포함하는지 체크
  if (!/^\d{4}$/.test(pin)) return false;

  // 환경변수에서 로드한 올바른 PIN과 비교
  // 환경변수가 설정되지 않은 경우 (CORRECT_PIN이 빈 문자열) false 반환
  if (!CORRECT_PIN) {
    console.error('NEXT_PUBLIC_PIN environment variable is not set');
    return false;
  }

  return pin === CORRECT_PIN;
}

/**
 * PIN 포맷 검사 (유효성 검사 없이 형식만 확인)
 * UI에서 입력 중 형식 오류를 미리 표시할 때 사용
 * @param pin 검사할 PIN 문자열
 * @returns 형식이 올바르면 true
 */
export function isPinFormatValid(pin: string): boolean {
  // 4자리 숫자 형식인지만 확인 (실제 PIN 값은 비교하지 않음)
  return /^\d{4}$/.test(pin);
}
