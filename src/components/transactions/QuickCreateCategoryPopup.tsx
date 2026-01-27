/**
 * 빠른 카테고리 생성 팝업
 * EditModal에서 사용하는 간소화된 카테고리 생성 폼
 */

'use client';

import { useState, useEffect } from 'react';
import { Loader2, Check, X, AlertCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useCreateCategory } from '@/hooks/useCategories';
import { getColorPresets, type ColorPreset } from '@/constants/colors';
import type { TransactionType, Owner } from '@/types';

interface QuickCreateCategoryPopupProps {
  /** 거래 유형 (지출/소득) */
  transactionType: TransactionType;
  /** 생성 완료 시 콜백 */
  onCreated: (categoryName: string) => void;
  /** 취소 콜백 */
  onCancel: () => void;
  /** 소유자 (2인 계정에서 사용) */
  owner?: Owner | null;
  /** 이용처명 (카테고리 매핑용) */
  merchantName?: string;
}

export function QuickCreateCategoryPopup({
  transactionType,
  onCreated,
  onCancel,
  owner,
  merchantName,
}: QuickCreateCategoryPopupProps) {
  const [name, setName] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<ColorPreset | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { mutate: createCategory, isPending } = useCreateCategory();
  const colorPresets = getColorPresets(transactionType);

  // 기본 색상 선택
  useEffect(() => {
    setSelectedPreset(colorPresets[0]);
  }, [colorPresets]);

  const handleSubmit = async () => {
    if (!name.trim() || !selectedPreset) return;

    setError(null);

    createCategory(
      {
        name: name.trim(),
        transaction_type: transactionType,
        chart_color: selectedPreset.color,
        badge_class: selectedPreset.badge,
        classification_type: 'manual',
        owner: owner || undefined,
      },
      {
        onSuccess: () => {
          // 카테고리 생성 성공 시 바로 콜백 호출
          // 매핑 저장은 EditModal에서 "수정 완료" 시 처리됨
          onCreated(name.trim());
        },
        onError: (err) => {
          setError(err.message || '카테고리 생성에 실패했습니다.');
        },
      }
    );
  };

  const isValid = name.trim().length > 0 && selectedPreset !== null;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div
        className="w-[calc(100%-2rem)] max-w-sm mx-auto bg-white rounded-2xl shadow-xl p-4 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between">
          <h3 className="font-medium text-slate-900">새 카테고리</h3>
          <button
            onClick={onCancel}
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
            placeholder="새 카테고리명"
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
            onClick={onCancel}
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
              '추가'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
