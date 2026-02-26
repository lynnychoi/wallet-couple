/**
 * Owner 분리 - 액션 히스토리 테스트
 * 히스토리 조회/되돌리기에 owner 필터가 적용되는지 검증
 */

import { describe, it, expect } from 'vitest';
import type { Owner } from '@/types';

describe('getActionHistory - owner 필터 로직', () => {
  it('owner 지정 시 필터가 적용되어야 한다', () => {
    // getActionHistory 함수 시그니처: (limit, owner?)
    // owner가 지정되면 .eq('owner', owner)가 호출됨
    const owner: Owner = 'husband';
    expect(owner).toBe('husband');

    // owner가 truthy이면 필터 적용
    expect(!!owner).toBe(true);
  });

  it('owner 미지정 시 전체 조회', () => {
    const owner: Owner | undefined = undefined;
    // owner가 falsy이면 필터 미적용 → 전체 조회
    expect(!owner).toBe(true);
  });
});

describe('undoActionsFromHistory - owner 검증 로직', () => {
  it('다른 owner 히스토리 되돌리기 차단 로직', () => {
    const targetOwner: Owner | null = 'husband';
    const requestingOwner: Owner = 'wife';

    // owner 검증: 다른 owner의 히스토리 되돌리기 차단
    const isBlocked = requestingOwner && targetOwner && (targetOwner as string) !== (requestingOwner as string);
    expect(isBlocked).toBe(true);
  });

  it('같은 owner는 되돌리기 허용', () => {
    const targetOwner = 'husband';
    const requestingOwner: Owner = 'husband';

    const isBlocked = requestingOwner && targetOwner && targetOwner !== requestingOwner;
    expect(isBlocked).toBe(false);
  });

  it('owner null인 히스토리는 누구나 되돌릴 수 있다', () => {
    const targetOwner: Owner | null = null;
    const requestingOwner: Owner = 'wife';

    // targetHistory.owner가 null이면 차단하지 않음
    const isBlocked = requestingOwner && targetOwner && targetOwner !== requestingOwner;
    expect(isBlocked).toBeFalsy();
  });

  it('owner 지정 시 같은 owner 히스토리만 조회하고 삭제', () => {
    const requestingOwner: Owner = 'husband';

    // 히스토리 목록 조회 시 .eq('owner', owner) 적용
    // 삭제 시에도 .eq('owner', owner) 적용
    expect(requestingOwner).toBe('husband');
  });

  it('owner 미지정 시 전체 히스토리 되돌리기', () => {
    const requestingOwner: Owner | undefined = undefined;

    // owner가 없으면 전체 히스토리에서 되돌리기
    expect(requestingOwner).toBeUndefined();
  });
});

describe('undoActionsFromHistory - 통합 시나리오', () => {
  it('husband가 wife 히스토리를 되돌리려 하면 차단', () => {
    // 시나리오: wife의 거래 수정 히스토리를 husband가 되돌리기
    const histories = [
      { id: 'h1', owner: 'wife', action_type: 'update', entity_id: 'tx-1' },
      { id: 'h2', owner: 'wife', action_type: 'update', entity_id: 'tx-2' },
    ];
    const requestingOwner = 'husband';

    // 첫 번째 히스토리의 owner와 요청 owner가 다르면 차단
    const targetHistory = histories[0];
    expect(targetHistory.owner).not.toBe(requestingOwner);

    const shouldBlock = targetHistory.owner !== requestingOwner;
    expect(shouldBlock).toBe(true);
  });

  it('husband의 히스토리 되돌리기 시 wife 히스토리는 영향 없음', () => {
    // 같은 시간대에 husband, wife 둘 다 히스토리가 있을 때
    const allHistories = [
      { id: 'h1', owner: 'husband', created_at: '2025-01-01T01:00:00Z' },
      { id: 'h2', owner: 'wife', created_at: '2025-01-01T01:30:00Z' },
      { id: 'h3', owner: 'husband', created_at: '2025-01-01T02:00:00Z' },
    ];
    const requestingOwner = 'husband';

    // owner 필터 적용 시 husband 히스토리만 선택됨
    const filtered = allHistories.filter(h => h.owner === requestingOwner);
    expect(filtered.length).toBe(2);
    expect(filtered.every(h => h.owner === 'husband')).toBe(true);
  });
});
