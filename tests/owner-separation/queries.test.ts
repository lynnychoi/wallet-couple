/**
 * Owner 분리 - 쿼리 계층 테스트
 * 각 쿼리 함수에 owner 파라미터가 올바르게 적용되는지 검증
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Supabase 체이닝 모킹
const mockFrom = vi.fn();
const mockSelect = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();
const mockEq = vi.fn();
const mockNeq = vi.fn();
const mockGte = vi.fn();
const mockLte = vi.fn();
const mockIn = vi.fn();
const mockOrder = vi.fn();
const mockLimit = vi.fn();
const mockSingle = vi.fn();
const mockRange = vi.fn();

function chainable() {
  return {
    select: mockSelect,
    insert: mockInsert,
    update: mockUpdate,
    delete: mockDelete,
    eq: mockEq,
    neq: mockNeq,
    gte: mockGte,
    lte: mockLte,
    in: mockIn,
    order: mockOrder,
    limit: mockLimit,
    single: mockSingle,
    range: mockRange,
  };
}

vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (...args: unknown[]) => {
      mockFrom(...args);
      return chainable();
    },
  },
}));

// 모든 체이닝 메서드가 자기 자신을 반환하도록 설정
beforeEach(() => {
  vi.clearAllMocks();
  const chain = chainable();
  for (const fn of [mockSelect, mockInsert, mockUpdate, mockDelete, mockEq, mockNeq, mockGte, mockLte, mockIn, mockOrder, mockLimit, mockRange]) {
    fn.mockReturnValue(chain);
  }
  mockSingle.mockResolvedValue({ data: null, error: null });
});

describe('getUploadedFiles - owner 필터', () => {
  it('owner 미지정 시 .eq("owner") 호출 안 함', async () => {
    mockOrder.mockReturnValue({ data: [], error: null });

    const { getUploadedFiles } = await import('@/lib/supabase/queries');
    await getUploadedFiles();

    expect(mockFrom).toHaveBeenCalledWith('uploaded_files');
    expect(mockSelect).toHaveBeenCalledWith('*');
    // eq가 'owner'로 호출되지 않아야 함
    const ownerEqCalls = mockEq.mock.calls.filter(
      (call: unknown[]) => call[0] === 'owner'
    );
    expect(ownerEqCalls.length).toBe(0);
  });

  it('owner 지정 시 .eq("owner", owner) 호출', async () => {
    mockOrder.mockReturnValue({
      eq: mockEq.mockReturnValue({ data: [], error: null }),
      data: [],
      error: null,
    });

    const { getUploadedFiles } = await import('@/lib/supabase/queries');
    await getUploadedFiles('husband');

    expect(mockFrom).toHaveBeenCalledWith('uploaded_files');
    const ownerEqCalls = mockEq.mock.calls.filter(
      (call: unknown[]) => call[0] === 'owner' && call[1] === 'husband'
    );
    expect(ownerEqCalls.length).toBeGreaterThan(0);
  });
});

describe('getTransactionById - owner 필터', () => {
  it('owner 미지정 시 id만으로 조회', async () => {
    const { getTransactionById } = await import('@/lib/supabase/queries');
    await getTransactionById('test-id');

    expect(mockFrom).toHaveBeenCalledWith('transactions');
    const idEqCalls = mockEq.mock.calls.filter(
      (call: unknown[]) => call[0] === 'id' && call[1] === 'test-id'
    );
    expect(idEqCalls.length).toBeGreaterThan(0);
  });

  it('owner 지정 시 .eq("owner") 추가', async () => {
    const { getTransactionById } = await import('@/lib/supabase/queries');
    await getTransactionById('test-id', 'wife');

    const ownerEqCalls = mockEq.mock.calls.filter(
      (call: unknown[]) => call[0] === 'owner' && call[1] === 'wife'
    );
    expect(ownerEqCalls.length).toBeGreaterThan(0);
  });
});

describe('updateTransaction - owner 필터', () => {
  it('owner 지정 시 해당 owner 거래만 수정', async () => {
    mockSingle.mockResolvedValue({ data: { id: 'test-id' }, error: null });

    const { updateTransaction } = await import('@/lib/supabase/queries');
    await updateTransaction('test-id', { category: '식료품' }, 'husband');

    const ownerEqCalls = mockEq.mock.calls.filter(
      (call: unknown[]) => call[0] === 'owner' && call[1] === 'husband'
    );
    expect(ownerEqCalls.length).toBeGreaterThan(0);
  });
});

describe('deleteTransaction - owner 필터', () => {
  it('owner 지정 시 해당 owner 거래만 삭제', async () => {
    mockEq.mockReturnValue({
      eq: mockEq,
      data: null,
      error: null,
    });

    const { deleteTransaction } = await import('@/lib/supabase/queries');
    await deleteTransaction('test-id', 'wife');

    const ownerEqCalls = mockEq.mock.calls.filter(
      (call: unknown[]) => call[0] === 'owner' && call[1] === 'wife'
    );
    expect(ownerEqCalls.length).toBeGreaterThan(0);
  });
});

describe('deleteUploadedFile - owner 필터', () => {
  it('owner 지정 시 해당 owner 파일만 삭제', async () => {
    mockEq.mockReturnValue({
      eq: mockEq,
      delete: mockDelete,
      data: null,
      error: null,
    });

    const { deleteUploadedFile } = await import('@/lib/supabase/queries');
    await deleteUploadedFile('file-id', 'husband');

    const ownerEqCalls = mockEq.mock.calls.filter(
      (call: unknown[]) => call[0] === 'owner' && call[1] === 'husband'
    );
    expect(ownerEqCalls.length).toBeGreaterThan(0);
  });
});

describe('deleteTransactionsByFileId - owner 검증', () => {
  it('owner 지정 시 파일 owner 확인', async () => {
    // 파일 owner 확인 쿼리를 위해 single 모킹
    mockSingle.mockResolvedValue({
      data: { owner: 'husband' },
      error: null,
    });

    const { deleteTransactionsByFileId } = await import('@/lib/supabase/queries');
    await deleteTransactionsByFileId('file-id', 'husband');

    expect(mockFrom).toHaveBeenCalledWith('uploaded_files');
  });

  it('다른 owner 파일 삭제 시 에러 반환', async () => {
    // 파일 owner가 husband인데 wife가 삭제 시도
    mockSingle.mockResolvedValue({
      data: { owner: 'husband' },
      error: null,
    });

    const { deleteTransactionsByFileId } = await import('@/lib/supabase/queries');
    const result = await deleteTransactionsByFileId('file-id', 'wife');

    expect(result.error).toContain('다른 owner');
    expect(result.data).toBe(null);
  });
});
