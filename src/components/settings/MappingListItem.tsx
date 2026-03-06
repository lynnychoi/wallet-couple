/**
 * 매핑 목록 아이템 컴포넌트
 * 카테고리/이용처명 매핑 모두 지원하는 통합 UI 컴포넌트
 */

'use client';

import { Trash2, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getBadgeColorClass, ownerTw } from '@/constants/colors';
import { OWNER_NAMES } from '@/lib/ingestion/constants';
import { formatDateTime } from '@/lib/utils/format';
import type { CategoryMapping, MerchantNameMapping, MappingHistoryData } from './MappingDetailPopup';

interface MappingListItemProps {
  categoryMapping?: CategoryMapping | null;
  merchantMapping?: MerchantNameMapping | null;
  historyData?: MappingHistoryData | null;
  isDeleting: boolean;
  onClick: () => void;
  onDelete: () => void;
  showOwnerBadge?: boolean;
  /** 현재 탭 (카테고리/이용처) — 표시 방식 결정 */
  tabType?: 'category' | 'merchant';
}

export function MappingListItem({
  categoryMapping,
  merchantMapping,
  historyData,
  isDeleting,
  onClick,
  onDelete,
  showOwnerBadge = false,
  tabType = 'category',
}: MappingListItemProps) {
  // 가장 최근 생성일 (히스토리 데이터 우선)
  const latestDate = historyData?.mappingCreatedAt || categoryMapping?.created_at || merchantMapping?.created_at || '';

  // 이용처명 변경 여부
  const hasMerchantChange = merchantMapping && merchantMapping.original_pattern !== merchantMapping.preferred_name;

  // 적용된 건수 (히스토리 데이터 우선)
  const affectedCount = historyData?.totalCount || categoryMapping?.match_count || merchantMapping?.match_count || 0;

  // owner 정보
  const mappingOwner = categoryMapping?.owner || merchantMapping?.owner;

  // 이전 카테고리 (히스토리 데이터에서 추출)
  const previousCategory = historyData?.affectedTransactions?.[0]?.originalCategory;

  // 탭에 따른 이용처 표시명 결정
  const merchantDisplayName = tabType === 'category'
    // 카테고리 탭: 최종 이용처명 표시 (변경 후 이름 우선)
    ? (hasMerchantChange ? merchantMapping!.preferred_name : (categoryMapping?.pattern || merchantMapping?.original_pattern || ''))
    // 이용처 탭: 원본 패턴 표시
    : (merchantMapping?.original_pattern || categoryMapping?.pattern || '');

  return (
    <div
      className="p-3 bg-slate-50 rounded-xl cursor-pointer hover:bg-slate-100 transition-colors"
      onClick={onClick}
    >
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0 space-y-1">
          {/* 이용처명 행 */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-slate-400 shrink-0">이용처:</span>
            <span className="text-sm text-slate-700 truncate">{merchantDisplayName}</span>
            {/* 이용처 탭에서만 변경 화살표 표시 */}
            {tabType === 'merchant' && hasMerchantChange && (
              <>
                <span className="text-slate-300 shrink-0">→</span>
                <span className="text-sm font-medium text-brand-primary truncate">
                  {merchantMapping!.preferred_name}
                </span>
              </>
            )}
          </div>

          {/* 카테고리 행 */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-slate-400 shrink-0">카테고리:</span>
            {tabType === 'category' && categoryMapping ? (
              /* 카테고리 탭: 이전 → 새 카테고리 변경 표시 */
              <>
                {previousCategory ? (
                  <Badge className={`${getBadgeColorClass(previousCategory as string)} text-xs`}>
                    {previousCategory}
                  </Badge>
                ) : (
                  <span className="text-xs text-slate-400">자동 분류</span>
                )}
                <span className="text-slate-300">→</span>
                <Badge className={`${getBadgeColorClass(categoryMapping.category)} text-xs`}>
                  {categoryMapping.category}
                </Badge>
              </>
            ) : tabType === 'merchant' && categoryMapping ? (
              /* 이용처 탭: 최종 카테고리만 표시 */
              <Badge className={`${getBadgeColorClass(categoryMapping.category)} text-xs`}>
                {categoryMapping.category}
              </Badge>
            ) : (
              <span className="text-xs text-slate-400">(변경 없음)</span>
            )}
          </div>

          {/* 메타 정보 */}
          <div className="flex items-center gap-2 text-xs text-slate-400">
            {showOwnerBadge && mappingOwner && (
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                ownerTw[mappingOwner as keyof typeof ownerTw]?.badge ?? ownerTw.husband.badge
              }`}>
                {OWNER_NAMES[mappingOwner as keyof typeof OWNER_NAMES] ?? mappingOwner}
              </span>
            )}
            <span>{affectedCount}건 적용</span>
            <span>·</span>
            <span>{formatDateTime(latestDate)}</span>
          </div>
        </div>

        {/* 삭제 버튼 */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          disabled={isDeleting}
          className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-100 rounded-lg disabled:opacity-50 shrink-0"
        >
          {isDeleting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Trash2 className="w-4 h-4" />
          )}
        </button>
      </div>
    </div>
  );
}
