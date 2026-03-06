/**
 * 디자인 시스템 - 중앙화된 색상 정의
 * 모든 모듈의 barrel re-export
 */

// 기본 팔레트
export { brand, semantic, transaction, owner, neutral, chart } from './palette';

// 카테고리 색상
export { expenseChartColors, incomeChartColors, ownerIncomeChartColors, chartColors, badgeColors } from './category-colors';

// Tailwind 클래스
export { ownerTw, sourceColors, getSourceColorClass, ui, getTransactionTypeUI } from './tailwind-classes';

// 색상 프리셋
export {
  EXPENSE_COLOR_PRESETS, INCOME_COLOR_PRESETS, ALL_COLOR_PRESETS,
  type ExpenseColorPreset, type IncomeColorPreset, type ColorPreset,
} from './color-presets';

// 동적 캐시
export { updateCategoryColorCache, clearCategoryColorCache } from './color-cache';

// 헬퍼 함수
export { getCategoryColor, getBadgeColorClass, getColorPresets, getTransactionTypeColor, getOwnerColor } from './helpers';

// 전체 색상 객체 (하위 호환성)
import { brand, semantic, transaction, owner, neutral } from './palette';
import { chartColors, badgeColors } from './category-colors';
import { sourceColors, ui } from './tailwind-classes';
import { chart } from './palette';

export const colors = {
  brand,
  semantic,
  transaction,
  owner,
  neutral,
  chart: chartColors,
  chartStyle: chart,
  badge: badgeColors,
  source: sourceColors,
  ui,
} as const;

export default colors;
