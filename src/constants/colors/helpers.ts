/**
 * 색상 헬퍼 함수
 * 카테고리 색상/배지 조회, 거래/소유자 색상 반환
 */

import type { TransactionType } from '@/types';
import { transaction, owner, neutral } from './palette';
import { chartColors, badgeColors } from './category-colors';
import { getDynamicCategoryColor, getDynamicBadgeColor } from './color-cache';
import { EXPENSE_COLOR_PRESETS, INCOME_COLOR_PRESETS, type ExpenseColorPreset, type IncomeColorPreset } from './color-presets';

/**
 * 카테고리에 해당하는 차트 색상 반환
 * 동적 카테고리 캐시 우선, 없으면 하드코딩 색상
 */
export function getCategoryColor(category: string, transactionType?: TransactionType): string {
  const dynamic = getDynamicCategoryColor(category, transactionType);
  if (dynamic) return dynamic;
  return chartColors[category] || chartColors['기타'];
}

/**
 * 카테고리에 해당하는 배지 클래스 반환
 * 동적 카테고리 캐시 우선, 없으면 하드코딩 색상
 */
export function getBadgeColorClass(category: string, transactionType?: TransactionType): string {
  const dynamic = getDynamicBadgeColor(category, transactionType);
  if (dynamic) return dynamic;
  return badgeColors[category] || badgeColors['기타'];
}

/**
 * 거래 유형에 맞는 색상 프리셋 목록 반환
 */
export function getColorPresets(transactionType: 'expense' | 'income'): readonly (ExpenseColorPreset | IncomeColorPreset)[] {
  return transactionType === 'income' ? INCOME_COLOR_PRESETS : EXPENSE_COLOR_PRESETS;
}

/**
 * 거래 유형에 따른 색상 반환
 */
export function getTransactionTypeColor(type: 'expense' | 'income'): string {
  return type === 'income' ? transaction.income : transaction.expense;
}

/**
 * 소유자에 따른 색상 반환
 */
export function getOwnerColor(ownerType: 'husband' | 'wife' | 'solo' | string): string {
  if (ownerType === 'husband') return owner.husband;
  if (ownerType === 'wife') return owner.wife;
  if (ownerType === 'solo') return owner.solo;
  return neutral.textSecondary;
}
