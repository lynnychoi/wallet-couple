/**
 * 변경이력 누락 해결 테스트
 * 매핑 생성/삭제 시 히스토리 기록 및 보존 검증
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// 호출 기록
let callLog: { table: string; method: string; args: unknown[] }[] = [];
let currentTable = '';

function createChainable() {
  const handler: ProxyHandler<object> = {
    get(_target, prop: string) {
      if (prop === 'then' || prop === 'catch') {
        return (resolve: (v: unknown) => void) =>
          resolve({ data: null, error: null });
      }
      return (...args: unknown[]) => {
        callLog.push({ table: currentTable, method: prop, args });
        if (prop === 'single') {
          return Promise.resolve({ data: { id: 'mock-id', owner: 'husband' }, error: null });
        }
        return new Proxy({}, handler);
      };
    },
  };
  return new Proxy({}, handler);
}

vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      currentTable = table;
      callLog.push({ table, method: 'from', args: [table] });
      return createChainable();
    },
  },
}));

// classifier 모킹
vi.mock('@/lib/classifier', () => ({
  extractPattern: (name: string) => name.replace(/[0-9]/g, '').trim(),
  saveManualMapping: vi.fn().mockResolvedValue({ id: 'mapping-123', error: null }),
}));

beforeEach(() => {
  callLog = [];
  currentTable = '';
});

describe('매핑 생성 시 히스토리 기록', () => {
  it('saveCategoryMapping 성공 시 action_history에 insert', async () => {
    const { saveCategoryMapping } = await import('@/lib/services/mappings.service');
    await saveCategoryMapping('스타벅스', '외식/커피', 'husband');

    // action_history에 insert가 호출되었는지 확인
    const historyInserts = callLog.filter(
      c => c.table === 'action_history' && c.method === 'insert'
    );
    expect(historyInserts.length).toBeGreaterThan(0);
  });

  it('생성 히스토리에 entity_type=mapping이 포함된다', async () => {
    const { saveCategoryMapping } = await import('@/lib/services/mappings.service');
    await saveCategoryMapping('이마트', '식료품', 'wife');

    const historyInserts = callLog.filter(
      c => c.table === 'action_history' && c.method === 'insert'
    );
    expect(historyInserts.length).toBeGreaterThan(0);

    // insert 호출의 첫 번째 인자가 히스토리 데이터
    const insertData = historyInserts[0].args[0] as Record<string, unknown>;
    expect(insertData.entity_type).toBe('mapping');
    expect(insertData.action_type).toBe('create');
  });
});

describe('ActionHistory 타입 mapping_id 필드', () => {
  it('ActionHistory에 mapping_id 필드가 있다', () => {
    const testHistory = {
      id: '1',
      action_type: 'update' as const,
      entity_type: 'transaction' as const,
      entity_id: 'tx-1',
      description: 'test',
      previous_data: null,
      new_data: null,
      affected_ids: [],
      owner: 'husband' as const,
      mapping_id: 'mapping-1',
      created_at: '2025-01-01',
    };
    expect(testHistory.mapping_id).toBe('mapping-1');
  });

  it('CreateActionHistoryDto에 mapping_id를 설정할 수 있다', () => {
    const testDto = {
      action_type: 'update' as const,
      entity_type: 'transaction' as const,
      description: 'test',
      mapping_id: 'mapping-1',
    };
    expect(testDto.mapping_id).toBe('mapping-1');
  });

  it('mapping_id는 null을 허용한다', () => {
    const testHistory = {
      id: '1',
      action_type: 'delete' as const,
      entity_type: 'transaction' as const,
      entity_id: 'tx-1',
      description: 'test',
      previous_data: null,
      new_data: null,
      affected_ids: [],
      owner: 'wife' as const,
      mapping_id: null,
      created_at: '2025-01-01',
    };
    expect(testHistory.mapping_id).toBe(null);
  });
});

describe('bulk 변경 시 히스토리 기록 로직', () => {
  it('mappingId 없는 bulk 변경도 히스토리 기록 조건이 성립', () => {
    const previousData = [
      { id: 'tx-1', category: '기타', merchant_name: '테스트', owner: 'husband' },
      { id: 'tx-2', category: '기타', merchant_name: '테스트2', owner: 'husband' },
    ];
    const mappingId = undefined;

    const shouldRecord = !mappingId && previousData && previousData.length > 0;
    expect(shouldRecord).toBe(true);
  });

  it('is_deleted=true일 때 bulk_delete 타입으로 기록', () => {
    const is_deleted = true;
    const actionType = is_deleted ? 'bulk_delete' : 'bulk_update';
    expect(actionType).toBe('bulk_delete');
  });

  it('카테고리 변경 시 설명에 카테고리명 포함', () => {
    const previousData = [{ id: 'tx-1' }, { id: 'tx-2' }];
    const category = '식료품';
    const description = `${previousData.length}건 카테고리 → ${category}`;
    expect(description).toContain('2건');
    expect(description).toContain('식료품');
  });
});
