/**
 * 앱 전역 상태 관리 Context
 * 월, Owner 선택 상태, 현재 사용자를 전역으로 관리
 */

'use client';

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { getLastMonth, getAdjacentMonth } from '@/lib/utils/date';
import { getPrefetchManager } from '@/lib/prefetch';
import { useAuthContext } from '@/contexts/AuthContext';
import type { Owner, AccountMode } from '@/types';

/** localStorage 키 */
const ACCOUNT_MODE_KEY = 'wallet_account_mode';

/** 탭 타입 */
export type TabType = 'expense' | 'income' | 'household' | 'investment';

interface AppContextType {
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  goToPrevMonth: () => void;
  goToNextMonth: () => void;
  selectedOwner: Owner | null;
  setSelectedOwner: (owner: Owner | null) => void;
  /** 현재 로그인된 사용자 */
  currentUser: Owner;
  setCurrentUser: (user: Owner) => void;
  /** 현재 활성 탭 */
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  /** 사용자 액션 알림 (프리페칭 우선순위 조정) */
  notifyUserAction: () => void;
  /** 계정 모드 (1인/2인) */
  accountMode: AccountMode;
  setAccountMode: (mode: AccountMode) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const { defaultOwner } = useAuthContext();
  const [selectedMonth, setSelectedMonth] = useState(getLastMonth);
  const [selectedOwner, setSelectedOwner] = useState<Owner | null>(null);
  const [currentUser, setCurrentUserState] = useState<Owner>('husband');
  const [activeTab, setActiveTab] = useState<TabType>('expense');

  // accountMode 상태 (localStorage에서 초기화)
  const [accountMode, setAccountModeState] = useState<AccountMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(ACCOUNT_MODE_KEY);
      return (saved as AccountMode) || 'couple';
    }
    return 'couple';
  });

  // 로그인한 사용자에 맞게 currentUser/selectedOwner 동기화
  useEffect(() => {
    if (defaultOwner) {
      setCurrentUserState(defaultOwner);
      setSelectedOwner(defaultOwner);
    }
  }, [defaultOwner]);

  // currentUser 설정 (accountMode와 동기화)
  const setCurrentUser = useCallback((user: Owner) => {
    setCurrentUserState(user);
  }, []);

  // accountMode 변경 시 localStorage 저장 및 관련 상태 초기화
  const setAccountMode = useCallback((mode: AccountMode) => {
    setAccountModeState(mode);
    if (typeof window !== 'undefined') {
      localStorage.setItem(ACCOUNT_MODE_KEY, mode);
    }
    // 모드 전환 시 상태 초기화
    if (mode === 'single') {
      setCurrentUserState('solo');
      setSelectedOwner(null);
    } else {
      setCurrentUserState('husband');
      setSelectedOwner(null);
    }
  }, []);

  const goToPrevMonth = useCallback(() => {
    setSelectedMonth((m) => getAdjacentMonth(m, -1));
  }, []);

  const goToNextMonth = useCallback(() => {
    setSelectedMonth((m) => getAdjacentMonth(m, 1));
  }, []);

  // 사용자 액션 알림 - 프리페칭 일시 중단
  const notifyUserAction = useCallback(() => {
    const manager = getPrefetchManager();
    manager.notifyUserAction(500); // 500ms 동안 프리페칭 일시 중단
  }, []);

  return (
    <AppContext.Provider
      value={{
        selectedMonth,
        setSelectedMonth,
        goToPrevMonth,
        goToNextMonth,
        selectedOwner,
        setSelectedOwner,
        currentUser,
        setCurrentUser,
        activeTab,
        setActiveTab,
        notifyUserAction,
        accountMode,
        setAccountMode,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within AppProvider');
  }
  return context;
}
