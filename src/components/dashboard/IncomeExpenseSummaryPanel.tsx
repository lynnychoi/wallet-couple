/**
 * 선택된 월 소득/지출 요약 패널
 */

'use client';

import { transaction } from '@/constants/colors';
import { formatManwon } from '@/lib/utils/format';
import type { CombinedMonthData } from '@/hooks/useDashboard';

interface IncomeExpenseSummaryPanelProps {
  data: CombinedMonthData;
}

export function IncomeExpenseSummaryPanel({ data }: IncomeExpenseSummaryPanelProps) {
  // 당월 손익 (소득 - 지출)
  const currentBalance = data.income - data.expense;

  return (
    <div className="mt-3 pt-3 border-t border-slate-100 px-2">
      <div className="flex justify-between text-xs">
        <span className="text-slate-500">{data.month} 소득/지출</span>
        <div className="flex gap-3 items-baseline">
          <span style={{ color: transaction.income }}>
            소득 {formatManwon(data.income)}
          </span>
          <span style={{ color: transaction.expense }}>
            지출 {formatManwon(data.expense)}
          </span>
          {currentBalance !== 0 && (
            <span className="text-[10px] text-slate-400">
              ({currentBalance > 0 ? '+' : ''}{formatManwon(currentBalance)})
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
