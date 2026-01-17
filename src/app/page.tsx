/**
 * 메인 페이지 - PIN 인증 또는 지출 탭으로 리다이렉트
 * 세션이 유효하면 지출 페이지로 이동, 아니면 PIN 입력 화면 표시
 */

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthContext } from '@/contexts/AuthContext';
import { PinScreen } from '@/components/auth';

export default function HomePage() {
  const router = useRouter();
  const { isAuthenticated, isLoading, checkSession } = useAuthContext();
  const [showPinScreen, setShowPinScreen] = useState(false);

  useEffect(() => {
    // 세션 체크
    const sessionValid = checkSession();

    if (sessionValid) {
      // 세션이 유효하면 지출 페이지로 이동
      router.replace('/expense');
    } else {
      // 세션이 유효하지 않으면 PIN 화면 표시
      setShowPinScreen(true);
    }
  }, [router, checkSession]);

  // 로딩 중 (세션 확인 전)
  if (isLoading || !showPinScreen) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // PIN 입력 화면 표시
  return <PinScreen />;
}
