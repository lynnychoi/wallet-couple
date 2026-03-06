/**
 * 카테고리 관리 컴포넌트
 * 동적 카테고리 CRUD 및 정렬 관리
 */

'use client';

import { useState, useCallback } from 'react';
import {
  Plus,
  Loader2,
  Layers,
  ArrowDownCircle,
  ArrowUpCircle,
  Edit2,
  Trash2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import {
  useCategories,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
  useReorderCategories,
  type DynamicCategory,
} from '@/hooks/useCategories';
import { CategoryForm, type CategoryFormData } from './CategoryForm';
import { CategoryMigrationDialog } from './CategoryMigrationDialog';
import { getColorPresets, ui } from '@/constants/colors';
import type { TransactionType } from '@/types';

interface CategoriesManagementProps {
  /** 초기 탭 */
  initialTab?: TransactionType;
}

export function CategoriesManagement({ initialTab = 'expense' }: CategoriesManagementProps) {
  const [activeTab, setActiveTab] = useState<TransactionType>(initialTab);
  const [isAddMode, setIsAddMode] = useState(false);
  const [editingCategory, setEditingCategory] = useState<DynamicCategory | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<DynamicCategory | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // API 훅
  const { data: categories = [], isLoading, error, refetch } = useCategories({
    transactionType: activeTab,
  });
  const { mutate: createCategory, isPending: isCreating } = useCreateCategory();
  const { mutate: updateCategory, isPending: isUpdating } = useUpdateCategory();
  const { mutate: deleteCategory, isPending: isDeleting } = useDeleteCategory();
  const { mutate: reorderCategories, isPending: isReordering } = useReorderCategories();

  // 색상 프리셋
  const colorPresets = getColorPresets(activeTab);

  const resetForm = useCallback(() => {
    setIsAddMode(false);
    setEditingCategory(null);
  }, []);

  const handleSubmit = (data: CategoryFormData) => {
    if (editingCategory) {
      updateCategory(
        {
          id: editingCategory.id,
          data: {
            name: data.name,
            description: data.description,
            chart_color: data.chartColor,
            badge_class: data.badgeClass,
            classification_type: data.classificationType,
          },
        },
        {
          onSuccess: () => {
            resetForm();
            refetch();
          },
        }
      );
    } else {
      createCategory(
        {
          name: data.name,
          description: data.description,
          transaction_type: activeTab,
          chart_color: data.chartColor,
          badge_class: data.badgeClass,
          classification_type: data.classificationType,
        },
        {
          onSuccess: () => {
            resetForm();
            refetch();
          },
        }
      );
    }
  };

  const handleEdit = (category: DynamicCategory) => {
    setEditingCategory(category);
    setIsAddMode(true);
  };

  const handleDeleteConfirm = (replacementCategory: string) => {
    if (!deletingCategory) return;

    deleteCategory(
      {
        id: deletingCategory.id,
        replacementCategory,
        hard: false,
      },
      {
        onSuccess: () => {
          setDeletingCategory(null);
          refetch();
        },
      }
    );
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;

    const newOrders = categories.map((cat, i) => ({
      id: cat.id,
      display_order: i === index ? categories[index - 1].display_order :
                     i === index - 1 ? categories[index].display_order :
                     cat.display_order,
    }));

    reorderCategories(newOrders, {
      onSuccess: () => refetch(),
    });
  };

  const handleMoveDown = (index: number) => {
    if (index === categories.length - 1) return;

    const newOrders = categories.map((cat, i) => ({
      id: cat.id,
      display_order: i === index ? categories[index + 1].display_order :
                     i === index + 1 ? categories[index].display_order :
                     cat.display_order,
    }));

    reorderCategories(newOrders, {
      onSuccess: () => refetch(),
    });
  };

  // 로딩 상태
  if (isLoading) {
    return (
      <div className="space-y-3 py-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  // 에러 상태
  if (error) {
    return (
      <div className="py-8 text-center text-red-500">
        <p>카테고리를 불러오는데 실패했습니다.</p>
        <button onClick={() => refetch()} className="mt-2 text-sm text-brand-primary hover:underline">
          다시 시도
        </button>
      </div>
    );
  }

  return (
    <div className="py-2">
      {/* 탭 */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => { setActiveTab('expense'); resetForm(); }}
          className={`flex-1 py-2.5 text-sm font-medium rounded-xl transition-colors ${
            activeTab === 'expense'
              ? 'bg-brand-primary text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          <ArrowDownCircle className="w-4 h-4 inline mr-1" />
          지출 ({categories.filter(c => c.transaction_type === 'expense').length || '...'})
        </button>
        <button
          onClick={() => { setActiveTab('income'); resetForm(); }}
          className={`flex-1 py-2.5 text-sm font-medium rounded-xl transition-colors ${
            activeTab === 'income'
              ? `${ui.income.bgStrong} text-white`
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          <ArrowUpCircle className="w-4 h-4 inline mr-1" />
          소득 ({categories.filter(c => c.transaction_type === 'income').length || '...'})
        </button>
      </div>

      {/* 헤더 + 추가 버튼 */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-medium text-slate-900">
            {activeTab === 'expense' ? '지출 카테고리' : '소득 카테고리'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            카테고리를 추가하거나 수정할 수 있습니다
          </p>
        </div>
        <button
          onClick={() => setIsAddMode(true)}
          disabled={isAddMode}
          className="p-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primary-hover disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* 카테고리 추가/수정 폼 */}
      {isAddMode && (
        <CategoryForm
          category={editingCategory}
          colorPresets={colorPresets}
          isLoading={isCreating || isUpdating}
          onSubmit={handleSubmit}
          onCancel={resetForm}
        />
      )}

      {/* 카테고리 목록 */}
      <div className="space-y-2">
        {categories.map((category, index) => (
          <div
            key={category.id}
            className="bg-slate-50 rounded-xl overflow-hidden"
          >
            {/* 메인 행 */}
            <div className="flex items-center gap-3 p-3">
              {/* 색상 원 */}
              <div
                className="w-8 h-8 rounded-full shrink-0 border-2 border-white shadow-sm"
                style={{ backgroundColor: category.chart_color }}
              />

              {/* 카테고리 정보 */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-900 text-sm truncate">
                    {category.name}
                  </span>
                  {category.is_system && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-blue-100 text-blue-600">
                      기본
                    </Badge>
                  )}
                  {category.classification_type === 'ai' && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-indigo-100 text-indigo-600">
                      AI
                    </Badge>
                  )}
                </div>
                {category.description && (
                  <p className="text-xs text-slate-400 mt-0.5 truncate">
                    {category.description}
                  </p>
                )}
              </div>

              {/* 배지 미리보기 */}
              <span className={`px-2 py-0.5 text-xs rounded-full ${category.badge_class}`}>
                미리보기
              </span>

              {/* 확장/축소 버튼 */}
              <button
                onClick={() => setExpandedId(expandedId === category.id ? null : category.id)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg"
              >
                {expandedId === category.id ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* 확장 패널 */}
            {expandedId === category.id && (
              <div className="px-3 pb-3 pt-1 border-t border-slate-200">
                <div className="flex gap-2 justify-end">
                  {/* 순서 변경 */}
                  <button
                    onClick={() => handleMoveUp(index)}
                    disabled={index === 0 || isReordering}
                    className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg disabled:opacity-30"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleMoveDown(index)}
                    disabled={index === categories.length - 1 || isReordering}
                    className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg disabled:opacity-30"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>

                  {/* 수정 */}
                  <button
                    onClick={() => handleEdit(category)}
                    className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-100 rounded-lg"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>

                  {/* 삭제 */}
                  <button
                    onClick={() => setDeletingCategory(category)}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-100 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 빈 상태 */}
      {categories.length === 0 && !isAddMode && (
        <div className="py-12 text-center text-slate-400">
          <Layers className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p className="text-sm">등록된 카테고리가 없습니다</p>
          <button
            onClick={() => setIsAddMode(true)}
            className="mt-2 text-sm text-brand-primary hover:underline"
          >
            카테고리 추가하기
          </button>
        </div>
      )}

      {/* 삭제 확인 다이얼로그 */}
      {deletingCategory && (
        <CategoryMigrationDialog
          category={deletingCategory}
          categories={categories.filter(c => c.id !== deletingCategory.id)}
          isLoading={isDeleting}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setDeletingCategory(null)}
        />
      )}
    </div>
  );
}
