/**
 * 분류기 공통 유틸리티
 * expense-classifier / income-classifier 간 중복 제거
 */

import type Anthropic from '@anthropic-ai/sdk';
import type { Category } from '@/types';
import type { CategoryRecord } from '@/lib/repositories/categories.repo';
import type { ClassifyInput, ClassifyResult } from './types';

/** 배치 크기 (한 번에 분류할 거래 수) */
export const BATCH_SIZE = 50;

/** 카테고리 캐시 TTL (5분) */
const CATEGORY_CACHE_TTL = 5 * 60 * 1000;

// ============================================
// 동적 카테고리 캐시
// ============================================

interface CategoryCache {
  data: CategoryRecord[] | null;
  lastFetchTime: number;
}

export function createCategoryCache(): CategoryCache {
  return { data: null, lastFetchTime: 0 };
}

/**
 * 캐시된 카테고리 조회 (TTL 기반)
 */
export async function getCachedCategories(
  cache: CategoryCache,
  fetcher: () => Promise<{ data: CategoryRecord[] | null }>
): Promise<CategoryRecord[]> {
  const now = Date.now();

  if (now - cache.lastFetchTime > CATEGORY_CACHE_TTL) {
    cache.data = null;
  }

  if (!cache.data) {
    const result = await fetcher();
    if (result.data) {
      cache.data = result.data;
      cache.lastFetchTime = now;
    }
  }
  return cache.data || [];
}

/**
 * 캐시 초기화
 */
export function clearCache(cache: CategoryCache): void {
  cache.data = null;
  cache.lastFetchTime = 0;
}

// ============================================
// 시스템 프롬프트 빌드
// ============================================

export interface PromptConfig {
  readonly role: string;
  readonly itemLabel: string;
  readonly fallback: string;
  readonly rules: readonly string[];
  readonly descriptions: Readonly<Record<string, string>>;
}

/**
 * 카테고리 분류용 시스템 프롬프트 생성
 */
export function buildCategoryPrompt(
  categories: CategoryRecord[],
  config: PromptConfig
): string {
  const categoryList = categories.length > 0
    ? categories.map((cat) => `- ${cat.name}: ${cat.description || cat.name}`).join('\n')
    : Object.entries(config.descriptions).map(([cat, desc]) => `- ${cat}: ${desc}`).join('\n');

  const numberedRules = config.rules.map((rule, i) => `${i + 1}. ${rule}`).join('\n');

  return `당신은 한국 가계부 ${config.role} 분류 전문가입니다.
주어진 ${config.itemLabel}을 분석하여 적절한 ${config.role}로 분류해주세요.

사용 가능한 ${config.role}:
${categoryList}

규칙:
${numberedRules}

예시 응답:
[{"index":0,"category":"${Object.keys(config.descriptions)[0]}"},{"index":1,"category":"${Object.keys(config.descriptions)[1]}"}]`;
}

// ============================================
// AI JSON 응답 파싱
// ============================================

/**
 * AI 응답에서 분류 결과 파싱
 */
export function parseClassificationResponse(
  message: Anthropic.Message,
  items: ClassifyInput[],
  validSet: Set<string>,
  fallback: Category
): ClassifyResult[] {
  const content = message.content[0];
  if (content.type !== 'text') {
    throw new Error('예상치 못한 응답 형식');
  }

  const jsonMatch = content.text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    console.error('JSON 파싱 실패:', content.text);
    return items.map((item) => ({ index: item.index, category: fallback }));
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]) as { index: number; category: string }[];

    return parsed.map((item) => ({
      index: item.index,
      category: validSet.has(item.category)
        ? (item.category as Category)
        : fallback,
    }));
  } catch (e) {
    console.error('JSON 파싱 오류:', e);
    return items.map((item) => ({ index: item.index, category: fallback }));
  }
}

// ============================================
// 배치 처리 루프
// ============================================

/**
 * 배치 단위 AI 분류 처리
 */
export async function processBatches(
  items: ClassifyInput[],
  processor: (batch: ClassifyInput[]) => Promise<ClassifyResult[]>,
  onProgress: ((current: number, total: number, phase: 'ai') => void) | undefined,
  signal: AbortSignal | undefined,
  fallback: Category
): Promise<Map<number, Category>> {
  const results = new Map<number, Category>();
  let processedCount = 0;
  const totalCount = items.length;

  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    if (signal?.aborted) {
      throw new Error('Classification aborted');
    }

    const batch = items.slice(i, i + BATCH_SIZE);

    try {
      const batchResults = await processor(batch);

      batchResults.forEach((result) => {
        results.set(result.index, result.category);
        processedCount++;
        onProgress?.(processedCount, totalCount, 'ai');
      });
    } catch (error) {
      if (signal?.aborted) {
        throw new Error('Classification aborted');
      }
      console.error(`배치 ${i / BATCH_SIZE + 1} 분류 실패:`, error);
      batch.forEach((item) => {
        results.set(item.index, fallback);
        processedCount++;
        onProgress?.(processedCount, totalCount, 'ai');
      });
    }
  }

  return results;
}
