/**
 * 지출 카테고리 AI 분류
 */

import { CATEGORY_SET_A, type Category, type CategoryA, type Owner } from '@/types';
import { fetchExpenseCategories, type CategoryRecord } from '@/lib/repositories/categories.repo';
import type { ClassifyInput, ProgressCallback } from './types';
import { createClient } from './client';
import {
  extractPattern,
  lookupCachedMappings,
  lookupManualOverrides,
  saveMappings,
  incrementMatchCount,
} from './mappings';
import {
  BATCH_SIZE,
  createCategoryCache,
  getCachedCategories,
  clearCache,
  buildCategoryPrompt,
  parseClassificationResponse,
} from './shared';

/** 지출 카테고리 설명 (AI 분류용 - '기존할부'는 카드 로더 전용이므로 제외) */
const CATEGORY_DESCRIPTIONS: Partial<Record<CategoryA, string>> = {
  '식료품': '마트, 슈퍼, 편의점에서 구매한 식재료, 생필품',
  '외식/커피': '음식점, 카페, 배달음식, 커피, 음료',
  '쇼핑': '의류, 잡화, 온라인쇼핑, 백화점',
  '관리비': '아파트 관리비, 공과금, 가스비, 전기요금',
  '통신/교통': '휴대폰요금, 인터넷, 교통비, 주유, 주차, 택시, 기차, SRT, KTX',
  '육아': '어린이집, 유치원, 학원, 아이용품, 장난감, 아이 병원비',
  '병원/미용': '병원, 약국, 의료비, 미용실, 피부관리, 네일, 화장품',
  '대출이자': '대출이자, 카드이자, 금융비용, 토스뱅크 이자',
  '양육비': '양육비 이체, 양육 관련 고정 지출',
  '세금/기부': '국세, 지방세, 자동차세, 재산세, 주민세, 경찰청, 교통범칙금, 기부, 후원, 성금, 적십자, 유니세프, 굿네이버스',
};

/** AI가 할당해서는 안 되는 카테고리 (카드 로더 전용) */
const AI_EXCLUDED_CATEGORIES = ['기존할부'];

/** 동적 카테고리 캐시 */
const expenseCache = createCategoryCache();

/**
 * 동적 지출 카테고리 조회 (캐시 사용)
 */
async function getDynamicExpenseCategories(): Promise<CategoryRecord[]> {
  return getCachedCategories(expenseCache, () => fetchExpenseCategories(null, true));
}

/** 프롬프트 설정 */
const EXPENSE_PROMPT_CONFIG = {
  role: '카테고리',
  itemLabel: '가맹점명과 금액',
  fallback: '기타',
  rules: [
    '가맹점명에서 키워드를 분석하여 가장 적합한 카테고리를 선택합니다.',
    "확실하지 않은 경우 '기타'로 분류합니다.",
    '응답은 반드시 JSON 배열 형식으로만 해주세요.',
    '각 항목은 {index: number, category: string} 형식입니다.',
    "'기존할부' 카테고리는 절대 사용하지 마세요. 이 카테고리는 카드 명세서에서만 자동 할당됩니다.",
  ],
  descriptions: CATEGORY_DESCRIPTIONS as Record<string, string>,
} as const;

/**
 * 시스템 프롬프트 생성 (동적 카테고리 지원)
 */
export function buildSystemPrompt(categories: CategoryRecord[]): string {
  return buildCategoryPrompt(categories, EXPENSE_PROMPT_CONFIG);
}

/**
 * 시스템 프롬프트 생성 (하위 호환성)
 */
export function getSystemPrompt(): string {
  return buildSystemPrompt([]);
}

/**
 * 배치 분류 요청 (AI) - 동적 카테고리 지원
 */
async function classifyBatchWithAI(
  client: ReturnType<typeof createClient>,
  items: ClassifyInput[],
  dynamicCategories?: CategoryRecord[]
) {
  const itemsText = items
    .map((item) => `${item.index}. "${item.merchant}" (${item.amount.toLocaleString()}원)`)
    .join('\n');

  const systemPrompt = dynamicCategories && dynamicCategories.length > 0
    ? buildSystemPrompt(dynamicCategories)
    : getSystemPrompt();

  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    messages: [{ role: 'user', content: `다음 거래 내역들을 분류해주세요:\n\n${itemsText}` }],
    system: systemPrompt,
  });

  const validCategoryNames = dynamicCategories && dynamicCategories.length > 0
    ? new Set(dynamicCategories.map(c => c.name))
    : new Set(CATEGORY_SET_A as readonly string[]);

  AI_EXCLUDED_CATEGORIES.forEach(c => validCategoryNames.delete(c));

  return parseClassificationResponse(message, items, validCategoryNames, '기타' as Category);
}

