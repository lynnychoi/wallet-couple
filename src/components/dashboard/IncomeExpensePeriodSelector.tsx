/**
 * 기간 선택 컴포넌트 (3개월, 6개월, 12개월, 직접입력)
 */

'use client';

import { useRef, useEffect } from 'react';
import { ui } from '@/constants/colors';

type PresetPeriod = '3' | '6' | '12';

interface IncomeExpensePeriodSelectorProps {
  period: string;
  onPeriodChange: (period: string) => void;
  showCustomInput: boolean;
  onShowCustomInputChange: (show: boolean) => void;
  customValue: string;
  onCustomValueChange: (value: string) => void;
  onCustomSubmit: () => void;
}

export function IncomeExpensePeriodSelector({
  period,
  onPeriodChange,
  showCustomInput,
  onShowCustomInputChange,
  customValue,
  onCustomValueChange,
  onCustomSubmit,
}: IncomeExpensePeriodSelectorProps) {
  const customInputRef = useRef<HTMLInputElement>(null);
  const isPresetPeriod = ['3', '6', '12'].includes(period);

  // 직접입력 모드가 활성화되면 입력창에 포커스
  useEffect(() => {
    if (showCustomInput && customInputRef.current) {
      customInputRef.current.focus();
    }
  }, [showCustomInput]);

  return (
    <div className="flex gap-1 items-center">
      {(['3', '6', '12'] as PresetPeriod[]).map((p) => (
        <button
          key={p}
          onClick={() => {
            onPeriodChange(p);
            onShowCustomInputChange(false);
          }}
          className={`px-2 py-0.5 text-xs rounded-md transition-colors ${
            period === p && !showCustomInput
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          {p}개월
        </button>
      ))}
      {showCustomInput ? (
        <div className="flex items-center gap-1">
          <input
            ref={customInputRef}
            type="number"
            min="1"
            max="24"
            value={customValue}
            onChange={(e) => onCustomValueChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onCustomSubmit();
              if (e.key === 'Escape') {
                onShowCustomInputChange(false);
                onCustomValueChange('');
              }
            }}
            onBlur={() => {
              if (!customValue) onShowCustomInputChange(false);
            }}
            className={`w-12 px-1.5 py-0.5 text-xs rounded-md border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500`}
            placeholder="1-24"
          />
          <button
            onClick={onCustomSubmit}
            className={`px-1.5 py-0.5 text-xs ${ui.expense.bgStrong} text-white rounded-md ${ui.expense.bgStrongHover}`}
          >
            확인
          </button>
        </div>
      ) : (
        <button
          onClick={() => onShowCustomInputChange(true)}
          className={`px-2 py-0.5 text-xs rounded-md transition-colors ${
            !isPresetPeriod
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          {!isPresetPeriod ? `${period}개월` : '직접입력'}
        </button>
      )}
    </div>
  );
}
