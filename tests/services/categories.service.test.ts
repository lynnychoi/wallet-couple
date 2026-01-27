import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getCategories,
  getExpenseCategories,
  getIncomeCategories,
  getCategory,
  getCategoryInfo,
  createNewCategory,
  updateExistingCategory,
  softDeleteCategory,
  hardDeleteCategory,
  mergeCategories,
  splitCategory,
  getCategoryTransactionCount,
} from '@/lib/services/categories.service';
import * as repo from '@/lib/repositories/categories.repo';

vi.mock('@/lib/repositories/categories.repo', () => ({
  fetchCategories: vi.fn(),
  fetchExpenseCategories: vi.fn(),
  fetchIncomeCategories: vi.fn(),
  getCategoryById: vi.fn(),
  getCategoryByName: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deactivateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  updateCategoryOrders: vi.fn(),
  countTransactionsByCategory: vi.fn(),
  migrateTransactionsCategory: vi.fn(),
}));

const mockedRepo = vi.mocked(repo);

// 테스트용 카테고리 데이터
const mockExpenseCategory = {
  id: 'cat-1',
  name: '식료품',
  description: '마트, 슈퍼, 편의점에서 구매한 식재료',
  transaction_type: 'expense' as const,
  classification_type: 'ai' as const,
  chart_color: '#0EA5E9',
  badge_class: 'bg-sky-50 text-sky-700',
  is_system: true,
  is_active: true,
  display_order: 1,
  owner: null,
  created_at: '2026-01-17T00:00:00Z',
  updated_at: '2026-01-17T00:00:00Z',
};

const mockIncomeCategory = {
  id: 'cat-2',
  name: '급여',
  description: '월급, 정기 급여',
  transaction_type: 'income' as const,
  classification_type: 'ai' as const,
  chart_color: '#059669',
  badge_class: 'bg-emerald-100 text-emerald-700',
  is_system: true,
  is_active: true,
  display_order: 1,
  owner: null,
  created_at: '2026-01-17T00:00:00Z',
  updated_at: '2026-01-17T00:00:00Z',
};

const mockCustomCategory = {
  id: 'cat-3',
  name: '테스트카테고리',
  description: '테스트용',
  transaction_type: 'expense' as const,
  classification_type: 'manual' as const,
  chart_color: '#8B5CF6',
  badge_class: 'bg-violet-50 text-violet-700',
  is_system: false,
  is_active: true,
  display_order: 18,
  owner: null,
  created_at: '2026-01-17T00:00:00Z',
  updated_at: '2026-01-17T00:00:00Z',
};

