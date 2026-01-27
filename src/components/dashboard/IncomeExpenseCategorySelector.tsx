/**
 * 카테고리 선택 태그 버튼 (소득/지출)
 */

'use client';

import { transaction, ui } from '@/constants/colors';
import { ALL_EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Category } from '@/types';
import type { CategorySelection } from './incomeExpenseBarUtils';

interface IncomeExpenseCategorySelectorProps {
  categorySelection: CategorySelection;
  onCategoryChange: (selection: CategorySelection) => void;
}

export function IncomeExpenseCategorySelector({
  categorySelection,
  onCategoryChange,
}: IncomeExpenseCategorySelectorProps) {
  return (
    <div className="space-y-2 px-2 pb-3">
      {/* 소득 카테고리 줄 (초록색) */}
      <div className="flex gap-1.5 overflow-x-auto scrollbar-hide">
        <button
          onClick={() => onCategoryChange({ type: 'total', transactionType: 'income' })}
          className={`shrink-0 px-2.5 py-1 text-xs rounded-lg transition-colors font-medium ${
            categorySelection.type === 'total' && categorySelection.transactionType === 'income'
              ? 'text-white'
              : `${ui.income.bg} ${ui.income.text} hover:${ui.income.bgActive}`
          }`}
          style={{
            backgroundColor:
              categorySelection.type === 'total' && categorySelection.transactionType === 'income'
                ? transaction.income
                : undefined,
          }}
        >
          전체 소득
        </button>
        {INCOME_CATEGORIES.map((cat: string) => {
          const isSelected =
            categorySelection.type === 'category' &&
            categorySelection.category === cat &&
            categorySelection.transactionType === 'income';
          return (
            <button
              key={`income-${cat}`}
              onClick={() => onCategoryChange({
                type: 'category',
                category: cat as Category,
                transactionType: 'income'
              })}
              className={`shrink-0 px-2.5 py-1 text-xs rounded-lg transition-colors ${
                isSelected
                  ? 'text-white'
                  : `${ui.income.bg} ${ui.income.text} hover:${ui.income.bgActive}`
              }`}
              style={{
                backgroundColor: isSelected ? transaction.income : undefined,
              }}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* 지출 카테고리 줄 (파란색) */}
      <div className="flex gap-1.5 overflow-x-auto scrollbar-hide">
        <button
          onClick={() => onCategoryChange({ type: 'total', transactionType: 'expense' })}
          className={`shrink-0 px-2.5 py-1 text-xs rounded-lg transition-colors font-medium ${
            categorySelection.type === 'total' && categorySelection.transactionType === 'expense'
              ? 'text-white'
              : `${ui.expense.bg} ${ui.expense.text} hover:${ui.expense.bgActive}`
          }`}
          style={{
            backgroundColor:
              categorySelection.type === 'total' && categorySelection.transactionType === 'expense'
                ? transaction.expense
                : undefined,
          }}
        >
          전체 지출
        </button>
        {ALL_EXPENSE_CATEGORIES.map((cat: string) => {
          const isSelected =
            categorySelection.type === 'category' &&
            categorySelection.category === cat &&
            categorySelection.transactionType === 'expense';
          return (
            <button
              key={`expense-${cat}`}
              onClick={() => onCategoryChange({
                type: 'category',
                category: cat as Category,
                transactionType: 'expense'
              })}
              className={`shrink-0 px-2.5 py-1 text-xs rounded-lg transition-colors ${
                isSelected
                  ? 'text-white'
                  : `${ui.expense.bg} ${ui.expense.text} hover:${ui.expense.bgActive}`
              }`}
              style={{
                backgroundColor: isSelected ? transaction.expense : undefined,
              }}
            >
              {cat}
            </button>
          );
        })}
      </div>
    </div>
  );
}
