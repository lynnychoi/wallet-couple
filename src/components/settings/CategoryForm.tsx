/**
 * 카테고리 생성/수정 폼
 * 2단계 색상 피커 (계열 → 톤) + 삭제 기능 포함
 */

'use client';

import { useState, useEffect } from 'react';
import { Loader2, Check, Sparkles, Trash2, AlertTriangle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import type { DynamicCategory } from '@/hooks/useCategories';
import { COLOR_FAMILIES, type ColorPreset } from '@/constants/colors/color-presets';

export interface CategoryFormData {
  name: string;
  description: string;
  chartColor: string;
  badgeClass: string;
  classificationType: 'ai' | 'manual';
}

interface CategoryFormProps {
  category?: DynamicCategory | null;
  isLoading?: boolean;
  onSubmit: (data: CategoryFormData) => void;
  onCancel: () => void;
  onDelete?: () => void;
  isDeleting?: boolean;
}

export function CategoryForm({
  category,
  isLoading = false,
  onSubmit,
  onCancel,
  onDelete,
  isDeleting = false,
}: CategoryFormProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [classificationType, setClassificationType] = useState<'ai' | 'manual'>('manual');
  const [selectedFamilyId, setSelectedFamilyId] = useState<string>(COLOR_FAMILIES[0].id);
  const [selectedPreset, setSelectedPreset] = useState<ColorPreset>(COLOR_FAMILIES[0].tones[2]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const selectedFamily = COLOR_FAMILIES.find(f => f.id === selectedFamilyId) ?? COLOR_FAMILIES[0];

  useEffect(() => {
    if (category) {
      setName(category.name);
      setDescription(category.description || '');
      setClassificationType(category.classification_type);

      // 기존 색상에서 계열 + 톤 찾기
      const matchedFamily = COLOR_FAMILIES.find(f =>
        f.tones.some(t => t.color === category.chart_color)
      );
      if (matchedFamily) {
        setSelectedFamilyId(matchedFamily.id);
        const tone = matchedFamily.tones.find(t => t.color === category.chart_color);
        setSelectedPreset(tone ?? matchedFamily.tones[2]);
      } else {
        // 매칭 안 되면 현재 색상을 커스텀으로 처리
        setSelectedFamilyId(COLOR_FAMILIES[0].id);
        setSelectedPreset({ color: category.chart_color, badge: category.badge_class, name: '현재 색상' });
      }
    } else {
      setName('');
      setDescription('');
      setClassificationType('manual');
      setSelectedFamilyId(COLOR_FAMILIES[5].id); // 에메랄드 기본
      setSelectedPreset(COLOR_FAMILIES[5].tones[2]);
    }
    setShowDeleteConfirm(false);
  }, [category]);

  const handleFamilySelect = (familyId: string) => {
    setSelectedFamilyId(familyId);
    const family = COLOR_FAMILIES.find(f => f.id === familyId)!;
    setSelectedPreset(family.tones[2]); // 기본으로 중간 톤 선택
  };

  const handleSubmit = () => {
    if (!name.trim()) return;
    onSubmit({
      name: name.trim(),
      description: description.trim(),
      chartColor: selectedPreset.color,
      badgeClass: selectedPreset.badge,
      classificationType,
    });
  };

  const isValid = name.trim().length > 0;

  return (
    <div className="mb-4 p-4 bg-white border border-slate-200 rounded-xl space-y-4 shadow-sm">
      <h3 className="font-semibold text-slate-900">
        {category ? '카테고리 수정' : '새 카테고리 추가'}
      </h3>

      {/* 카테고리명 */}
      <div>
        <label className="block text-xs font-medium text-slate-500 mb-1">카테고리명 *</label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="예: 병원, 여행, 반려동물"
          className="rounded-xl"
          maxLength={20}
          autoFocus
        />
      </div>

      {/* 설명 */}
      <div>
        <label className="block text-xs font-medium text-slate-500 mb-1">설명 (AI 분류용)</label>
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="예: 병원, 약국, 의원 방문"
          className="rounded-xl"
          maxLength={100}
        />
        <p className="text-[10px] text-slate-400 mt-1">업로드 시 AI 자동 분류에 사용됩니다</p>
      </div>

      {/* 색상 선택 - 2단계 */}
      <div>
        <label className="block text-xs font-medium text-slate-500 mb-2">색상 선택 *</label>

        {/* 1단계: 색상 계열 */}
        <div className="flex flex-wrap gap-2 mb-3">
          {COLOR_FAMILIES.map((family) => (
            <button
              key={family.id}
              type="button"
              onClick={() => handleFamilySelect(family.id)}
              className={`w-7 h-7 rounded-full border-2 transition-all hover:scale-110 ${
                selectedFamilyId === family.id
                  ? 'border-slate-800 scale-110 shadow-md'
                  : 'border-white shadow-sm'
              }`}
              style={{ backgroundColor: family.representative }}
              title={family.name}
            />
          ))}
        </div>

        {/* 2단계: 선택된 계열의 톤 */}
        <div className="flex items-center gap-2 pl-1">
          <span className="text-[11px] text-slate-400 shrink-0">{selectedFamily.name}</span>
          <div className="flex gap-2">
            {selectedFamily.tones.map((tone) => (
              <button
                key={tone.color}
                type="button"
                onClick={() => setSelectedPreset(tone)}
                className={`w-8 h-8 rounded-full border-2 transition-all hover:scale-110 ${
                  selectedPreset.color === tone.color
                    ? 'border-slate-800 scale-110 shadow-md'
                    : 'border-white shadow-sm'
                }`}
                style={{ backgroundColor: tone.color }}
                title={tone.name}
              >
                {selectedPreset.color === tone.color && (
                  <Check
                    className="w-3.5 h-3.5 absolute inset-0 m-auto"
                    style={{ color: tone.color < '#888888' ? 'white' : '#374151' }}
                  />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* 미리보기 */}
        <div className="mt-2.5 flex items-center gap-2">
          <span className="text-xs text-slate-400">미리보기</span>
          <div className="flex items-center gap-2">
            <div
              className="w-5 h-5 rounded-full border-2 border-white shadow-sm"
              style={{ backgroundColor: selectedPreset.color }}
            />
            <span className={`px-2 py-0.5 text-xs rounded-full ${selectedPreset.badge}`}>
              {name || '카테고리'}
            </span>
          </div>
        </div>
      </div>

      {/* 분류 방식 */}
      <div>
        <label className="block text-xs font-medium text-slate-500 mb-2">분류 방식</label>
        <div className="flex items-center gap-4">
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
              AI 자동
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
            <span className="text-sm">수동</span>
          </label>
        </div>
      </div>

      {/* 저장/취소 버튼 */}
      <div className="flex gap-2 pt-1">
        <button
          onClick={onCancel}
          className="flex-1 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200"
        >
          취소
        </button>
        <button
          onClick={handleSubmit}
          disabled={!isValid || isLoading}
          className="flex-1 py-2.5 text-sm font-medium text-white bg-brand-primary rounded-xl hover:bg-brand-primary-hover disabled:opacity-50"
        >
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : category ? '수정' : '추가'}
        </button>
      </div>

      {/* 삭제 영역 (수정 모드에서만) */}
      {category && onDelete && (
        <div className="pt-2 border-t border-slate-100">
          {!showDeleteConfirm ? (
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-500 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              이 카테고리 삭제
            </button>
          ) : (
            <div className="bg-red-50 rounded-xl p-3 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <p className="text-xs text-red-700">
                  삭제하면 이 카테고리로 분류된 거래 내역은 다른 카테고리로 이동됩니다. 계속하시겠어요?
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg"
                >
                  취소
                </button>
                <button
                  onClick={onDelete}
                  disabled={isDeleting}
                  className="flex-1 py-1.5 text-xs font-medium text-white bg-red-500 rounded-lg hover:bg-red-600 disabled:opacity-50"
                >
                  {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin mx-auto" /> : '삭제'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
