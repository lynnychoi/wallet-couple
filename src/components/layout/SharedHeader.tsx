/**
 * 공통 헤더 컴포넌트
 * 월 선택, Owner 선택, 사용자 설정 드롭다운 포함
 * Design System: 토스 스타일 블루 기반
 */

'use client';

import { useRef, useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAppContext } from '@/contexts/AppContext';
import { formatYearMonth } from '@/lib/utils/format';
import { SettingsDropdown } from '@/components/settings';
import { FileUploader, type FileUploaderRef } from '@/components/transactions';
import { owner, ownerTw } from '@/constants/colors';
import { OWNER_NAMES, OWNER_ALL_LABEL } from '@/lib/ingestion/constants';

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function SharedHeader() {
  const fileUploaderRef = useRef<FileUploaderRef>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(new Date().getFullYear());

  const {
    selectedMonth,
    goToPrevMonth,
    goToNextMonth,
    setSelectedMonth,
    selectedOwner,
    setSelectedOwner,
    currentUser,
    accountMode,
  } = useAppContext();

  const [currentYear, currentMonthNum] = selectedMonth.split('-').map(Number);

  // 피커 열릴 때 선택된 달의 연도로 초기화
  const handleOpenPicker = () => {
    setPickerYear(currentYear);
    setPickerOpen(v => !v);
  };

  // 바깥 클릭 시 닫기
  useEffect(() => {
    if (!pickerOpen) return;
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [pickerOpen]);

  const handleSelectMonth = (month: number) => {
    const mm = String(month).padStart(2, '0');
    setSelectedMonth(`${pickerYear}-${mm}`);
    setPickerOpen(false);
  };

  return (
    <header className="bg-white px-4 py-3">
      <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
        {/* 월 선택기 */}
        <div className="flex items-center shrink-0 relative" ref={pickerRef}>
          <button
            onClick={goToPrevMonth}
            className="p-1.5 rounded-lg hover:bg-slate-100 active:scale-95 transition-all"
          >
            <ChevronLeft className="w-5 h-5 text-slate-500" />
          </button>
          <button
            onClick={handleOpenPicker}
            className="text-base font-bold tracking-tight text-slate-900 min-w-[90px] text-center px-1 py-1 rounded-lg hover:bg-slate-100 transition-colors"
          >
            {formatYearMonth(selectedMonth)}
          </button>
          <button
            onClick={goToNextMonth}
            className="p-1.5 rounded-lg hover:bg-slate-100 active:scale-95 transition-all"
          >
            <ChevronRight className="w-5 h-5 text-slate-500" />
          </button>

          {/* 연/월 피커 팝오버 */}
          {pickerOpen && (
            <div className="absolute top-full left-0 mt-1 z-50 bg-white rounded-2xl shadow-xl border border-slate-100 p-3 w-52">
              {/* 연도 선택 */}
              <div className="flex items-center justify-between mb-3">
                <button
                  onClick={() => setPickerYear(y => y - 1)}
                  className="p-1 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4 text-slate-500" />
                </button>
                <span className="text-sm font-bold text-slate-900">{pickerYear}년</span>
                <button
                  onClick={() => setPickerYear(y => y + 1)}
                  className="p-1 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </button>
              </div>

              {/* 월 그리드 */}
              <div className="grid grid-cols-4 gap-1">
                {MONTHS.map(m => {
                  const isSelected = pickerYear === currentYear && m === currentMonthNum;
                  return (
                    <button
                      key={m}
                      onClick={() => handleSelectMonth(m)}
                      className={`py-1.5 text-xs font-medium rounded-xl transition-colors ${
                        isSelected
                          ? `${ownerTw[currentUser].bg} text-white`
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {m}월
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Owner 선택 + 사용자 설정 */}
        <div className="flex gap-1 shrink-0 items-center">
          {/* Owner 선택 - 2인 모드에서만 표시 */}
          {accountMode === 'couple' && (
            <>
              <button
                onClick={() => setSelectedOwner(null)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                  selectedOwner === null
                    ? `${ownerTw[currentUser].bg} text-white`
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {OWNER_ALL_LABEL}
              </button>
              <button
                onClick={() => setSelectedOwner('husband')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                  selectedOwner === 'husband'
                    ? 'text-white'
                    : 'bg-slate-100 text-slate-500'
                }`}
                style={selectedOwner === 'husband' ? { backgroundColor: owner.husband } : undefined}
              >
                {OWNER_NAMES.husband}
              </button>
              <button
                onClick={() => setSelectedOwner('wife')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                  selectedOwner === 'wife'
                    ? 'text-white'
                    : 'bg-slate-100 text-slate-500'
                }`}
                style={selectedOwner === 'wife' ? { backgroundColor: owner.wife } : undefined}
              >
                {OWNER_NAMES.wife}
              </button>
            </>
          )}

          {/* 사용자 설정 드롭다운 */}
          <SettingsDropdown onUploadClick={() => fileUploaderRef.current?.trigger()} />
        </div>

        {/* 숨겨진 파일 업로더 */}
        <FileUploader ref={fileUploaderRef} owner={currentUser} hidden />
      </div>
    </header>
  );
}
