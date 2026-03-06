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
import { OWNER_NAMES } from '@/lib/ingestion/constants';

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
    <div className="min-h-screen relative overflow-hidden">
      {/* 배경 이미지 */}
      <div
        className="absolute inset-0 bg-cover bg-no-repeat"
        style={{
          backgroundImage: 'url(/img_cover_baby.png)',
          backgroundPosition: 'center top',
          transform: 'translateY(-8%)'
        }}
      />
      {/* 배경 오버레이 */}
      <div className="absolute inset-0 bg-[#FDF6F0]/40" />

      {/* 컨텐츠 */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 pt-32">
        {/* PIN 입력 영역 */}
        <div className="w-full max-w-xs">
          <div className="bg-white/50 backdrop-blur-md rounded-2xl shadow-lg border border-white/30 p-6">
            <div
              className={cn(
                'flex justify-center',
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
              <div className="text-center mt-4">
                <p className="text-sm text-[#E57373] font-medium">{error}</p>
              </div>
            )}

            {/* 로딩 상태 */}
            {isLoading && !error && (
              <div className="text-center mt-4">
                <p className="text-sm text-[#8B7B6B]">확인 중...</p>
              </div>
            )}
          </div>

          {/* 타이틀 */}
          <div className="mt-6 text-center">
            <h1 className="text-xl font-bold text-[#5D4E42]">가계부</h1>
            <p className="text-sm text-[#8B7B6B] mt-1">{OWNER_NAMES.husband} & {OWNER_NAMES.wife}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
