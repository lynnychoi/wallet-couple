/**
 * 기간 선택 컴포넌트 (3개월, 6개월, 12개월, 직접 지정)
 */

'use client';

import { useState, useEffect } from 'react';
import { brand } from '@/constants/colors';

export type PeriodType = 3 | 6 | 12 | 'custom';

interface PeriodSelectorProps {
  period: PeriodType;
  onPeriodChange: (period: PeriodType) => void;
  customStart: string;
  customEnd: string;
  onCustomRangeChange: (start: string, end: string) => void;
  yearRange: number[];
}

// 현재 날짜 기준으로 기본 기간 계산 (3개월 전 ~ 현재)
function getDefaultDateRange() {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  let startYear = currentYear;
  let startMonth = currentMonth - 2;
  if (startMonth <= 0) {
    startMonth += 12;
    startYear -= 1;
  }

  return { startYear, startMonth, endYear: currentYear, endMonth: currentMonth };
}

export function PeriodSelector({
  period,
  onPeriodChange,
  customStart,
  customEnd,
  onCustomRangeChange,
  yearRange,
}: PeriodSelectorProps) {
  const [showCustomPicker, setShowCustomPicker] = useState(false);

  // 직접 지정 팝업용 상태
  const defaultRange = getDefaultDateRange();
  const [tempStartYear, setTempStartYear] = useState(defaultRange.startYear);
  const [tempStartMonth, setTempStartMonth] = useState(defaultRange.startMonth);
  const [tempEndYear, setTempEndYear] = useState(defaultRange.endYear);
  const [tempEndMonth, setTempEndMonth] = useState(defaultRange.endMonth);

  // 직접 버튼 클릭 시 팝업 열기
  const handleOpenCustomPicker = () => {
    if (!showCustomPicker) {
      if (customStart && customEnd) {
        setTempStartYear(parseInt(customStart.slice(0, 4)));
        setTempStartMonth(parseInt(customStart.slice(5)));
        setTempEndYear(parseInt(customEnd.slice(0, 4)));
        setTempEndMonth(parseInt(customEnd.slice(5)));
      } else {
        const range = getDefaultDateRange();
        setTempStartYear(range.startYear);
        setTempStartMonth(range.startMonth);
        setTempEndYear(range.endYear);
        setTempEndMonth(range.endMonth);
      }
    }
    setShowCustomPicker(!showCustomPicker);
  };

  // 직접 지정 적용
  const handleApplyCustom = () => {
    const start = `${tempStartYear}-${String(tempStartMonth).padStart(2, '0')}`;
    const end = `${tempEndYear}-${String(tempEndMonth).padStart(2, '0')}`;
    if (start <= end) {
      onCustomRangeChange(start, end);
      onPeriodChange('custom');
      setShowCustomPicker(false);
    }
  };

  const isRangeValid = `${tempStartYear}-${String(tempStartMonth).padStart(2, '0')}`
    <= `${tempEndYear}-${String(tempEndMonth).padStart(2, '0')}`;

  return (
    <>
      {/* 기간 선택 버튼 */}
      <div className="flex gap-1">
        {([3, 6, 12] as const).map((p) => (
          <button
            key={p}
            onClick={(e) => {
              e.stopPropagation();
              onPeriodChange(p);
              setShowCustomPicker(false);
            }}
            className={`px-2 py-1 text-xs font-medium rounded-lg transition-all ${
              period === p
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
            }`}
          >
            {p}개월
          </button>
        ))}
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleOpenCustomPicker();
          }}
          className={`px-2 py-1 text-xs font-medium rounded-lg transition-all ${
            period === 'custom'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
          }`}
        >
          직접
        </button>
      </div>

      {/* 직접 기간 선택 팝업 */}
      {showCustomPicker && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setShowCustomPicker(false)}
        >
          <div
            className="bg-white rounded-2xl w-[90%] max-w-sm p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900 mb-4 text-center">기간 선택</h3>

            {/* 시작 기간 */}
            <div className="mb-4">
              <label className="text-xs font-medium text-slate-500 mb-2 block">시작</label>
              <div className="flex gap-2">
                <select
                  value={tempStartYear}
                  onChange={(e) => setTempStartYear(parseInt(e.target.value))}
                  className="flex-1 px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-brand-primary"
                >
                  {yearRange.map((y) => (
                    <option key={y} value={y}>{y}년</option>
                  ))}
                </select>
                <select
                  value={tempStartMonth}
                  onChange={(e) => setTempStartMonth(parseInt(e.target.value))}
                  className="flex-1 px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-brand-primary"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>{m}월</option>
                  ))}
                </select>
              </div>
            </div>

            {/* 끝 기간 */}
            <div className="mb-5">
              <label className="text-xs font-medium text-slate-500 mb-2 block">끝</label>
              <div className="flex gap-2">
                <select
                  value={tempEndYear}
                  onChange={(e) => setTempEndYear(parseInt(e.target.value))}
                  className="flex-1 px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-brand-primary"
                >
                  {yearRange.map((y) => (
                    <option key={y} value={y}>{y}년</option>
                  ))}
                </select>
                <select
                  value={tempEndMonth}
                  onChange={(e) => setTempEndMonth(parseInt(e.target.value))}
                  className="flex-1 px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-brand-primary"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>{m}월</option>
                  ))}
                </select>
              </div>
            </div>

            {/* 기간 미리보기 */}
            <div className="text-center text-sm text-slate-500 mb-4">
              {tempStartYear}년 {tempStartMonth}월 ~ {tempEndYear}년 {tempEndMonth}월
            </div>

            {/* 버튼 */}
            <div className="flex gap-2">
              <button
                onClick={() => setShowCustomPicker(false)}
                className="flex-1 py-2.5 text-sm font-medium text-slate-500 bg-slate-100 rounded-xl hover:bg-slate-200"
              >
                취소
              </button>
              <button
                onClick={handleApplyCustom}
                disabled={!isRangeValid}
                className="flex-1 py-2.5 text-sm font-medium text-white bg-brand-primary rounded-xl hover:bg-brand-primary-hover disabled:opacity-50"
              >
                적용
              </button>
            </div>

            {/* 유효성 경고 */}
            {!isRangeValid && (
              <p className="text-xs text-red-500 text-center mt-2">시작 기간이 끝 기간보다 늦습니다</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
