/**
 * 소득 카테고리 AI 분류
 */

import { INCOME_CATEGORIES, type Category, type IncomeCategory, type Owner } from '@/types';
import { fetchIncomeCategories, type CategoryRecord } from '@/lib/repositories/categories.repo';
import type { ClassifyInput, ProgressCallback } from './types';
import { createClient } from './client';
import {
  createCategoryCache,
  getCachedCategories,
  clearCache,
  buildCategoryPrompt,
  parseClassificationResponse,
  processBatches,
} from './shared';

/** 소득 카테고리 설명 */
const INCOME_CATEGORY_DESCRIPTIONS: Record<IncomeCategory, string> = {
  '급여': '월급, 정기 급여, 회사에서 받는 급여',
  '상여': '보너스, 인센티브, 추석/명절 상여금',
  '정부/환급': '정부 지원금, 세금 환급, 연말정산 환급, 육아수당',
  '강연/자문': '강연료, 원고료, 인세, 컨설팅비, 자문료, 부업 수입',
  '금융소득': '이자, 배당금, 투자 수익, 예금 이자',
  '부모님지원': '부모님이 주신 돈, 용돈, 가족 지원금, 부모님 송금',
  '기타소득': '중고 판매, 경품, 기타 수입',
};

/** 동적 카테고리 캐시 */
const incomeCache = createCategoryCache();

/**
 * 동적 소득 카테고리 조회 (캐시 사용)
 */
async function getDynamicIncomeCategories(): Promise<CategoryRecord[]> {
  return getCachedCategories(incomeCache, () => fetchIncomeCategories(null, true));
}

/** 프롬프트 설정 */
const INCOME_PROMPT_CONFIG = {
  role: '소득 카테고리',
  itemLabel: '입금 내역(이체자명, 적요)과 금액',
  fallback: '기타소득',
  rules: [
    '입금 내역에서 키워드를 분석하여 가장 적합한 카테고리를 선택합니다.',
    '"월급여", "급여" 키워드가 포함되면 "급여"로 분류합니다.',
    '"상여", "보너스", "인센티브" 키워드가 포함되면 "상여"로 분류합니다.',
    '"환급", "정부", "수당" 키워드가 포함되면 "정부/환급"으로 분류합니다.',
    '회사명이나 기관명이 보이고 금액이 크면 "강연/자문" (부업 수입)으로 분류합니다.',
    '"이자", "배당" 키워드가 포함되면 "금융소득"으로 분류합니다.',
    "확실하지 않은 경우 '기타소득'으로 분류합니다.",
    '응답은 반드시 JSON 배열 형식으로만 해주세요.',
    '각 항목은 {index: number, category: string} 형식입니다.',
  ],
  descriptions: INCOME_CATEGORY_DESCRIPTIONS as Record<string, string>,
} as const;

/**
 * 소득 카테고리 시스템 프롬프트 생성 (동적 카테고리 지원)
 */
export function buildIncomeSystemPrompt(categories: CategoryRecord[]): string {
  return buildCategoryPrompt(categories, INCOME_PROMPT_CONFIG);
}

/**
 * 소득 카테고리 시스템 프롬프트 생성 (하위 호환성)
 */
export function getIncomeSystemPrompt(): string {
  return buildIncomeSystemPrompt([]);
}

/**
 * 소득 거래 내역 일괄 분류
 */
export async function classifyIncomeTransactions(
  items: ClassifyInput[],
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
  _owner?: Owner | null
): Promise<Map<number, Category>> {
  if (items.length === 0) {
    return new Map();
  }

  const client = createClient();
  const dynamicCategories = await getDynamicIncomeCategories();

  return processBatches(
    items,
    async (batch) => {
      const itemsText = batch
        .map((item) => `${item.index}. "${item.merchant}" (${item.amount.toLocaleString()}원)`)
        .join('\n');

      const systemPrompt = dynamicCategories.length > 0
        ? buildIncomeSystemPrompt(dynamicCategories)
        : getIncomeSystemPrompt();

      const message = await client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        messages: [{ role: 'user', content: `다음 입금 내역들을 소득 카테고리로 분류해주세요:\n\n${itemsText}` }],
        system: systemPrompt,
      });

      const validCategoryNames = dynamicCategories.length > 0
        ? new Set(dynamicCategories.map(c => c.name))
        : new Set(INCOME_CATEGORIES as readonly string[]);

      return parseClassificationResponse(message, batch, validCategoryNames, '기타소득' as Category);
    },
    onProgress,
    signal,
    '기타소득' as Category
  );
}

/**
 * 소득 카테고리 캐시 초기화
 */
export function clearIncomeCategoryCache(): void {
  clearCache(incomeCache);
}
