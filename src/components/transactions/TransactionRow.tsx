/**
 * 거래 내역 개별 행 컴포넌트
 * Design System: 토스 스타일 블루 기반
 */

'use client';

import { Badge } from '@/components/ui/badge';
import { formatShortDate, formatNumber } from '@/lib/utils/format';
import { getBadgeColorClass, getSourceColorClass } from '@/constants/colors';
import type { Transaction, Category } from '@/types';

/** 소스 이름 축약 */
const SOURCE_SHORT_NAMES: Record<string, string> = {
  현대카드: '현대',
  롯데카드: '롯데',
  삼성카드: '삼성',
  KB카드: 'KB',
  토스뱅크: '토스',
  우리은행: '우리',
  온누리상품권: '온누리',
  성남상품권: '성남',
  한국투자증권: '한투',
};

/**
 * @deprecated CATEGORY_COLORS는 colors.ts의 badgeColors로 통합됨
 * 하위 호환성을 위해 유지하지만, 실제 색상은 getBadgeColorClass() 사용
 */

interface TransactionRowProps {
  transaction: Transaction;
  onLongPress?: (transaction: Transaction) => void;
  onDelete?: (transaction: Transaction) => void;
  /** 카테고리 배지 더블클릭 시 호출 (카테고리 편집용) */
  onCategoryDoubleClick?: (category: string, transactionType: 'expense' | 'income') => void;
  /** 소스 배지에 owner 색상 표시 (전체 보기에서 남편/아내 구분) */
  showOwnerColor?: boolean;
}

/** 24시간(밀리초) */
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

/** 마지막 업로드 시간 저장 키 */
const LAST_UPLOAD_TIMESTAMP_KEY = 'wallet_last_upload_timestamp';

/** 마지막 업로드 시간 가져오기 */
function getLastUploadTimestamp(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem(LAST_UPLOAD_TIMESTAMP_KEY);
    return stored ? parseInt(stored, 10) : null;
  } catch {
    return null;
  }
}

/** 마지막 업로드 시간 저장하기 */
export function setLastUploadTimestamp(timestamp: number): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LAST_UPLOAD_TIMESTAMP_KEY, timestamp.toString());
  } catch {
    // 저장 실패 무시
  }
}

/** 거래가 "새 업로드"인지 확인
 * - 마지막 업로드 시점 이후에 생성되고
 * - 24시간 이내인 경우에만 true
 */
function isNewlyUploaded(createdAt: string): boolean {
  const createdTime = new Date(createdAt).getTime();
  const now = Date.now();

  // 24시간 이내인지 먼저 확인
  if (now - createdTime >= TWENTY_FOUR_HOURS_MS) {
    return false;
  }

  // 마지막 업로드 시간 확인
  const lastUploadTime = getLastUploadTimestamp();
  if (!lastUploadTime) {
    // 업로드 시간이 저장되지 않은 경우 기존 로직 (24시간 이내면 새 항목)
    return true;
  }

  // 마지막 업로드 시점 이후에 생성된 거래만 하이라이트
  return createdTime >= lastUploadTime;
}

export function TransactionRow({
  transaction,
  onLongPress,
  onDelete,
  onCategoryDoubleClick,
  showOwnerColor = false,
}: TransactionRowProps) {
  // 중앙화된 색상 시스템 사용 (colors.ts) - transaction_type으로 같은 카테고리명 구분
  const categoryColor = getBadgeColorClass(transaction.category, transaction.transaction_type);
  const isNew = isNewlyUploaded(transaction.created_at);

  // 소스 배지 색상 (전체 보기에서는 owner에 따라 색상 구분)
  const sourceColor = getSourceColorClass(
    transaction.source_type,
    showOwnerColor ? transaction.owner : undefined
  );

  // Long press 핸들링
  let pressTimer: ReturnType<typeof setTimeout> | null = null;

  const handleTouchStart = () => {
    pressTimer = setTimeout(() => {
      onLongPress?.(transaction);
    }, 500);
  };

  const handleTouchEnd = () => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = null;
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    onLongPress?.(transaction);
  };

  // 짧은 클릭으로 편집 모달 열기
  const handleClick = () => {
    onLongPress?.(transaction);
  };

  return (
    <div
      className={`relative flex items-center gap-1.5 px-3 py-3 border-b border-slate-100 active:bg-slate-50 transition-colors cursor-pointer group ${
        isNew ? 'bg-amber-50/50' : 'bg-white'
      }`}
      onClick={handleClick}
    >
      {/* 날짜 - 왼쪽 정렬, 최소 폭 */}
      <span className="text-xs text-slate-400 shrink-0 w-10">
        {formatShortDate(transaction.transaction_date)}
      </span>

      {/* 이용처 - 최대 폭 */}
      <span className="flex-1 text-sm text-slate-900 truncate min-w-0 font-medium">
        {transaction.merchant_name}
      </span>

      {/* 카테고리 뱃지 - 오른쪽 정렬 (더블클릭으로 카테고리 편집) */}
      <div className="shrink-0 w-16 flex justify-end">
        <Badge
          variant="secondary"
          className={`text-[10px] px-1 py-0 rounded font-medium ${categoryColor} ${
            onCategoryDoubleClick ? 'cursor-pointer' : ''
          }`}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onCategoryDoubleClick?.(transaction.category, transaction.transaction_type);
          }}
        >
          {transaction.category}
        </Badge>
      </div>

      {/* 소스 뱃지 - 우측 정렬 */}
      <div className="shrink-0 w-12 flex justify-end">
        <Badge
          variant="secondary"
          className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${sourceColor}`}
        >
          {SOURCE_SHORT_NAMES[transaction.source_type] || transaction.source_type}
        </Badge>
      </div>

      {/* 금액 - 고정 폭 */}
      <span className="text-sm font-bold tracking-tight text-slate-900 text-right shrink-0 w-20">
        {formatNumber(transaction.amount)}
      </span>
    </div>
  );
}

/**
 * @deprecated colors.ts의 badgeColors를 사용하세요
 * 하위 호환성을 위해 badgeColors를 re-export
 */
export { badgeColors as CATEGORY_COLORS } from '@/constants/colors';
