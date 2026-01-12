/**
 * 메인 페이지 - 모드 선택 또는 지출 탭으로 리다이렉트
 * 최초 방문 시 모드 선택 화면, 이미 모드가 선택된 경우 지출 화면으로 이동
 */

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ModeSelector } from '@/components/landing';

const ACCOUNT_MODE_KEY = 'wallet_account_mode';

export default function HomePage() {
  const router = useRouter();
  const [showSelector, setShowSelector] = useState<boolean | null>(null);

  useEffect(() => {
    const savedMode = localStorage.getItem(ACCOUNT_MODE_KEY);
    if (savedMode) {
      // 이미 모드가 선택되어 있으면 지출 페이지로 이동
      router.replace('/expense');
    } else {
      // 모드 선택 화면 표시
      setShowSelector(true);
    }
  }, [router]);

  // 로딩 중 (localStorage 확인 전)
  if (showSelector === null) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // 모드 선택 화면 표시
  if (showSelector) {
    return <ModeSelector />;
  }

  return null;
}
