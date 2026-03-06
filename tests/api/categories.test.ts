import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/categories/route';
import { GET as GET_BY_ID, PATCH, DELETE } from '@/app/api/categories/[id]/route';
import { POST as OPERATIONS } from '@/app/api/categories/operations/route';
import * as categoriesService from '@/lib/services/categories.service';

vi.mock('@/lib/services/categories.service', () => ({
  getCategories: vi.fn(),
  getExpenseCategories: vi.fn(),
  getIncomeCategories: vi.fn(),
  getCategory: vi.fn(),
  getCategoryInfo: vi.fn(),
  createNewCategory: vi.fn(),
  updateExistingCategory: vi.fn(),
  softDeleteCategory: vi.fn(),
  hardDeleteCategory: vi.fn(),
  mergeCategories: vi.fn(),
  splitCategory: vi.fn(),
  updateCategoryDisplayOrders: vi.fn(),
  getCategoryTransactionCount: vi.fn(),
  migrateTransactions: vi.fn(),
}));

const mockedService = vi.mocked(categoriesService);

// 테스트용 카테고리 데이터
const mockCategory = {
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

function createRequest(url: string, options?: ConstructorParameters<typeof NextRequest>[1]): NextRequest {
  return new NextRequest(new URL(url, 'http://localhost:3000'), options);
}

describe('Categories API Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/categories', () => {
    it('전체 카테고리 목록을 반환한다', async () => {
      mockedService.getCategories.mockResolvedValue({
        success: true,
        data: [mockCategory],
      });

      const request = createRequest('http://localhost:3000/api/categories');
      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data).toHaveLength(1);
    });

    it('트랜잭션 타입으로 필터링한다', async () => {
      mockedService.getCategories.mockResolvedValue({
        success: true,
        data: [mockCategory],
      });

      const request = createRequest(
        'http://localhost:3000/api/categories?transactionType=expense'
      );
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockedService.getCategories).toHaveBeenCalledWith(
        expect.objectContaining({ transactionType: 'expense' })
      );
    });

    it('서비스 에러 시 500을 반환한다', async () => {
      mockedService.getCategories.mockResolvedValue({
        success: false,
        error: 'Database error',
      });

      const request = createRequest('http://localhost:3000/api/categories');
      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(500);
      expect(json.success).toBe(false);
    });
  });

  describe('POST /api/categories', () => {
    it('새 카테고리를 생성한다', async () => {
      mockedService.createNewCategory.mockResolvedValue({
        success: true,
        data: mockCategory,
      });

      const request = createRequest('http://localhost:3000/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: '식료품',
          description: '마트 구매',
          transaction_type: 'expense',
          classification_type: 'ai',
          chart_color: '#0EA5E9',
          badge_class: 'bg-sky-50 text-sky-700',
        }),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(201);
      expect(json.success).toBe(true);
      expect(json.data.name).toBe('식료품');
    });

    it('필수 필드 누락 시 400을 반환한다', async () => {
      const request = createRequest('http://localhost:3000/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '테스트' }), // 필수 필드 누락
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.success).toBe(false);
    });

    it('중복 카테고리 생성 시 400을 반환한다', async () => {
      mockedService.createNewCategory.mockResolvedValue({
        success: false,
        error: '이미 존재하는 카테고리명입니다.',
      });

      const request = createRequest('http://localhost:3000/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: '식료품',
          description: '중복',
          transaction_type: 'expense',
          classification_type: 'manual',
          chart_color: '#0EA5E9',
          badge_class: 'bg-sky-50 text-sky-700',
        }),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toContain('이미 존재하는 카테고리명');
    });
  });

  describe('GET /api/categories/[id]', () => {
    it('ID로 카테고리를 조회한다', async () => {
      mockedService.getCategory.mockResolvedValue({
        success: true,
        data: mockCategory,
      });

      const request = createRequest('http://localhost:3000/api/categories/cat-1');
      const response = await GET_BY_ID(request, { params: Promise.resolve({ id: 'cat-1' }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.id).toBe('cat-1');
    });

    it('존재하지 않는 카테고리는 404를 반환한다', async () => {
      mockedService.getCategory.mockResolvedValue({
        success: false,
        error: '카테고리를 찾을 수 없습니다.',
      });

      const request = createRequest('http://localhost:3000/api/categories/nonexistent');
      const response = await GET_BY_ID(request, {
        params: Promise.resolve({ id: 'nonexistent' }),
      });
      const json = await response.json();

      expect(response.status).toBe(404);
      expect(json.success).toBe(false);
    });
  });

  describe('PATCH /api/categories/[id]', () => {
    it('카테고리를 수정한다', async () => {
      mockedService.updateExistingCategory.mockResolvedValue({
        success: true,
        data: { ...mockCategory, description: '수정된 설명' },
      });

      const request = createRequest('http://localhost:3000/api/categories/cat-1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: '수정된 설명' }),
      });

      const response = await PATCH(request, { params: Promise.resolve({ id: 'cat-1' }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.description).toBe('수정된 설명');
    });
  });

  describe('DELETE /api/categories/[id]', () => {
    it('카테고리를 삭제하고 거래를 이동한다', async () => {
      mockedService.softDeleteCategory.mockResolvedValue({
        success: true,
        data: { deletedId: 'cat-1', migratedCount: 5 },
      });

      const request = createRequest(
        'http://localhost:3000/api/categories/cat-1?replacementCategory=기타'
      );
      const response = await DELETE(request, { params: Promise.resolve({ id: 'cat-1' }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.migratedCount).toBe(5);
    });

    it('대체 카테고리 없이 삭제 시 400을 반환한다', async () => {
      const request = createRequest('http://localhost:3000/api/categories/cat-1');
      const response = await DELETE(request, { params: Promise.resolve({ id: 'cat-1' }) });
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toContain('replacementCategory');
    });

    it('hard=true일 때 완전 삭제한다', async () => {
      mockedService.hardDeleteCategory.mockResolvedValue({
        success: true,
        data: { deletedId: 'cat-1', migratedCount: 3 },
      });

      const request = createRequest(
        'http://localhost:3000/api/categories/cat-1?replacementCategory=기타&hard=true'
      );
      const response = await DELETE(request, { params: Promise.resolve({ id: 'cat-1' }) });

      expect(response.status).toBe(200);
      expect(mockedService.hardDeleteCategory).toHaveBeenCalled();
    });
  });

  describe('POST /api/categories/operations', () => {
    it('merge 작업을 수행한다', async () => {
      mockedService.mergeCategories.mockResolvedValue({
        success: true,
        data: { mergedCount: 2, totalMigrated: 15 },
      });

      const request = createRequest('http://localhost:3000/api/categories/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation: 'merge',
          sourceIds: ['cat-2', 'cat-3'],
          targetCategoryName: '식료품',
        }),
      });

      const response = await OPERATIONS(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.mergedCount).toBe(2);
    });

    it('split 작업을 수행한다', async () => {
      mockedService.splitCategory.mockResolvedValue({
        success: true,
        data: { createdCategories: [mockCategory] },
      });

      const request = createRequest('http://localhost:3000/api/categories/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation: 'split',
          sourceId: 'cat-1',
          newCategories: [
            {
              name: '신선식품',
              description: '과일, 채소',
              classification_type: 'ai',
              chart_color: '#0EA5E9',
              badge_class: 'bg-sky-50 text-sky-700',
            },
          ],
        }),
      });

      const response = await OPERATIONS(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
    });

    it('reorder 작업을 수행한다', async () => {
      mockedService.updateCategoryDisplayOrders.mockResolvedValue({
        success: true,
        data: true,
      });

      const request = createRequest('http://localhost:3000/api/categories/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation: 'reorder',
          orders: [
            { id: 'cat-1', display_order: 1 },
            { id: 'cat-2', display_order: 2 },
          ],
        }),
      });

      const response = await OPERATIONS(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
    });

    it('지원하지 않는 operation은 400을 반환한다', async () => {
      const request = createRequest('http://localhost:3000/api/categories/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation: 'unknown',
        }),
      });

      const response = await OPERATIONS(request);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.success).toBe(false);
    });
  });
});
