/**
 * 이름 기반 Owner 불일치 감지
 * 파일에서 추출한 이름을 OWNER_NAME_ALIASES와 비교하여 owner 불일치를 감지
 */

import type { Owner } from '@/types';
import { OWNER_NAME_ALIASES } from '@/lib/ingestion/constants';

interface NameMismatchResult {
  detectedOwner: Owner;
  matchedName: string;
}

/** 이름 정규화: 공백 제거 + 소문자 변환 */
function normalizeName(name: string): string {
  return name.replace(/\s+/g, '').toLowerCase();
}

/**
 * 이름 목록에서 owner 불일치 감지
 * @returns 불일치 시 { detectedOwner, matchedName }, 일치/무관 시 null
 */
export function matchOwnerByName(
  names: string[],
  currentOwner: Owner,
): NameMismatchResult | null {
  if (currentOwner === 'solo' || names.length === 0) return null;

  for (const name of names) {
    const normalized = normalizeName(name);
    if (!normalized) continue;

    for (const [owner, aliases] of Object.entries(OWNER_NAME_ALIASES) as [Owner, readonly string[]][]) {
      if (owner === 'solo') continue;
      const matched = aliases.find(alias => normalizeName(alias) === normalized);
      if (matched && owner !== currentOwner) {
        return { detectedOwner: owner, matchedName: name.trim() };
      }
      // 이름이 현재 owner와 일치하면 불일치 아님 → 즉시 null
      if (matched && owner === currentOwner) {
        return null;
      }
    }
  }

  return null;
}