describe('categories.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getCategories', () => {
    it('전체 카테고리를 조회한다', async () => {
      mockedRepo.fetchCategories.mockResolvedValue({
        data: [mockExpenseCategory, mockIncomeCategory],
        error: null,
      });

      const result = await getCategories();

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
      expect(mockedRepo.fetchCategories).toHaveBeenCalledWith(undefined);
    });

    it('트랜잭션 타입으로 필터링한다', async () => {
      mockedRepo.fetchCategories.mockResolvedValue({
        data: [mockExpenseCategory],
        error: null,
      });

      const result = await getCategories({ transactionType: 'expense' });

      expect(result.success).toBe(true);
      expect(mockedRepo.fetchCategories).toHaveBeenCalledWith({
        transactionType: 'expense',
      });
    });

    it('에러 발생 시 실패를 반환한다', async () => {
      mockedRepo.fetchCategories.mockResolvedValue({
        data: null,
        error: 'Database error',
      });

      const result = await getCategories();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Database error');
    });
  });

  describe('getExpenseCategories', () => {
    it('지출 카테고리만 조회한다', async () => {
      mockedRepo.fetchExpenseCategories.mockResolvedValue({
        data: [mockExpenseCategory],
        error: null,
      });

      const result = await getExpenseCategories();

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.data![0].transaction_type).toBe('expense');
    });
  });

  describe('getIncomeCategories', () => {
    it('소득 카테고리만 조회한다', async () => {
      mockedRepo.fetchIncomeCategories.mockResolvedValue({
        data: [mockIncomeCategory],
        error: null,
      });

      const result = await getIncomeCategories();

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.data![0].transaction_type).toBe('income');
    });
  });

  describe('getCategory', () => {
    it('ID로 카테고리를 조회한다', async () => {
      mockedRepo.getCategoryById.mockResolvedValue({
        data: mockExpenseCategory,
        error: null,
      });

      const result = await getCategory('cat-1');

      expect(result.success).toBe(true);
      expect(result.data?.id).toBe('cat-1');
    });

    it('존재하지 않는 카테고리는 에러를 반환한다', async () => {
      mockedRepo.getCategoryById.mockResolvedValue({
        data: null,
        error: null,
      });

      const result = await getCategory('nonexistent');

      expect(result.success).toBe(false);
      expect(result.error).toBe('카테고리를 찾을 수 없습니다.');
    });
  });

  describe('getCategoryInfo', () => {
    it('이름으로 카테고리를 조회한다', async () => {
      mockedRepo.getCategoryByName.mockResolvedValue({
        data: mockExpenseCategory,
        error: null,
      });

      const result = await getCategoryInfo('식료품');

      expect(result.success).toBe(true);
      expect(result.data?.name).toBe('식료품');
    });
  });

  describe('createNewCategory', () => {
    it('새 카테고리를 생성한다', async () => {
      mockedRepo.getCategoryByName.mockResolvedValue({
        data: null,
        error: null,
      });
      mockedRepo.createCategory.mockResolvedValue({
        data: mockCustomCategory,
        error: null,
      });

      const result = await createNewCategory({
        name: '테스트카테고리',
        description: '테스트용',
        transaction_type: 'expense',
        classification_type: 'manual',
        chart_color: '#8B5CF6',
        badge_class: 'bg-violet-50 text-violet-700',
      });

      expect(result.success).toBe(true);
      expect(result.data?.name).toBe('테스트카테고리');
    });

    it('중복된 이름으로 생성 시 실패한다', async () => {
      mockedRepo.getCategoryByName.mockResolvedValue({
        data: mockExpenseCategory,
        error: null,
      });

      const result = await createNewCategory({
        name: '식료품',
        description: '중복 테스트',
        transaction_type: 'expense',
        classification_type: 'manual',
        chart_color: '#8B5CF6',
        badge_class: 'bg-violet-50 text-violet-700',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('이미 존재하는 카테고리명입니다. (소득/지출 무관)');
    });
  });

  describe('updateExistingCategory', () => {
    it('카테고리를 수정한다', async () => {
      mockedRepo.getCategoryById.mockResolvedValue({
        data: mockCustomCategory,
        error: null,
      });
      mockedRepo.updateCategory.mockResolvedValue({
        data: { ...mockCustomCategory, description: '수정된 설명' },
        error: null,
      });

      const result = await updateExistingCategory('cat-3', {
        description: '수정된 설명',
      });

      expect(result.success).toBe(true);
      expect(result.data?.description).toBe('수정된 설명');
    });

    it('이름 변경 시 중복 체크한다', async () => {
      mockedRepo.getCategoryById.mockResolvedValue({
        data: mockCustomCategory,
        error: null,
      });
      mockedRepo.getCategoryByName.mockResolvedValue({
        data: mockExpenseCategory,
        error: null,
      });

      const result = await updateExistingCategory('cat-3', {
        name: '식료품',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('이미 존재하는 카테고리명입니다. (소득/지출 무관)');
    });
  });

  describe('softDeleteCategory', () => {
    it('카테고리를 비활성화하고 거래를 이동한다', async () => {
      mockedRepo.getCategoryById.mockResolvedValue({
        data: mockCustomCategory,
        error: null,
      });
      mockedRepo.getCategoryByName.mockResolvedValue({
        data: mockExpenseCategory,
        error: null,
      });
      mockedRepo.migrateTransactionsCategory.mockResolvedValue({
        data: 5,
        error: null,
      });
      mockedRepo.deactivateCategory.mockResolvedValue({
        data: true,
        error: null,
      });

      const result = await softDeleteCategory('cat-3', '식료품');

      expect(result.success).toBe(true);
      expect(result.data?.deletedId).toBe('cat-3');
      expect(result.data?.migratedCount).toBe(5);
    });

    it('대체 카테고리가 없으면 실패한다', async () => {
      mockedRepo.getCategoryById.mockResolvedValue({
        data: mockCustomCategory,
        error: null,
      });
      mockedRepo.getCategoryByName.mockResolvedValue({
        data: null,
        error: null,
      });

      const result = await softDeleteCategory('cat-3', '없는카테고리');

      expect(result.success).toBe(false);
      expect(result.error).toBe('대체 카테고리를 찾을 수 없습니다.');
    });
  });

  describe('hardDeleteCategory', () => {
    it('카테고리를 완전 삭제한다', async () => {
      mockedRepo.getCategoryById.mockResolvedValue({
        data: mockCustomCategory,
        error: null,
      });
      mockedRepo.getCategoryByName.mockResolvedValue({
        data: mockExpenseCategory,
        error: null,
      });
      mockedRepo.migrateTransactionsCategory.mockResolvedValue({
        data: 3,
        error: null,
      });
      mockedRepo.deleteCategory.mockResolvedValue({
        data: true,
        error: null,
      });

      const result = await hardDeleteCategory('cat-3', '식료품');

      expect(result.success).toBe(true);
      expect(result.data?.deletedId).toBe('cat-3');
      expect(mockedRepo.deleteCategory).toHaveBeenCalledWith('cat-3');
    });
  });

  describe('mergeCategories', () => {
    it('여러 카테고리를 하나로 병합한다', async () => {
      mockedRepo.getCategoryByName.mockResolvedValue({
        data: mockExpenseCategory,
        error: null,
      });
      mockedRepo.getCategoryById.mockResolvedValue({
        data: mockCustomCategory,
        error: null,
      });
      mockedRepo.migrateTransactionsCategory.mockResolvedValue({
        data: 10,
        error: null,
      });
      mockedRepo.deactivateCategory.mockResolvedValue({
        data: true,
        error: null,
      });

      const result = await mergeCategories(['cat-3'], '식료품');

      expect(result.success).toBe(true);
      expect(result.data?.mergedCount).toBe(1);
      expect(result.data?.totalMigrated).toBe(10);
    });

    it('빈 배열로 병합 시 실패한다', async () => {
      const result = await mergeCategories([], '식료품');

      expect(result.success).toBe(false);
      expect(result.error).toBe('병합할 카테고리를 선택해주세요.');
    });
  });

  describe('splitCategory', () => {
    it('카테고리를 분할하여 새 카테고리를 생성한다', async () => {
      mockedRepo.getCategoryById.mockResolvedValue({
        data: mockExpenseCategory,
        error: null,
      });
      mockedRepo.createCategory.mockResolvedValue({
        data: mockCustomCategory,
        error: null,
      });

      const result = await splitCategory('cat-1', [
        {
          name: '신선식품',
          description: '과일, 채소',
          transaction_type: 'expense',
          classification_type: 'ai',
          chart_color: '#0EA5E9',
          badge_class: 'bg-sky-50 text-sky-700',
        },
      ]);

      expect(result.success).toBe(true);
      expect(result.data?.createdCategories).toHaveLength(1);
    });
  });

  describe('getCategoryTransactionCount', () => {
    it('카테고리의 거래 수를 반환한다', async () => {
      mockedRepo.countTransactionsByCategory.mockResolvedValue({
        data: 42,
        error: null,
      });

      const result = await getCategoryTransactionCount('식료품');

      expect(result.success).toBe(true);
      expect(result.data).toBe(42);
    });
  });
});
