/**
 * 매핑 목록 아이템 컴포넌트
 * 카테고리/이용처명 매핑 모두 지원하는 통합 UI 컴포넌트
 */

'use client';

import { Trash2, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getBadgeColorClass } from '@/constants/colors';
import { formatDateTime } from '@/lib/utils/format';
import type { CategoryMapping, MerchantNameMapping, MappingHistoryData } from './MappingDetailPopup';
import type { Category } from '@/types';

interface MappingListItemProps {
  categoryMapping?: CategoryMapping | null;
  merchantMapping?: MerchantNameMapping | null;
  historyData?: MappingHistoryData | null;
  isDeleting: boolean;
  onClick: () => void;
  onDelete: () => void;
}

export function MappingListItem({
  categoryMapping,
  merchantMapping,
  historyData,
  isDeleting,
  onClick,
  onDelete,
}: MappingListItemProps) {
  // 가장 최근 생성일 (히스토리 데이터 우선)
  const latestDate = historyData?.mappingCreatedAt || categoryMapping?.created_at || merchantMapping?.created_at || '';

  // 이용처명 변경 여부
  const hasMerchantChange = merchantMapping && merchantMapping.original_pattern !== merchantMapping.preferred_name;

  // 원본 패턴 (이용처명 또는 카테고리 패턴)
  const originalPattern = merchantMapping?.original_pattern || categoryMapping?.pattern || '';

  // 적용된 건수 (히스토리 데이터 우선)
  const affectedCount = historyData?.totalCount || categoryMapping?.match_count || merchantMapping?.match_count || 0;

  // 이전 카테고리 (히스토리 데이터에서 추출)
  const previousCategory = historyData?.affectedTransactions?.[0]?.originalCategory;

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
            <span className="text-sm text-slate-700 truncate">{originalPattern}</span>
            {hasMerchantChange && (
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
            {categoryMapping ? (
              <>
                {/* 이전 카테고리 */}
                {previousCategory ? (
                  <Badge className={`${getBadgeColorClass(previousCategory as string)} text-xs`}>
                    {previousCategory}
                  </Badge>
                ) : (
                  <span className="text-xs text-slate-400">자동 분류</span>
                )}
                <span className="text-slate-300">→</span>
                {/* 새 카테고리 */}
                <Badge className={`${getBadgeColorClass(categoryMapping.category)} text-xs`}>
                  {categoryMapping.category}
                </Badge>
              </>
            ) : (
              <span className="text-xs text-slate-400">(변경 없음)</span>
            )}
          </div>

          {/* 메타 정보 - 공통 제거, 건수와 시간만 표시 */}
          <div className="flex items-center gap-2 text-xs text-slate-400">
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
