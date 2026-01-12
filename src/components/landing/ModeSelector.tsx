/**
 * 계정 선택 컴포넌트
 * 로그인 기능 구현 전 임시 계정 선택 화면
 * - 2인 계정: Terry & Lynn (기존)
 * - 1인 계정: 테스트용
 */

'use client';

import { useRouter } from 'next/navigation';
import { useAppContext } from '@/contexts/AppContext';
import { Users, User, ChevronRight } from 'lucide-react';
import type { AccountMode } from '@/types';

export function ModeSelector() {
  const router = useRouter();
  const { setAccountMode } = useAppContext();

  const handleSelectMode = (mode: AccountMode) => {
    setAccountMode(mode);
    router.push('/expense');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex flex-col items-center justify-center p-6">
      {/* 헤더 */}
      <div className="text-center mb-10">
        <div className="w-16 h-16 bg-[#3182F6] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-200">
          <span className="text-2xl text-white font-bold">W</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900 mb-2">계정 선택</h1>
        <p className="text-sm text-slate-500">접속할 계정을 선택해주세요</p>
      </div>

      {/* 계정 선택 카드 */}
      <div className="w-full max-w-sm space-y-4">
        {/* 2인 계정 (Terry & Lynn) */}
        <button
          onClick={() => handleSelectMode('couple')}
          className="w-full p-5 bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-blue-200 transition-all group text-left"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-pink-500 flex items-center justify-center shrink-0">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-base font-semibold text-slate-900">Terry & Lynn</p>
              <p className="text-sm text-slate-500">2인 계정 (기존)</p>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-blue-500 transition-colors" />
          </div>
        </button>

        {/* 1인 계정 (테스트) */}
        <button
          onClick={() => handleSelectMode('single')}
          className="w-full p-5 bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all group text-left"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shrink-0">
              <User className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-base font-semibold text-slate-900">1인 테스트</p>
              <p className="text-sm text-slate-500">1인 계정 (테스트)</p>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-indigo-500 transition-colors" />
          </div>
        </button>
      </div>

      {/* 안내 문구 */}
      <p className="mt-8 text-xs text-slate-400 text-center">
        로그인 기능 추가 전 임시 선택 화면입니다
      </p>
    </div>
  );
}
