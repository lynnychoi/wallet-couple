'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthContext } from '@/contexts/AuthContext';
import { OWNER_NAMES } from '@/lib/ingestion/constants';

export function LoginScreen() {
  const router = useRouter();
  const { login } = useAuthContext();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (isLoading) return;

      setIsLoading(true);
      setError('');

      const success = await login(username.trim(), password);

      if (success) {
        router.replace('/expense');
      } else {
        setError('아이디 또는 비밀번호가 올바르지 않습니다');
        setPassword('');
        setIsLoading(false);
      }
    },
    [login, router, username, password, isLoading]
  );

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* 배경 이미지 */}
      <div
        className="absolute inset-0 bg-cover bg-no-repeat"
        style={{
          backgroundImage: 'url(/img_cover_baby.png)',
          backgroundPosition: 'center top',
          transform: 'translateY(-8%)',
        }}
      />
      {/* 배경 오버레이 */}
      <div className="absolute inset-0 bg-[#FDF6F0]/40" />

      {/* 컨텐츠 */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 pt-32">
        <div className="w-full max-w-xs">
          <form
            onSubmit={handleSubmit}
            className="bg-white/50 backdrop-blur-md rounded-2xl shadow-lg border border-white/30 p-6 space-y-4"
          >
            {/* 아이디 */}
            <div>
              <label className="block text-xs font-medium text-[#5D4E42] mb-1.5">
                아이디
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="아이디 입력"
                autoComplete="username"
                autoCapitalize="none"
                disabled={isLoading}
                className="w-full px-3.5 py-2.5 rounded-xl border border-white/60 bg-white/70 text-sm text-[#3D2E22] placeholder-[#B8A898] focus:outline-none focus:ring-2 focus:ring-[#C9A882]/50 disabled:opacity-60"
              />
            </div>

            {/* 비밀번호 */}
            <div>
              <label className="block text-xs font-medium text-[#5D4E42] mb-1.5">
                비밀번호
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="비밀번호 입력"
                autoComplete="current-password"
                disabled={isLoading}
                className="w-full px-3.5 py-2.5 rounded-xl border border-white/60 bg-white/70 text-sm text-[#3D2E22] placeholder-[#B8A898] focus:outline-none focus:ring-2 focus:ring-[#C9A882]/50 disabled:opacity-60"
              />
            </div>

            {/* 에러 메시지 */}
            {error && (
              <p className="text-xs text-[#E57373] font-medium text-center">{error}</p>
            )}

            {/* 로그인 버튼 */}
            <button
              type="submit"
              disabled={isLoading || !username || !password}
              className="w-full py-2.5 rounded-xl bg-[#C9A882] hover:bg-[#B8906A] active:scale-95 text-white text-sm font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? '로그인 중...' : '로그인'}
            </button>
          </form>

          {/* 타이틀 */}
          <div className="mt-6 text-center">
            <h1 className="text-xl font-bold text-[#5D4E42]">가계부</h1>
            <p className="text-sm text-[#8B7B6B] mt-1">
              {OWNER_NAMES.husband} & {OWNER_NAMES.wife}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
