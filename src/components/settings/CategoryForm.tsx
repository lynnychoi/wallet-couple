/**
 * 카테고리 생성/수정 폼 컴포넌트
 */

'use client';

import { useState, useEffect } from 'react';
import { Loader2, Check, Sparkles } from 'lucide-react';
import { Input } from '@/components/ui/input';
import type { DynamicCategory } from '@/hooks/useCategories';
import type { ColorPreset } from '@/constants/colors';

export interface CategoryFormData {
  name: string;
  description: string;
  chartColor: string;
  badgeClass: string;
  classificationType: 'ai' | 'manual';
}

interface CategoryFormProps {
  /** 수정할 카테고리 (없으면 생성 모드) */
  category?: DynamicCategory | null;
  /** 색상 프리셋 목록 */
  colorPresets: readonly ColorPreset[];
  /** 로딩 상태 */
  isLoading?: boolean;
  /** 제출 핸들러 */
  onSubmit: (data: CategoryFormData) => void;
  /** 취소 핸들러 */
  onCancel: () => void;
}

export function CategoryForm({
  category,
  colorPresets,
  isLoading = false,
  onSubmit,
  onCancel,
}: CategoryFormProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<ColorPreset | null>(null);
  const [classificationType, setClassificationType] = useState<'ai' | 'manual'>('manual');

  // 카테고리 데이터로 폼 초기화
  useEffect(() => {
    if (category) {
      setName(category.name);
      setDescription(category.description || '');
      setClassificationType(category.classification_type);

      // 기존 색상과 매칭되는 프리셋 찾기
      const matchingPreset = colorPresets.find(
        (p) => p.color === category.chart_color
      );
      setSelectedPreset(matchingPreset || colorPresets[0]);
    } else {
      setName('');
      setDescription('');
      setClassificationType('manual');
      setSelectedPreset(colorPresets[0]);
    }
  }, [category, colorPresets]);

  const handleSubmit = () => {
    if (!name.trim() || !selectedPreset) return;

    onSubmit({
      name: name.trim(),
      description: description.trim(),
      chartColor: selectedPreset.color,
      badgeClass: selectedPreset.badge,
      classificationType,
    });
  };

  const isValid = name.trim().length > 0 && selectedPreset !== null;

  return (
    <div className="mb-4 p-4 bg-slate-50 rounded-xl space-y-4">
      <h3 className="font-medium text-slate-900">
        {category ? '카테고리 수정' : '새 카테고리 추가'}
      </h3>

      {/* 카테고리명 */}
      <div>
        <label className="block text-xs text-slate-500 mb-1">카테고리명 *</label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="예: 식료품, 외식/커피"
          className="rounded-xl"
          maxLength={20}
        />
      </div>

      {/* 설명 (AI 분류용) */}
      <div>
        <label className="block text-xs text-slate-500 mb-1">설명 (AI 분류용)</label>
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="예: 마트, 슈퍼에서 구매한 식재료"
          className="rounded-xl"
          maxLength={100}
        />
        <p className="text-[10px] text-slate-400 mt-1">
          AI가 자동 분류할 때 참고하는 설명입니다
        </p>
      </div>

      {/* 색상 선택 */}
      <div>
        <label className="block text-xs text-slate-500 mb-2">색상 선택 *</label>
        <div className="flex flex-wrap gap-2">
          {colorPresets.map((preset) => (
            <button
              key={preset.color}
              type="button"
              onClick={() => setSelectedPreset(preset)}
              className={`relative w-8 h-8 rounded-full border-2 transition-all ${
                selectedPreset?.color === preset.color
                  ? 'border-slate-900 scale-110'
                  : 'border-white hover:scale-105'
              }`}
              style={{ backgroundColor: preset.color }}
              title={preset.name}
            >
              {selectedPreset?.color === preset.color && (
                <Check className="w-4 h-4 text-white absolute inset-0 m-auto" />
              )}
            </button>
          ))}
        </div>

        {/* 선택된 색상 미리보기 */}
        {selectedPreset && (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-xs text-slate-500">미리보기:</span>
            <span className={`px-2 py-0.5 text-xs rounded-full ${selectedPreset.badge}`}>
              {name || '카테고리'}
            </span>
          </div>
        )}
      </div>

      {/* AI 분류 여부 */}
      <div>
        <label className="block text-xs text-slate-500 mb-2">분류 방식</label>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="classificationType"
              checked={classificationType === 'ai'}
              onChange={() => setClassificationType('ai')}
              className="w-4 h-4 text-brand-primary"
            />
            <span className="text-sm flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-purple-500" />
              AI 자동 분류
            </span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="classificationType"
              checked={classificationType === 'manual'}
              onChange={() => setClassificationType('manual')}
              className="w-4 h-4 text-brand-primary"
            />
            <span className="text-sm">수동 분류</span>
          </label>
        </div>
        <p className="text-[10px] text-slate-400 mt-1">
          AI 자동 분류를 선택하면 업로드 시 AI가 자동으로 분류합니다
        </p>
      </div>

      {/* 버튼 */}
      <div className="flex gap-2 pt-2">
        <button
          onClick={onCancel}
          className="flex-1 py-2.5 text-sm font-medium text-slate-600 bg-white border rounded-xl hover:bg-slate-50"
        >
          취소
        </button>
        <button
          onClick={handleSubmit}
          disabled={!isValid || isLoading}
          className="flex-1 py-2.5 text-sm font-medium text-white bg-brand-primary rounded-xl hover:bg-brand-primary-hover disabled:opacity-50"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin mx-auto" />
          ) : category ? (
            '수정'
          ) : (
            '추가'
          )}
        </button>
      </div>
    </div>
  );
}
