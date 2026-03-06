/**
 * 동적 카테고리 색상 캐시
 * DB에서 가져온 사용자 정의 카테고리의 색상을 런타임 캐시
 */

import type { TransactionType } from '@/types';

/** 동적 카테고리 색상 캐시 */
let dynamicCategoryColors: Map<string, string> = new Map();
let dynamicBadgeColors: Map<string, string> = new Map();

/**
 * 색상 캐시 키 생성 (transaction_type:name 형식)
 */
export function colorCacheKey(category: string, transactionType?: TransactionType): string {
  return transactionType ? `${transactionType}:${category}` : category;
}

/**
 * 동적 카테고리 색상 캐시 업데이트
 * @param categories - 카테고리 목록 (chart_color, badge_class, transaction_type 포함)
 */
export function updateCategoryColorCache(
  categories: { name: string; transaction_type?: TransactionType; chart_color: string; badge_class: string }[]
): void {
  dynamicCategoryColors = new Map();
  dynamicBadgeColors = new Map();

  for (const cat of categories) {
    // transaction_type이 있으면 타입별 키로 저장
    if (cat.transaction_type) {
      const typedKey = colorCacheKey(cat.name, cat.transaction_type);
      dynamicCategoryColors.set(typedKey, cat.chart_color);
      dynamicBadgeColors.set(typedKey, cat.badge_class);
    }
    // 이름만으로도 저장 (폴백용)
    dynamicCategoryColors.set(cat.name, cat.chart_color);
    dynamicBadgeColors.set(cat.name, cat.badge_class);
  }
}

/**
 * 동적 카테고리 색상 캐시 초기화
 */
export function clearCategoryColorCache(): void {
  dynamicCategoryColors = new Map();
  dynamicBadgeColors = new Map();
}

/** 동적 차트 색상 조회 */
export function getDynamicCategoryColor(category: string, transactionType?: TransactionType): string | undefined {
  if (transactionType) {
    const typedKey = colorCacheKey(category, transactionType);
    const dynamic = dynamicCategoryColors.get(typedKey);
    if (dynamic) return dynamic;
  }
  return dynamicCategoryColors.get(category);
}

/** 동적 배지 색상 조회 */
export function getDynamicBadgeColor(category: string, transactionType?: TransactionType): string | undefined {
  if (transactionType) {
    const typedKey = colorCacheKey(category, transactionType);
    const dynamic = dynamicBadgeColors.get(typedKey);
    if (dynamic) return dynamic;
  }
  return dynamicBadgeColors.get(category);
}
