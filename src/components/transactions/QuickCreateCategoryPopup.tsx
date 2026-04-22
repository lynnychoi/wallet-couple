/**
 * 빠른 카테고리 생성 팝업
 * EditModal에서 사용하는 간소화된 카테고리 생성 폼
 */

'use client';

import { useState } from 'react';
import { Loader2, Check, X, AlertCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useCreateCategory } from '@/hooks/useCategories';
import { COLOR_FAMILIES, type ColorPreset } from '@/constants/colors/color-presets';
import type { TransactionType, Owner } from '@/types';

interface QuickCreateCategoryPopupProps {
  transactionType: TransactionType;
  onCreated: (categoryName: string) => void;
  onCancel: () => void;
  owner?: Owner | null;
  merchantName?: string;
}

export function QuickCreateCategoryPopup({
  transactionType,
  onCreated,
  onCancel,
  owner,
}: QuickCreateCategoryPopupProps) {
  const [name, setName] = useState('');
  const [selectedFamilyId, setSelectedFamilyId] = useState<string>(COLOR_FAMILIES[5].id); // 에메랄드 기본
  const [selectedPreset, setSelectedPreset] = useState<ColorPreset>(COLOR_FAMILIES[5].tones[2]);
  const [error, setError] = useState<string | null>(null);

  const { mutate: createCategory, isPending } = useCreateCategory();
  const selectedFamily = COLOR_FAMILIES.find(f => f.id === selectedFamilyId) ?? COLOR_FAMILIES[5];

  const handleFamilySelect = (familyId: string) => {
    setSelectedFamilyId(familyId);
    const family = COLOR_FAMILIES.find(f => f.id === familyId)!;
    setSelectedPreset(family.tones[2]);
  };

  const handleSubmit = () => {
    if (!name.trim()) return;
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
        onSuccess: () => onCreated(name.trim()),
        onError: (err) => setError(err.message || '카테고리 생성에 실패했습니다.'),
      }
    );
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div
        className="w-[calc(100%-2rem)] max-w-sm mx-auto bg-white rounded-2xl shadow-xl p-4 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-medium text-slate-900">새 카테고리</h3>
          <button onClick={onCancel} className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 이름 */}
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

        {/* 색상 선택 - 2단계 */}
        <div>
          <label className="block text-xs text-slate-500 mb-2">색상</label>

          {/* 1단계: 계열 */}
          <div className="flex flex-wrap gap-2 mb-2.5">
            {COLOR_FAMILIES.map((family) => (
              <button
                key={family.id}
                type="button"
                onClick={() => handleFamilySelect(family.id)}
                className={`w-6 h-6 rounded-full border-2 transition-all hover:scale-110 ${
                  selectedFamilyId === family.id ? 'border-slate-800 scale-110 shadow' : 'border-white shadow-sm'
                }`}
                style={{ backgroundColor: family.representative }}
                title={family.name}
              />
            ))}
          </div>

          {/* 2단계: 톤 */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 shrink-0">{selectedFamily.name}</span>
            <div className="flex gap-2">
              {selectedFamily.tones.map((tone) => (
                <button
                  key={tone.color}
                  type="button"
                  onClick={() => setSelectedPreset(tone)}
                  className={`relative w-7 h-7 rounded-full border-2 transition-all hover:scale-110 ${
                    selectedPreset.color === tone.color ? 'border-slate-800 scale-110 shadow' : 'border-white shadow-sm'
                  }`}
                  style={{ backgroundColor: tone.color }}
                >
                  {selectedPreset.color === tone.color && (
                    <Check className="w-3.5 h-3.5 text-white absolute inset-0 m-auto" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 미리보기 */}
        {name && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">미리보기:</span>
            <span className={`px-2 py-0.5 text-xs rounded-full ${selectedPreset.badge}`}>{name}</span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 p-2 bg-red-50 rounded-lg text-red-600 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={onCancel}
            className="flex-1 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200"
          >
            취소
          </button>
          <button
            onClick={handleSubmit}
            disabled={!name.trim() || isPending}
            className="flex-1 py-2 text-sm font-medium text-white bg-brand-primary rounded-xl hover:bg-brand-primary-hover disabled:opacity-50"
          >
            {isPending ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : '추가'}
          </button>
        </div>
      </div>
    </div>
  );
}
