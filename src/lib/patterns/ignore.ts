/**
 * 무시 패턴 유틸리티
 *
 * 업로드 시 특정 패턴의 거래를 자동으로 필터링하는 기능
 */

import { supabase } from '@/lib/supabase/client';
import type { ParsedTransaction, IgnorePattern } from '@/types';

/**
 * 무시 패턴과 거래 매칭
 */
export function matchIgnorePattern(
  transaction: ParsedTransaction,
  pattern: IgnorePattern
): boolean {
  const { pattern: patternStr, pattern_type } = pattern;

  switch (pattern_type) {
    case 'amount': {
      // 예: '<5000', '>100000', '=10000'
      const match = patternStr.match(/^([<>=])(\d+)$/);
      if (!match) return false;
      const [, operator, amount] = match;
      const txAmount = transaction.amount;

      switch (operator) {
        case '<': return txAmount < Number(amount);
        case '>': return txAmount > Number(amount);
        case '=': return txAmount === Number(amount);
        default: return false;
      }
    }

    case 'text':
    case 'merchant': {
      // 와일드카드 패턴 매칭 (기존 로직 재사용)
      const text = transaction.merchant.trim().toLowerCase();
      const normalizedPattern = patternStr.trim().toLowerCase();

      if (!normalizedPattern.includes('*')) {
        return text === normalizedPattern;
      }

      const regexPattern = normalizedPattern
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*');
      const regex = new RegExp(`^${regexPattern}$`);
      return regex.test(text);
    }

    default:
      return false;
  }
}

/**
 * 무시 패턴 조회 (캐시 포함)
 */
let cachedPatterns: IgnorePattern[] = [];
let cacheTime: number = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5분

export async function getIgnorePatterns(
  owner?: string | null
): Promise<IgnorePattern[]> {
  // 캐시 확인
  if (cachedPatterns.length > 0 && Date.now() - cacheTime < CACHE_TTL) {
    return cachedPatterns;
  }

  let query = supabase
    .from('ignore_patterns')
    .select('*')
    .order('created_at', { ascending: false });

  // owner 필터 (NULL 포함)
  if (owner) {
    query = query.or(`owner.is.null,owner.eq.${owner}`);
  } else {
    query = query.is('owner', null);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Failed to fetch ignore patterns:', error);
    return [];
  }

  cachedPatterns = data || [];
  cacheTime = Date.now();
  return cachedPatterns;
}

/**
 * 무시 패턴 캐시 무효화
 */
export function clearIgnorePatternsCache(): void {
  cachedPatterns = [];
  cacheTime = 0;
}

/**
 * 거래 필터링 (무시 패턴 적용)
 */
export async function filterTransactionsByIgnorePatterns(
  transactions: ParsedTransaction[],
  owner?: string | null
): Promise<{ filtered: ParsedTransaction[]; ignored: ParsedTransaction[] }> {
  const patterns = await getIgnorePatterns(owner);

  const filtered: ParsedTransaction[] = [];
  const ignored: ParsedTransaction[] = [];

  for (const tx of transactions) {
    let shouldIgnore = false;

    for (const pattern of patterns) {
      if (matchIgnorePattern(tx, pattern)) {
        shouldIgnore = true;

        // match_count 증가 (비동기, 실패해도 무시)
        (async () => {
          try {
            await supabase
              .from('ignore_patterns')
              .update({ match_count: pattern.match_count + 1 })
              .eq('id', pattern.id);
            // 성공 시 캐시 무효화
            clearIgnorePatternsCache();
          } catch {
            // 실패 무시
          }
        })();

        break;
      }
    }

    if (shouldIgnore) {
      ignored.push(tx);
    } else {
      filtered.push(tx);
    }
  }

  return { filtered, ignored };
}
