import { describe, it, expect } from 'vitest';
import { matchOwnerByName } from '@/lib/upload/ownerNameMatcher';

describe('matchOwnerByName', () => {
  it('husband 이름 + wife owner → 불일치', () => {
    const result = matchOwnerByName(['엄태웅'], 'wife');
    expect(result).toEqual({ detectedOwner: 'husband', matchedName: '엄태웅' });
  });

  it('wife 이름 + husband owner → 불일치', () => {
    const result = matchOwnerByName(['최유경'], 'husband');
    expect(result).toEqual({ detectedOwner: 'wife', matchedName: '최유경' });
  });

  it('husband 이름 + husband owner → 일치 (null)', () => {
    expect(matchOwnerByName(['엄태웅'], 'husband')).toBeNull();
  });

  it('wife 이름 + wife owner → 일치 (null)', () => {
    expect(matchOwnerByName(['최유경'], 'wife')).toBeNull();
  });

  it('빈 이름 목록 → null', () => {
    expect(matchOwnerByName([], 'husband')).toBeNull();
  });

  it('알 수 없는 이름 → null', () => {
    expect(matchOwnerByName(['홍길동'], 'husband')).toBeNull();
  });

  it('대소문자 무시 ("terry" vs "Terry")', () => {
    const result = matchOwnerByName(['terry'], 'wife');
    expect(result).toEqual({ detectedOwner: 'husband', matchedName: 'terry' });
  });

  it('공백 포함 ("엄 태 웅") → 감지', () => {
    const result = matchOwnerByName(['엄 태 웅'], 'wife');
    expect(result).toEqual({ detectedOwner: 'husband', matchedName: '엄 태 웅' });
  });

  it('solo owner → null', () => {
    expect(matchOwnerByName(['엄태웅'], 'solo')).toBeNull();
  });

  it('영문 이름 불일치 ("Lynn" + husband owner)', () => {
    const result = matchOwnerByName(['Lynn'], 'husband');
    expect(result).toEqual({ detectedOwner: 'wife', matchedName: 'Lynn' });
  });
});
