/**
 * 카테고리 관리
 * - 항목 클릭 → 인라인 수정 폼
 * - 순서 변경 버튼 → 드래그 앤 드롭 모드
 * - 삭제 → 수정 폼 내부
 */

'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import {
  Plus,
  Loader2,
  Layers,
  ArrowDownCircle,
  ArrowUpCircle,
  GripVertical,
  ArrowUpDown,
  Check,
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
import { ui } from '@/constants/colors';
import type { TransactionType } from '@/types';

interface CategoriesManagementProps {
  initialTab?: TransactionType;
}

export function CategoriesManagement({ initialTab = 'expense' }: CategoriesManagementProps) {
  const [activeTab, setActiveTab] = useState<TransactionType>(initialTab);
  const [isAddMode, setIsAddMode] = useState(false);
  const [editingCategory, setEditingCategory] = useState<DynamicCategory | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<DynamicCategory | null>(null);

  // 순서 변경 모드
  const [isSortMode, setIsSortMode] = useState(false);
  const [sortedCategories, setSortedCategories] = useState<DynamicCategory[]>([]);
  const dragIndexRef = useRef<number | null>(null);
  const dragOverIndexRef = useRef<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const { data: categories = [], isLoading, error, refetch } = useCategories({ transactionType: activeTab });
  const { mutate: createCategory, isPending: isCreating } = useCreateCategory();
  const { mutate: updateCategory, isPending: isUpdating } = useUpdateCategory();
  const { mutate: deleteCategory, isPending: isDeleting } = useDeleteCategory();
  const { mutate: reorderCategories, isPending: isReordering } = useReorderCategories();

  // sort 모드 진입 시 로컬 목록 초기화
  useEffect(() => {
    if (isSortMode) setSortedCategories([...categories]);
  }, [isSortMode, categories]);

  const resetForm = useCallback(() => {
    setIsAddMode(false);
    setEditingCategory(null);
  }, []);

  const handleSubmit = (data: CategoryFormData) => {
    if (editingCategory) {
      updateCategory(
        { id: editingCategory.id, data: { name: data.name, description: data.description, chart_color: data.chartColor, badge_class: data.badgeClass, classification_type: data.classificationType } },
        { onSuccess: () => { resetForm(); refetch(); } }
      );
    } else {
      createCategory(
        { name: data.name, description: data.description, transaction_type: activeTab, chart_color: data.chartColor, badge_class: data.badgeClass, classification_type: data.classificationType },
        { onSuccess: () => { resetForm(); refetch(); } }
      );
    }
  };

  const handleDeleteConfirm = (replacementCategory: string) => {
    if (!deletingCategory) return;
    deleteCategory(
      { id: deletingCategory.id, replacementCategory, hard: false },
      { onSuccess: () => { setDeletingCategory(null); resetForm(); refetch(); } }
    );
  };

  // 드래그 앤 드롭 (마우스)
  const handleDragStart = (index: number) => {
    dragIndexRef.current = index;
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragOverIndexRef.current !== index) {
      dragOverIndexRef.current = index;
      setDragOverIndex(index);
    }
  };

  const handleDrop = (index: number) => {
    const from = dragIndexRef.current;
    if (from === null || from === index) {
      dragIndexRef.current = null;
      dragOverIndexRef.current = null;
      setDragOverIndex(null);
      return;
    }
    const next = [...sortedCategories];
    const [moved] = next.splice(from, 1);
    next.splice(index, 0, moved);
    setSortedCategories(next);
    dragIndexRef.current = null;
    dragOverIndexRef.current = null;
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    dragIndexRef.current = null;
    dragOverIndexRef.current = null;
    setDragOverIndex(null);
  };

  // 터치 드래그 앤 드롭
  const touchStartIndexRef = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const handleTouchStart = (index: number) => {
    touchStartIndexRef.current = index;
    dragIndexRef.current = index;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    e.preventDefault();
    const touch = e.touches[0];
    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    const item = el?.closest('[data-sort-index]');
    if (item) {
      const idx = parseInt((item as HTMLElement).dataset.sortIndex ?? '-1');
      if (idx >= 0 && dragOverIndexRef.current !== idx) {
        dragOverIndexRef.current = idx;
        setDragOverIndex(idx);
      }
    }
  };

  const handleTouchEnd = () => {
    const from = dragIndexRef.current;
    const to = dragOverIndexRef.current;
    if (from !== null && to !== null && from !== to) {
      const next = [...sortedCategories];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      setSortedCategories(next);
    }
    dragIndexRef.current = null;
    dragOverIndexRef.current = null;
    touchStartIndexRef.current = null;
    setDragOverIndex(null);
  };

  const handleSaveSortOrder = () => {
    const newOrders = sortedCategories.map((cat, i) => ({ id: cat.id, display_order: i }));
    reorderCategories(newOrders, {
      onSuccess: () => { setIsSortMode(false); refetch(); },
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-3 py-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }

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

  const displayList = isSortMode ? sortedCategories : categories;

  return (
    <div className="py-2">
      {/* 탭 */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => { setActiveTab('expense'); resetForm(); setIsSortMode(false); }}
          className={`flex-1 py-2.5 text-sm font-medium rounded-xl transition-colors ${
            activeTab === 'expense' ? 'bg-brand-primary text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          <ArrowDownCircle className="w-4 h-4 inline mr-1" />
          지출 ({categories.filter(c => c.transaction_type === 'expense').length || '...'})
        </button>
        <button
          onClick={() => { setActiveTab('income'); resetForm(); setIsSortMode(false); }}
          className={`flex-1 py-2.5 text-sm font-medium rounded-xl transition-colors ${
            activeTab === 'income' ? `${ui.income.bgStrong} text-white` : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          <ArrowUpCircle className="w-4 h-4 inline mr-1" />
          소득 ({categories.filter(c => c.transaction_type === 'income').length || '...'})
        </button>
      </div>

      {/* 헤더 */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="font-medium text-slate-900">
            {activeTab === 'expense' ? '지출 카테고리' : '소득 카테고리'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isSortMode ? '드래그하여 순서를 변경하세요' : '항목을 탭하면 수정할 수 있습니다'}
          </p>
        </div>
        <div className="flex gap-2">
          {!isSortMode && (
            <>
              <button
                onClick={() => { setIsSortMode(true); resetForm(); }}
                disabled={categories.length < 2}
                className="p-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 disabled:opacity-30"
                title="순서 변경"
              >
                <ArrowUpDown className="w-4 h-4" />
              </button>
              <button
                onClick={() => { setIsAddMode(true); setEditingCategory(null); }}
                disabled={isAddMode}
                className="p-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primary-hover disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
              </button>
            </>
          )}
          {isSortMode && (
            <>
              <button
                onClick={() => setIsSortMode(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                취소
              </button>
              <button
                onClick={handleSaveSortOrder}
                disabled={isReordering}
                className="px-3 py-1.5 text-xs font-medium text-white bg-brand-primary rounded-lg hover:bg-brand-primary-hover disabled:opacity-50 flex items-center gap-1"
              >
                {isReordering ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                저장
              </button>
            </>
          )}
        </div>
      </div>

      {/* 추가/수정 폼 */}
      {isAddMode && (
        <CategoryForm
          category={editingCategory}
          isLoading={isCreating || isUpdating}
          onSubmit={handleSubmit}
          onCancel={resetForm}
          onDelete={editingCategory ? () => setDeletingCategory(editingCategory) : undefined}
          isDeleting={isDeleting}
        />
      )}

      {/* 카테고리 목록 */}
      <div className="space-y-2" ref={listRef}>
        {displayList.map((category, index) => {
          const isEditing = editingCategory?.id === category.id && isAddMode;
          if (isEditing) return null; // 수정 폼이 위에 표시됨

          return (
            <div
              key={category.id}
              data-sort-index={index}
              draggable={isSortMode}
              onDragStart={isSortMode ? () => handleDragStart(index) : undefined}
              onDragOver={isSortMode ? (e) => handleDragOver(e, index) : undefined}
              onDrop={isSortMode ? () => handleDrop(index) : undefined}
              onDragEnd={isSortMode ? handleDragEnd : undefined}
              onTouchStart={isSortMode ? () => handleTouchStart(index) : undefined}
              onTouchMove={isSortMode ? handleTouchMove : undefined}
              onTouchEnd={isSortMode ? handleTouchEnd : undefined}
              onClick={!isSortMode ? () => { setEditingCategory(category); setIsAddMode(true); } : undefined}
              className={`flex items-center gap-3 p-3 rounded-xl border transition-all select-none ${
                isSortMode
                  ? dragOverIndex === index
                    ? 'border-brand-primary bg-blue-50 shadow-md'
                    : 'border-slate-200 bg-slate-50 cursor-grab active:cursor-grabbing'
                  : 'border-transparent bg-slate-50 hover:bg-slate-100 cursor-pointer hover:border-slate-200'
              }`}
            >
              {/* 드래그 핸들 (sort 모드) */}
              {isSortMode && (
                <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
              )}

              {/* 색상 원 */}
              <div
                className="w-8 h-8 rounded-full shrink-0 border-2 border-white shadow-sm"
                style={{ backgroundColor: category.chart_color }}
              />

              {/* 카테고리 정보 */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-medium text-slate-900 text-sm truncate">{category.name}</span>
                  {category.is_system && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-blue-100 text-blue-600">기본</Badge>
                  )}
                  {category.classification_type === 'ai' && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-indigo-100 text-indigo-600">AI</Badge>
                  )}
                </div>
                {category.description && (
                  <p className="text-xs text-slate-400 mt-0.5 truncate">{category.description}</p>
                )}
              </div>

              {/* 배지 미리보기 */}
              <span className={`px-2 py-0.5 text-xs rounded-full shrink-0 ${category.badge_class}`}>
                {category.name}
              </span>
            </div>
          );
        })}
      </div>

      {/* 빈 상태 */}
      {categories.length === 0 && !isAddMode && (
        <div className="py-12 text-center text-slate-400">
          <Layers className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p className="text-sm">등록된 카테고리가 없습니다</p>
          <button onClick={() => setIsAddMode(true)} className="mt-2 text-sm text-brand-primary hover:underline">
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
