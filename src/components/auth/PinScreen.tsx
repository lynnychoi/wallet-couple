/**
 * PIN 인증 화면
 * 전체 화면 PIN 입력 UI
 */

'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { PinInput } from './PinInput';
import { useAuthContext } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

export function PinScreen() {
  const router = useRouter();
  const { login } = useAuthContext();

  const [pinValue, setPinValue] = useState('');
  const [error, setError] = useState('');
  const [isShaking, setIsShaking] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  /**
   * PIN 입력 완료 핸들러
   */
  const handlePinComplete = useCallback(
    async (pin: string) => {
      if (isLoading) return;

      setIsLoading(true);
      setError('');

      // PIN 검증 (약간의 딜레이로 UX 개선)
      await new Promise((resolve) => setTimeout(resolve, 100));

      const success = await login(pin);

      if (success) {
        // 성공: /expense로 리다이렉트
        router.replace('/expense');
      } else {
        // 실패: 에러 표시 및 입력 초기화
        setError('PIN 번호가 올바르지 않습니다');
        setIsShaking(true);

        // 1초 후 입력 초기화 및 애니메이션 제거
        setTimeout(() => {
          setPinValue('');
          setError('');
          setIsShaking(false);
          setIsLoading(false);
        }, 1000);
      }
    },
    [login, router, isLoading]
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* 로고/타이틀 영역 */}
        <div className="text-center mb-12">
          <div className="mb-4">
            <div className="w-16 h-16 mx-auto bg-brand-primary rounded-2xl flex items-center justify-center">
              <svg
                className="w-8 h-8 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                />
              </svg>
            </div>
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A] mb-2">가계부에 접속하기</h1>
          <p className="text-[#475569]">PIN 번호를 입력하세요</p>
        </div>

        {/* PIN 입력 영역 */}
        <div className="bg-white rounded-2xl shadow-sm border border-[#E2E8F0] p-8">
          <div
            className={cn(
              'flex justify-center mb-6',
              isShaking && 'animate-shake'
            )}
          >
            <PinInput
              value={pinValue}
              onChange={setPinValue}
              onComplete={handlePinComplete}
              error={!!error}
              disabled={isLoading}
            />
          </div>

          {/* 에러 메시지 */}
          {error && (
            <div className="text-center">
              <p className="text-sm text-[#FF5252] font-medium">{error}</p>
            </div>
          )}

          {/* 로딩 상태 */}
          {isLoading && !error && (
            <div className="text-center">
              <p className="text-sm text-[#94A3B8]">확인 중...</p>
            </div>
          )}
        </div>

        {/* 안내 메시지 */}
        <div className="mt-8 text-center">
          <p className="text-sm text-[#94A3B8]">
            Terry & Lynn 가계부
          </p>
        </div>
      </div>
    </div>
  );
}
