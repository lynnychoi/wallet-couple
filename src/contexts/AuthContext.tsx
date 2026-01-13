/**
 * 인증 Context
 * PIN 인증, 세션 관리, 활동 추적
 */

'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  validatePin,
  setSession,
  clearSession,
  isSessionValid,
  updateActivity,
  ACCOUNT_MODE_KEY,
  ACTIVITY_THROTTLE_MS,
  SESSION_CHECK_INTERVAL_MS,
} from '@/lib/auth';

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (pin: string) => Promise<boolean>;
  logout: () => void;
  checkSession: () => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  /**
   * 세션 체크 및 상태 동기화
   */
  const checkSession = useCallback((): boolean => {
    const valid = isSessionValid();
    setIsAuthenticated(valid);
    return valid;
  }, []);

  /**
   * 로그인
   * PIN 검증 후 세션 생성 및 계정 모드 설정
   */
  const login = useCallback(
    async (pin: string): Promise<boolean> => {
      // PIN 검증
      if (!validatePin(pin)) {
        return false;
      }

      // 세션 생성
      setSession();
      setIsAuthenticated(true);

      // 계정 모드를 'couple'로 설정 (localStorage)
      if (typeof window !== 'undefined') {
        localStorage.setItem(ACCOUNT_MODE_KEY, 'couple');
      }

      return true;
    },
    []
  );

  /**
   * 로그아웃
   * 세션 클리어 후 홈으로 리다이렉트
   */
  const logout = useCallback(() => {
    clearSession();
    setIsAuthenticated(false);
    router.push('/');
  }, [router]);

  /**
   * 세션 타임아웃 핸들러
   */
  const handleSessionTimeout = useCallback(() => {
    clearSession();
    setIsAuthenticated(false);
    // 현재 페이지가 홈이 아니면 홈으로 리다이렉트
    if (pathname !== '/') {
      router.push('/');
    }
  }, [pathname, router]);

  /**
   * 초기 세션 체크
   */
  useEffect(() => {
    const valid = checkSession();
    setIsLoading(false);

    // 세션이 유효하지 않으면 클리어
    if (!valid) {
      clearSession();
    }
  }, [checkSession]);

  /**
   * 라우트 변경 시 세션 체크
   */
  useEffect(() => {
    if (isAuthenticated && !isSessionValid()) {
      handleSessionTimeout();
    }
  }, [pathname, isAuthenticated, handleSessionTimeout]);

  /**
   * 주기적 세션 유효성 체크 (30초마다)
   */
  useEffect(() => {
    if (!isAuthenticated) return;

    const interval = setInterval(() => {
      if (!isSessionValid()) {
        handleSessionTimeout();
      }
    }, SESSION_CHECK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [isAuthenticated, handleSessionTimeout]);

  /**
   * 활동 추적
   * 전역 이벤트 리스너로 사용자 활동 감지
   */
  useEffect(() => {
    if (!isAuthenticated) return;

    let timeoutId: NodeJS.Timeout | null = null;

    // 스로틀링된 활동 업데이트 핸들러
    const handleActivity = () => {
      if (timeoutId) return; // 이미 대기 중이면 무시

      timeoutId = setTimeout(() => {
        updateActivity();
        timeoutId = null;
      }, ACTIVITY_THROTTLE_MS);
    };

    // 이벤트 리스너 등록
    window.addEventListener('click', handleActivity);
    window.addEventListener('scroll', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity);
    window.addEventListener('touchstart', handleActivity, { passive: true });

    // 클린업
    return () => {
      window.removeEventListener('click', handleActivity);
      window.removeEventListener('scroll', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('touchstart', handleActivity);

      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [isAuthenticated]);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        login,
        logout,
        checkSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/**
 * AuthContext 훅
 */
export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used within AuthProvider');
  }
  return context;
}
