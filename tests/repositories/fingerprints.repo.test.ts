/**
 * Fingerprints repository tests
 * hashIdentifier, maskIdentifier 유틸 함수 테스트
 */

import { describe, it, expect } from 'vitest';
import { hashIdentifier, maskIdentifier } from '@/lib/repositories/fingerprints.repo';

describe('hashIdentifier', () => {
  it('같은 마지막 4자리에 대해 같은 해시를 반환한다', async () => {
    const hash1 = await hashIdentifier('1234-5678-9012-3456');
    const hash2 = await hashIdentifier('0000-0000-0000-3456');
    expect(hash1).toBe(hash2);
  });

  it('다른 마지막 4자리에 대해 다른 해시를 반환한다', async () => {
    const hash1 = await hashIdentifier('1234-5678-9012-3456');
    const hash2 = await hashIdentifier('1234-5678-9012-7890');
    expect(hash1).not.toBe(hash2);
  });

  it('일관된 SHA-256 해시를 반환한다', async () => {
    const hash = await hashIdentifier('1234');
    expect(hash).toHaveLength(64); // SHA-256 hex string
  });

  it('숫자가 아닌 문자는 무시하고 마지막 4자리를 사용한다', async () => {
    const hash1 = await hashIdentifier('카드-1234');
    const hash2 = await hashIdentifier('1234');
    expect(hash1).toBe(hash2);
  });
});

describe('maskIdentifier', () => {
  it('숫자 식별자를 ****XXXX 형식으로 마스킹한다', () => {
    expect(maskIdentifier('1234567890123456')).toBe('****3456');
  });

  it('하이픈이 포함된 계좌번호도 처리한다', () => {
    expect(maskIdentifier('1000-1234-5678')).toBe('****5678');
  });

  it('짧은 문자열도 마스킹한다', () => {
    // 숫자가 없으므로 원본 뒤 4자: 'M포인트카드' → 마지막 4자 = '인트카드'
    expect(maskIdentifier('M포인트카드')).toBe('****인트카드');
  });

  it('숫자가 4자리 미만이면 원본 뒤 4자를 사용한다', () => {
    const result = maskIdentifier('AB12');
    expect(result).toBe('****AB12');
  });

  it('숫자만 있는 짧은 문자열도 처리한다', () => {
    expect(maskIdentifier('1234')).toBe('****1234');
  });
});
