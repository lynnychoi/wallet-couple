import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Category } from '@/types';
import {
  updateCategoryMappingWithHistory,
  updateMerchantMappingWithHistory,
  restoreMappingFromHistory,
} from '@/lib/services/mappings.service';
import * as repo from '@/lib/repositories/mappings.repo';

vi.mock('@/lib/repositories/mappings.repo', () => ({
  fetchCategoryMappings: vi.fn(),
  fetchMerchantMappings: vi.fn(),
  getCategoryMappingById: vi.fn(),
  getMerchantMappingById: vi.fn(),
  updateCategoryMapping: vi.fn(),
  updateMerchantMapping: vi.fn(),
  deleteMapping: vi.fn(),
  createMappingHistory: vi.fn(),
  fetchMappingHistory: vi.fn(),
  getHistoryById: vi.fn(),
}));

const mockedRepo = vi.mocked(repo);

describe('mappings.service', () => {
  beforeEach(() => {
    mockedRepo.getCategoryMappingById.mockReset();
    mockedRepo.updateCategoryMapping.mockReset();
    mockedRepo.createMappingHistory.mockReset();
    mockedRepo.getHistoryById.mockReset();
    mockedRepo.updateMerchantMapping.mockReset();
  });

  it('updates category mapping and 기록 히스토리', async () => {
    const mockMapping = {
      id: '1',
      pattern: '스타벅스',
      category: '기타' as Category,
      source: 'ai' as const,
      match_count: 1,
      owner: null,
      source_category: null,
      created_at: '2025-01-01',
    };
    mockedRepo.getCategoryMappingById.mockResolvedValue({
      data: mockMapping,
      error: null,
    });
    mockedRepo.updateCategoryMapping.mockResolvedValue({
      data: { ...mockMapping, category: '외식/커피' as Category, source: 'manual' as const },
      error: null,
    });
    mockedRepo.createMappingHistory.mockResolvedValue({ data: true, error: null });

    const result = await updateCategoryMappingWithHistory('1', '외식/커피');
    expect(result.error).toBeNull();
    expect(result.updated).toBe(true);
    expect(mockedRepo.updateCategoryMapping).toHaveBeenCalledWith('1', '외식/커피');
    expect(mockedRepo.createMappingHistory).toHaveBeenCalled();
  });

  it('returns error when category mapping not found', async () => {
    mockedRepo.getCategoryMappingById.mockResolvedValue({
      data: null,
      error: '매핑을 찾을 수 없습니다.',
    });

    const result = await updateCategoryMappingWithHistory('not-exist', '외식/커피');
    expect(result.error).toBe('매핑을 찾을 수 없습니다.');
    expect(result.updated).toBe(false);
    expect(mockedRepo.updateCategoryMapping).not.toHaveBeenCalled();
  });

  it('skips update when category is same value', async () => {
    mockedRepo.getCategoryMappingById.mockResolvedValue({
      data: {
        id: '1',
        pattern: '스타벅스',
        category: '외식/커피' as Category,
        source: 'manual' as const,
        match_count: 1,
        owner: null,
        source_category: null,
        created_at: '2025-01-01',
      },
      error: null,
    });

    const result = await updateCategoryMappingWithHistory('1', '외식/커피');
    expect(result.error).toBeNull();
    expect(result.updated).toBe(false);
    expect(mockedRepo.updateCategoryMapping).not.toHaveBeenCalled();
    expect(mockedRepo.createMappingHistory).not.toHaveBeenCalled();
  });

  it('updates merchant mapping and 기록 히스토리', async () => {
    const mockMapping = {
      id: 'm1',
      original_pattern: 'STARBUCKS',
      preferred_name: '스타벅스',
      match_count: 5,
      owner: null,
      created_at: '2025-01-01',
    };
    mockedRepo.getMerchantMappingById.mockResolvedValue({
      data: mockMapping,
      error: null,
    });
    mockedRepo.updateMerchantMapping.mockResolvedValue({
      data: { ...mockMapping, preferred_name: '스타벅스 코리아' },
      error: null,
    });
    mockedRepo.createMappingHistory.mockResolvedValue({ data: true, error: null });

    const result = await updateMerchantMappingWithHistory('m1', '스타벅스 코리아');
    expect(result.error).toBeNull();
    expect(result.updated).toBe(true);
    expect(mockedRepo.updateMerchantMapping).toHaveBeenCalledWith('m1', '스타벅스 코리아');
    expect(mockedRepo.createMappingHistory).toHaveBeenCalled();
  });

  it('returns error when merchant mapping not found', async () => {
    mockedRepo.getMerchantMappingById.mockResolvedValue({
      data: null,
      error: '매핑을 찾을 수 없습니다.',
    });

    const result = await updateMerchantMappingWithHistory('not-exist', '새이름');
    expect(result.error).toBe('매핑을 찾을 수 없습니다.');
    expect(result.updated).toBe(false);
    expect(mockedRepo.updateMerchantMapping).not.toHaveBeenCalled();
  });

  it('skips update when preferred_name is same value', async () => {
    mockedRepo.getMerchantMappingById.mockResolvedValue({
      data: {
        id: 'm1',
        original_pattern: 'STARBUCKS',
        preferred_name: '스타벅스',
        match_count: 5,
        owner: null,
        created_at: '2025-01-01',
      },
      error: null,
    });

    const result = await updateMerchantMappingWithHistory('m1', '스타벅스');
    expect(result.error).toBeNull();
    expect(result.updated).toBe(false);
    expect(mockedRepo.updateMerchantMapping).not.toHaveBeenCalled();
    expect(mockedRepo.createMappingHistory).not.toHaveBeenCalled();
  });

  it('restores category mapping from history', async () => {
    mockedRepo.getHistoryById.mockResolvedValue({
      data: {
        id: 'h1',
        action_type: 'update',
        entity_type: 'mapping',
        entity_id: 'm1',
        description: 'test',
        previous_data: { category: '기타', source: 'manual' },
        new_data: { category: '쇼핑', source: 'manual' },
        owner: null,
        created_at: '2025-01-01',
      },
      error: null,
    });
    mockedRepo.updateCategoryMapping.mockResolvedValue({
      data: {
        id: 'm1',
        pattern: '테스트',
        category: '기타' as Category,
        source: 'manual' as const,
        match_count: 1,
        owner: null,
        source_category: null,
        created_at: '2025-01-01',
      },
      error: null,
    });
    mockedRepo.createMappingHistory.mockResolvedValue({ data: true, error: null });

    const result = await restoreMappingFromHistory('h1');
    expect(result.error).toBeNull();
    expect(mockedRepo.updateCategoryMapping).toHaveBeenCalledWith('m1', '기타');
  });
});
