/**
 * 카테고리 편집 팝업
 * 기존 카테고리의 이름과 색상을 수정하는 폼
 */

'use client';

import { useState, useEffect, useMemo } from 'react';
import { Loader2, Check, X, AlertCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useUpdateCategory, useMigrateTransactions, type DynamicCategory } from '@/hooks/useCategories';
import { getColorPresets, type ColorPreset, EXPENSE_COLOR_PRESETS, INCOME_COLOR_PRESETS } from '@/constants/colors';
import { useQueryClient } from '@tanstack/react-query';
import type { TransactionType } from '@/types';

interface CategoryEditPopupProps {
  /** 팝업 표시 여부 */
  isOpen: boolean;
  /** 팝업 닫기 콜백 */
  onClose: () => void;
  /** 편집할 카테고리 정보 */
  category: DynamicCategory;
  /** 편집 완료 콜백 */
  onSuccess?: () => void;
}

/**
 * 색상값으로 프리셋 찾기
 */
function findPresetByColor(color: string, transactionType: TransactionType): ColorPreset | null {
  const presets = transactionType === 'income' ? INCOME_COLOR_PRESETS : EXPENSE_COLOR_PRESETS;
  return presets.find((p) => p.color === color) || null;
}

export function CategoryEditPopup({
  isOpen,
  onClose,
  category,
  onSuccess,
}: CategoryEditPopupProps) {
  const [name, setName] = useState(category.name);
  const [selectedPreset, setSelectedPreset] = useState<ColorPreset | null>(
    findPresetByColor(category.chart_color, category.transaction_type)
  );
  const [error, setError] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const { mutateAsync: updateCategory, isPending: isUpdating } = useUpdateCategory();
  const { mutateAsync: migrateTransactions, isPending: isMigrating } = useMigrateTransactions();

  const colorPresets = getColorPresets(category.transaction_type);
  const isPending = isUpdating || isMigrating;

  // 카테고리가 변경되면 폼 상태 초기화
  useEffect(() => {
    setName(category.name);
    setSelectedPreset(findPresetByColor(category.chart_color, category.transaction_type));
    setError(null);
  }, [category]);

  // 변경 사항 있는지 확인
  const hasChanges = useMemo(() => {
    const nameChanged = name.trim() !== category.name;
    const colorChanged = selectedPreset?.color !== category.chart_color;
    return nameChanged || colorChanged;
  }, [name, selectedPreset, category]);

  const handleSubmit = async () => {
    if (!name.trim() || !selectedPreset || !hasChanges) return;

    setError(null);
    const newName = name.trim();
    const nameChanged = newName !== category.name;

    try {
      // 1. 카테고리 정보 업데이트
      await updateCategory({
        id: category.id,
        data: {
          name: nameChanged ? newName : undefined,
          chart_color: selectedPreset.color,
          badge_class: selectedPreset.badge,
        },
      });

      // 2. 이름이 변경되면 거래 카테고리 일괄 변경
      if (nameChanged) {
        await migrateTransactions({
          fromCategory: category.name,
          toCategory: newName,
          owner: category.owner || undefined,
        });

        // 거래 목록 갱신
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
      }

      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '카테고리 수정에 실패했습니다.');
    }
  };

  const isValid = name.trim().length > 0 && selectedPreset !== null && hasChanges;

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-[calc(100%-2rem)] max-w-sm mx-auto bg-white rounded-2xl shadow-xl p-4 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between">
          <h3 className="font-medium text-slate-900">카테고리 편집</h3>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 이름 입력 */}
        <div>
          <label className="block text-xs text-slate-500 mb-1">카테고리명</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="카테고리명"
            className="rounded-xl"
            maxLength={20}
            autoFocus
          />
        </div>

        {/* 색상 선택 */}
        <div>
          <label className="block text-xs text-slate-500 mb-2">색상</label>
          <div className="flex flex-wrap gap-2">
            {colorPresets.map((preset) => (
              <button
                key={preset.color}
                type="button"
                onClick={() => setSelectedPreset(preset)}
                className={`relative w-7 h-7 rounded-full border-2 transition-all ${
                  selectedPreset?.color === preset.color
                    ? 'border-slate-900 scale-110'
                    : 'border-white hover:scale-105'
                }`}
                style={{ backgroundColor: preset.color }}
                title={preset.name}
              >
                {selectedPreset?.color === preset.color && (
                  <Check className="w-3.5 h-3.5 text-white absolute inset-0 m-auto" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* 미리보기 */}
        {selectedPreset && name && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">미리보기:</span>
            <span className={`px-2 py-0.5 text-xs rounded-full ${selectedPreset.badge}`}>
              {name}
            </span>
          </div>
        )}

        {/* 에러 메시지 */}
        {error && (
          <div className="flex items-center gap-2 p-2 bg-red-50 rounded-lg text-red-600 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 버튼 */}
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200"
          >
            취소
          </button>
          <button
            onClick={handleSubmit}
            disabled={!isValid || isPending}
            className="flex-1 py-2 text-sm font-medium text-white bg-brand-primary rounded-xl hover:bg-brand-primary-hover disabled:opacity-50"
          >
            {isPending ? (
              <Loader2 className="w-4 h-4 animate-spin mx-auto" />
            ) : (
              '저장'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
