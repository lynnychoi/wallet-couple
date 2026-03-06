/**
 * 비밀번호 저장/로드 유틸리티
 * Owner별로 분리 저장하여 couple 모드에서 교차 사용 방지
 *
 * 저장 포맷: { "husband:chak": "19900515", "wife:tossbank": "900515" }
 * 기존 포맷(owner prefix 없음)은 자동 제거됨
 */

import type { Owner } from '@/types';
import { getPasswordPattern } from './filePatterns';

const PASSWORD_STORAGE_KEY = 'wallet_card_passwords';

/** localStorage에서 비밀번호 맵 로드 (old format 자동 정리 포함) */
function getSavedPasswords(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const stored = localStorage.getItem(PASSWORD_STORAGE_KEY);
    if (!stored) return {};

    const parsed: Record<string, string> = JSON.parse(stored);

    // old-format 키(owner prefix 없음) 자동 제거
    let hasOldKeys = false;
    const cleaned: Record<string, string> = {};
    for (const key of Object.keys(parsed)) {
      if (key.includes(':')) {
        cleaned[key] = parsed[key];
      } else {
        hasOldKeys = true;
      }
    }

    if (hasOldKeys) {
      localStorage.setItem(PASSWORD_STORAGE_KEY, JSON.stringify(cleaned));
    }

    return cleaned;
  } catch {
    return {};
  }
}

/** 비밀번호 저장 (owner별 분리) */
export function savePassword(owner: Owner, pattern: string, password: string): void {
  if (typeof window === 'undefined') return;
  try {
    const passwords = getSavedPasswords();
    passwords[`${owner}:${pattern}`] = password;
    localStorage.setItem(PASSWORD_STORAGE_KEY, JSON.stringify(passwords));
  } catch {
    // 저장 실패 무시
  }
}

/** 파일에 대해 저장된 비밀번호 가져오기 (owner별) */
export function getSavedPasswordForFile(owner: Owner, fileName: string): string | null {
  const pattern = getPasswordPattern(fileName);
  if (!pattern) return null;
  const passwords = getSavedPasswords();
  return passwords[`${owner}:${pattern}`] || null;
}

/** 특정 owner의 비밀번호만 삭제 */
export function clearPasswordsForOwner(owner: Owner): void {
  if (typeof window === 'undefined') return;
  try {
    const passwords = getSavedPasswords();
    const prefix = `${owner}:`;
    const filtered: Record<string, string> = {};
    for (const key of Object.keys(passwords)) {
      if (!key.startsWith(prefix)) {
        filtered[key] = passwords[key];
      }
    }
    localStorage.setItem(PASSWORD_STORAGE_KEY, JSON.stringify(filtered));
  } catch {
    // 실패 무시
  }
}

/** 모든 비밀번호 삭제 */
export function clearAllPasswords(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(PASSWORD_STORAGE_KEY);
  } catch {
    // 실패 무시
  }
}
