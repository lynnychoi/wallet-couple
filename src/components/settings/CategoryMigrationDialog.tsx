/**
 * 카테고리 삭제 시 거래 마이그레이션 다이얼로그
 */

'use client';

import { useState, useEffect } from 'react';
import { Loader2, AlertTriangle, ArrowRight } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import type { DynamicCategory } from '@/hooks/useCategories';

interface CategoryMigrationDialogProps {
  /** 삭제할 카테고리 */
  category: DynamicCategory;
  /** 대체 가능한 카테고리 목록 */
  categories: DynamicCategory[];
  /** 로딩 상태 */
  isLoading?: boolean;
  /** 확인 핸들러 */
  onConfirm: (replacementCategory: string) => void;
  /** 취소 핸들러 */
  onCancel: () => void;
}

export function CategoryMigrationDialog({
  category,
  categories,
  isLoading = false,
  onConfirm,
  onCancel,
}: CategoryMigrationDialogProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [transactionCount, setTransactionCount] = useState<number | null>(null);
  const [isLoadingCount, setIsLoadingCount] = useState(true);

  // 거래 수 조회
  useEffect(() => {
    const fetchCount = async () => {
      try {
        const res = await fetch(`/api/categories/${category.id}?includeCount=true`);
        const json = await res.json();
        if (json.success && json.data) {
          setTransactionCount(json.data.transactionCount || 0);
        }
      } catch {
        setTransactionCount(0);
      } finally {
        setIsLoadingCount(false);
      }
    };

    fetchCount();
  }, [category.id]);

  // 기본 선택: '기타' 또는 첫 번째 카테고리
  useEffect(() => {
    const defaultCategory = categories.find(c => c.name === '기타') || categories[0];
    if (defaultCategory) {
      setSelectedCategory(defaultCategory.name);
    }
  }, [categories]);

  const handleConfirm = () => {
    if (!selectedCategory) return;
    onConfirm(selectedCategory);
  };

  return (
    <Dialog open={true} onOpenChange={() => onCancel()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-sm mx-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            카테고리 삭제
          </DialogTitle>
          <DialogDescription className="text-sm text-slate-500 mt-1">
            <span className="font-medium text-slate-900">{category.name}</span> 카테고리를 삭제합니다
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* 영향받는 거래 수 */}
          <div className="p-3 bg-amber-50 rounded-xl border border-amber-100">
            {isLoadingCount ? (
              <div className="flex items-center gap-2 text-amber-700">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm">거래 수 확인 중...</span>
              </div>
            ) : transactionCount === 0 ? (
              <p className="text-sm text-amber-700">
                이 카테고리에 해당하는 거래가 없습니다.
              </p>
            ) : (
              <p className="text-sm text-amber-700">
                <span className="font-bold">{transactionCount}건</span>의 거래가 이 카테고리에 속해 있습니다.
                <br />
                삭제 시 아래 선택한 카테고리로 이동됩니다.
              </p>
            )}
          </div>

          {/* 대체 카테고리 선택 */}
          {(transactionCount ?? 0) > 0 && (
            <div>
              <label className="block text-xs text-slate-500 mb-2">
                거래를 이동할 카테고리 선택
              </label>
              <div className="flex items-center gap-2 mb-3">
                <span className={`px-2 py-0.5 text-xs rounded-full ${category.badge_class}`}>
                  {category.name}
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
                <span className="text-sm text-slate-500">?</span>
              </div>

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border rounded-xl bg-white focus:ring-2 focus:ring-brand-primary focus:border-brand-primary"
              >
                <option value="">카테고리 선택</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>

              {/* 선택된 카테고리 미리보기 */}
              {selectedCategory && (
                <div className="mt-3 flex items-center gap-2">
                  <span className={`px-2 py-0.5 text-xs rounded-full ${category.badge_class}`}>
                    {category.name}
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                  {categories.find(c => c.name === selectedCategory) && (
                    <span
                      className={`px-2 py-0.5 text-xs rounded-full ${
                        categories.find(c => c.name === selectedCategory)?.badge_class
                      }`}
                    >
                      {selectedCategory}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 버튼 */}
          <div className="flex gap-2 pt-2">
            <button
              onClick={onCancel}
              disabled={isLoading}
              className="flex-1 py-2.5 text-sm font-medium text-slate-600 bg-white border rounded-xl hover:bg-slate-50 disabled:opacity-50"
            >
              취소
            </button>
            <button
              onClick={handleConfirm}
              disabled={!selectedCategory || isLoading}
              className="flex-1 py-2.5 text-sm font-medium text-white bg-red-500 rounded-xl hover:bg-red-600 disabled:opacity-50"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
              ) : (
                '삭제'
              )}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