/**
 * 거래 내역 일괄 분류
 * 1순위: 캐시된 매핑 사용
 * 2순위: AI 분류 (새로운 이용처)
 */
export async function classifyTransactions(
  items: ClassifyInput[],
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
  owner?: Owner | null
): Promise<Map<number, Category>> {
  if (items.length === 0) {
    return new Map();
  }

  const results = new Map<number, Category>();

  // 1. 패턴 추출
  const patternMap = new Map<number, string>();
  const patterns: string[] = [];

  for (const item of items) {
    const pattern = extractPattern(item.merchant);
    patternMap.set(item.index, pattern);
    if (!patterns.includes(pattern)) {
      patterns.push(pattern);
    }
  }

  // 2. 캐시된 매핑 조회 (owner 필터 적용)
  const cachedMappings = await lookupCachedMappings(patterns, owner);

  // 3. 캐시에서 찾은 항목 처리
  const uncachedItems: ClassifyInput[] = [];
  const matchedPatterns: string[] = [];
  let processedCount = 0;
  const totalCount = items.length;

  for (const item of items) {
    if (signal?.aborted) {
      throw new Error('Classification aborted');
    }

    const pattern = patternMap.get(item.index)!;
    const cached = cachedMappings.get(pattern);

    if (cached) {
      results.set(item.index, cached.category as Category);
      matchedPatterns.push(pattern);
      processedCount++;
      onProgress?.(processedCount, totalCount, 'cache');
      console.log(`[캐시 매칭] ${item.merchant} → ${pattern} → ${cached.category}`);
    } else {
      uncachedItems.push(item);
    }
  }

  // 매칭된 패턴의 카운트 증가 (비동기, 결과 대기 안함)
  incrementMatchCount(matchedPatterns).catch(console.error);

  // 4. 캐시에 없는 항목은 AI 분류
  if (uncachedItems.length > 0) {
    console.log(`[AI 분류] ${uncachedItems.length}개 항목 분류 필요`);

    const client = createClient();
    const newMappings: { pattern: string; category: Category; source: 'ai' }[] = [];
    const dynamicCategories = await getDynamicExpenseCategories();

    for (let i = 0; i < uncachedItems.length; i += BATCH_SIZE) {
      if (signal?.aborted) {
        throw new Error('Classification aborted');
      }

      const batch = uncachedItems.slice(i, i + BATCH_SIZE);

      try {
        const batchResults = await classifyBatchWithAI(client, batch, dynamicCategories);

        batchResults.forEach((result) => {
          results.set(result.index, result.category);
          processedCount++;
          onProgress?.(processedCount, totalCount, 'ai');

          const pattern = patternMap.get(result.index)!;
          if (!newMappings.find(m => m.pattern === pattern)) {
            newMappings.push({ pattern, category: result.category, source: 'ai' });
          }
        });
      } catch (error) {
        if (signal?.aborted) {
          throw new Error('Classification aborted');
        }
        console.error(`배치 ${i / BATCH_SIZE + 1} 분류 실패:`, error);
        batch.forEach((item) => {
          results.set(item.index, '기타');
          processedCount++;
          onProgress?.(processedCount, totalCount, 'ai');
        });
      }
    }

    // 5. 새 매핑 저장 (비동기, 결과 대기 안함) - owner 포함
    if (newMappings.length > 0) {
      console.log(`[매핑 저장] ${newMappings.length}개 새 패턴 저장 (owner: ${owner})`);
      saveMappings(newMappings, owner).catch(console.error);
    }
  }

  // Phase 2: 수동 오버라이드 적용
  const PROTECTED_CATEGORIES = ['기존할부'];
  const manualOverrides = await lookupManualOverrides(patterns, owner);

  if (manualOverrides.size > 0) {
    for (const item of items) {
      const currentCategory = results.get(item.index);
      if (!currentCategory || PROTECTED_CATEGORIES.includes(currentCategory)) continue;

      const pattern = patternMap.get(item.index)!;
      const overrides = manualOverrides.get(pattern);
      const match = overrides?.find(o => o.source_category === currentCategory);
      if (match) {
        console.log(`[수동 오버라이드] ${item.merchant} (${currentCategory} → ${match.category})`);
        results.set(item.index, match.category);
      }
    }
  }

  return results;
}

/**
 * 단일 거래 분류 (테스트용)
 */
export async function classifySingle(
  merchant: string,
  amount: number
): Promise<Category> {
  const results = await classifyTransactions([
    { index: 0, merchant, amount },
  ]);
  return results.get(0) || '기타';
}

/**
 * 카테고리 캐시 초기화
 */
export function clearCategoryCache(): void {
  clearCache(expenseCache);
}

/**
 * 동적 카테고리 조회 (외부 노출용)
 */
export { getDynamicExpenseCategories as getDynamicCategories };
