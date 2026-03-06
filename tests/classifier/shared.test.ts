/**
 * classifier/shared.ts 단위 테스트
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createCategoryCache,
  getCachedCategories,
  clearCache,
  buildCategoryPrompt,
  parseClassificationResponse,
  processBatches,
} from '@/lib/classifier/shared';
import type { Category } from '@/types';
import type { CategoryRecord } from '@/lib/repositories/categories.repo';
import type Anthropic from '@anthropic-ai/sdk';

describe('CategoryCache', () => {
  it('캐시가 비어있으면 fetcher 호출', async () => {
    const cache = createCategoryCache();
    const mockCategory = { name: '식료품', description: '마트' } as CategoryRecord;
    const fetcher = vi.fn().mockResolvedValue({ data: [mockCategory] });

    const result = await getCachedCategories(cache, fetcher);

    expect(fetcher).toHaveBeenCalledOnce();
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('식료품');
  });

  it('캐시가 유효하면 fetcher 호출하지 않음', async () => {
    const cache = createCategoryCache();
    const mockCategory = { name: '식료품', description: '마트' } as CategoryRecord;
    const fetcher = vi.fn().mockResolvedValue({ data: [mockCategory] });

    await getCachedCategories(cache, fetcher);
    await getCachedCategories(cache, fetcher);

    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('clearCache 후 fetcher 재호출', async () => {
    const cache = createCategoryCache();
    const mockCategory = { name: '식료품', description: '마트' } as CategoryRecord;
    const fetcher = vi.fn().mockResolvedValue({ data: [mockCategory] });

    await getCachedCategories(cache, fetcher);
    clearCache(cache);
    await getCachedCategories(cache, fetcher);

    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('fetcher가 null 반환 시 빈 배열', async () => {
    const cache = createCategoryCache();
    const fetcher = vi.fn().mockResolvedValue({ data: null });

    const result = await getCachedCategories(cache, fetcher);
    expect(result).toEqual([]);
  });
});

describe('buildCategoryPrompt', () => {
  const config = {
    role: '카테고리',
    itemLabel: '가맹점명',
    fallback: '기타',
    rules: ['규칙1', '규칙2'],
    descriptions: { '식료품': '마트', '외식/커피': '음식점' },
  };

  it('동적 카테고리가 있으면 해당 카테고리 사용', () => {
    const categories = [{ name: '커스텀', description: '커스텀 설명' } as CategoryRecord];
    const prompt = buildCategoryPrompt(categories, config);

    expect(prompt).toContain('커스텀: 커스텀 설명');
    expect(prompt).not.toContain('식료품: 마트');
  });

  it('동적 카테고리가 없으면 기본 설명 사용', () => {
    const prompt = buildCategoryPrompt([], config);

    expect(prompt).toContain('식료품: 마트');
    expect(prompt).toContain('외식/커피: 음식점');
  });
});

describe('parseClassificationResponse', () => {
  const items = [
    { index: 0, merchant: '스타벅스', amount: 5000 },
    { index: 1, merchant: '이마트', amount: 30000 },
  ];
  const validSet = new Set(['외식/커피', '식료품', '기타']);

  function makeMessage(text: string): Anthropic.Message {
    return {
      content: [{ type: 'text', text }],
    } as Anthropic.Message;
  }

  it('정상 JSON 파싱', () => {
    const msg = makeMessage('[{"index":0,"category":"외식/커피"},{"index":1,"category":"식료품"}]');
    const results = parseClassificationResponse(msg, items, validSet, '기타' as Category);

    expect(results).toHaveLength(2);
    expect(results[0].category).toBe('외식/커피');
    expect(results[1].category).toBe('식료품');
  });

  it('유효하지 않은 카테고리 → fallback', () => {
    const msg = makeMessage('[{"index":0,"category":"없는카테고리"}]');
    const results = parseClassificationResponse(msg, [items[0]], validSet, '기타' as Category);

    expect(results[0].category).toBe('기타');
  });

  it('JSON 없는 응답 → 전체 fallback', () => {
    const msg = makeMessage('카테고리를 분류할 수 없습니다.');
    const results = parseClassificationResponse(msg, items, validSet, '기타' as Category);

    expect(results).toHaveLength(2);
    expect(results.every(r => r.category === '기타')).toBe(true);
  });

  it('잘못된 JSON → 전체 fallback', () => {
    const msg = makeMessage('[{invalid json}]');
    const results = parseClassificationResponse(msg, items, validSet, '기타' as Category);

    expect(results).toHaveLength(2);
    expect(results.every(r => r.category === '기타')).toBe(true);
  });
});

describe('processBatches', () => {
  const items = [
    { index: 0, merchant: 'A', amount: 1000 },
    { index: 1, merchant: 'B', amount: 2000 },
  ];

  it('정상 처리', async () => {
    const processor = vi.fn().mockResolvedValue([
      { index: 0, category: '식료품' },
      { index: 1, category: '외식/커피' },
    ]);

    const results = await processBatches(items, processor, undefined, undefined, '기타' as Category);

    expect(results.size).toBe(2);
    expect(results.get(0)).toBe('식료품');
    expect(results.get(1)).toBe('외식/커피');
  });

  it('에러 시 fallback 적용', async () => {
    const processor = vi.fn().mockRejectedValue(new Error('API error'));

    const results = await processBatches(items, processor, undefined, undefined, '기타소득' as Category);

    expect(results.size).toBe(2);
    expect(results.get(0)).toBe('기타소득');
    expect(results.get(1)).toBe('기타소득');
  });

  it('abort signal 존중', async () => {
    const controller = new AbortController();
    controller.abort();

    const processor = vi.fn();

    await expect(
      processBatches(items, processor, undefined, controller.signal, '기타' as Category)
    ).rejects.toThrow('Classification aborted');

    expect(processor).not.toHaveBeenCalled();
  });
});
