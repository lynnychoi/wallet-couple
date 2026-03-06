/**
 * 선택된 월 상세 정보 패널 (카테고리별 금액 리스트)
 */

'use client';

import { formatNumber } from '@/lib/utils/format';
import { getCategoryColor } from '@/constants/colors';

export interface MonthDetailData {
  month: string;
  fullMonth: string;
  total: number;
  totalCount: number;
  categories: Array<{
    category: string;
    amount: number;
    count: number;
    percentage: number;
    color: string;
  }>;
}

interface MonthDetailPanelProps {
  data: MonthDetailData;
  onCategoryClick: (category: string, fullMonth: string) => void;
}

export function MonthDetailPanel({ data, onCategoryClick }: MonthDetailPanelProps) {
  return (
    <div className="mt-4 pt-4 border-t border-slate-100">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-slate-900">
          {data.month}
        </span>
        <div className="flex items-center">
          <span className="text-xs text-slate-400 w-28 text-right">
            100.0% ({data.totalCount}건)
          </span>
          <span className="text-sm font-bold text-slate-900 w-24 text-right">
            {formatNumber(data.total)}원
          </span>
        </div>
      </div>
      <div className="space-y-2">
        {data.categories.map((item) => (
          <div
            key={item.category}
            className="flex items-center justify-between text-xs cursor-pointer hover:bg-slate-50 -mx-2 px-2 py-1.5 rounded-lg transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              onCategoryClick(item.category, data.fullMonth);
            }}
          >
            <div className="flex items-center gap-2">
              <div
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-slate-600">{item.category}</span>
            </div>
            <div className="flex items-center">
              <span className="text-slate-400 w-28 text-right">
                {item.percentage.toFixed(1)}% ({item.count}건)
              </span>
              <span className="text-slate-900 font-medium w-24 text-right">
                {formatNumber(item.amount)}원
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
