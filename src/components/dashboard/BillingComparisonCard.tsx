/**
 * 월별 청구금액 카드
 * 소득 / 이용(청구) / 손익 비교 표시 (만원 단위)
 */

'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useBillingComparison, type BillingComparisonRow } from '@/hooks/useBillingComparison';
import { useAppContext } from '@/contexts/AppContext';
import { formatManwonNumber } from '@/lib/utils/format';
import { transaction } from '@/constants/colors';

interface BillingComparisonCardProps {
  months?: number;
}

export function BillingComparisonCard({ months = 12 }: BillingComparisonCardProps) {
  const { selectedOwner } = useAppContext();
  const { data, isLoading } = useBillingComparison(months, selectedOwner || undefined);
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);
  const [visibleMonths, setVisibleMonths] = useState(6); // 처음 6개월만 표시

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">월별 청구금액</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">월별 청구금액</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-slate-500 text-sm text-center py-4">
            데이터가 없습니다.
          </p>
        </CardContent>
      </Card>
    );
  }

  const toggleExpand = (month: string) => {
    setExpandedMonth(expandedMonth === month ? null : month);
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">월별 청구금액</CardTitle>
      </CardHeader>
      <CardContent>
        {/* 테이블 헤더 - 만원 단위 */}
        <div className="flex items-center px-3 py-2 border-b border-slate-200 text-xs text-slate-500 font-medium">
          <span className="flex-[2] text-right">기간</span>
          <span className="flex-[2] text-right">소득</span>
          <span className="flex-[3] text-right">이용(청구)</span>
          <span className="flex-[2] text-right">손익</span>
        </div>

        <div className="space-y-1 mt-1">
          {data.slice(0, visibleMonths).map((item) => (
            <MonthRow
              key={item.month}
              data={item}
              isExpanded={expandedMonth === item.month}
              onToggle={() => toggleExpand(item.month)}
            />
          ))}
        </div>

        {/* 더보기 버튼 */}
        {data.length > visibleMonths && (
          <button
            onClick={() => setVisibleMonths((prev) => prev + 6)}
            className="w-full mt-3 py-2 text-sm text-slate-500 hover:text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
          >
            더보기 ({data.length - visibleMonths}개월)
          </button>
        )}
      </CardContent>
    </Card>
  );
}

interface MonthRowProps {
  data: BillingComparisonRow;
  isExpanded: boolean;
  onToggle: () => void;
}

function MonthRow({ data, isExpanded, onToggle }: MonthRowProps) {
  // 손익 계산: 소득 - 이용금액
  const balance = data.income_amount - data.usage_amount;
  const balanceColor = balance >= 0 ? transaction.income : transaction.expense;

  return (
    <div className="border border-slate-100 rounded-lg overflow-hidden">
      {/* 월별 요약 행 */}
      <button
        onClick={onToggle}
        className="w-full flex items-center px-3 py-3 hover:bg-slate-50 transition-colors"
      >
        {/* 기간 */}
        <div className="flex items-center justify-end gap-1 flex-[2]">
          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}
          <span className="text-xs text-slate-500">{data.monthLabel}</span>
        </div>

        {/* 소득 (만원 단위) */}
        <span className="text-sm text-slate-700 flex-[2] text-right">
          {data.income_amount > 0 ? formatManwonNumber(data.income_amount) : '-'}
        </span>
        {/* 이용(청구) 합친 칼럼 */}
        <span className="text-sm text-slate-700 flex-[3] text-right">
          {formatManwonNumber(data.usage_amount)}
          <span className="text-slate-400">
            ({data.hasBilling ? formatManwonNumber(data.billing_amount) : '-'})
          </span>
        </span>
        {/* 손익 (소득 - 이용) */}
        <span
          className="text-sm flex-[2] text-right font-medium"
          style={{ color: balanceColor }}
        >
          {balance >= 0 ? '+' : ''}{formatManwonNumber(balance)}
        </span>
      </button>

      {/* 카드별 상세 */}
      {isExpanded && data.cards.length > 0 && (
        <div className="border-t border-slate-100 bg-slate-50 px-3 py-2">
          {data.cards.map((card) => {
            const cardBalance = card.income_amount - card.usage_amount;
            const cardBalanceColor = cardBalance >= 0 ? transaction.income : transaction.expense;
            return (
              <div
                key={card.source_type}
                className="flex items-center py-1.5 text-xs"
              >
                <span className="text-slate-600 flex-[2] text-right truncate">{card.source_type}</span>
                <span className="text-slate-600 flex-[2] text-right">
                  {card.income_amount > 0 ? formatManwonNumber(card.income_amount) : '-'}
                </span>
                <span className="text-slate-600 flex-[3] text-right">
                  {formatManwonNumber(card.usage_amount)}
                  <span className="text-slate-400">
                    ({card.hasBilling ? formatManwonNumber(card.billing_amount) : '-'})
                  </span>
                </span>
                <span
                  className="flex-[2] text-right font-medium"
                  style={{ color: cardBalanceColor }}
                >
                  {cardBalance >= 0 ? '+' : ''}{formatManwonNumber(cardBalance)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
