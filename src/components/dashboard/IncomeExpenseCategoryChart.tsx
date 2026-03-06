/**
 * 카테고리 분석 차트 (BarChart)
 * - 선택된 카테고리의 월별 추이
 */

'use client';

import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { formatNumber } from '@/lib/utils/format';
import { chart } from '@/constants/colors';
import type { CategoryChartData, CategorySelection } from './incomeExpenseBarUtils';
import type { TransactionType } from '@/types';

interface IncomeExpenseCategoryChartProps {
  data: CategoryChartData[];
  categorySelection: CategorySelection;
  yAxisDomain: [number, number];
  onBarClick: (fullMonth: string) => void;
  renderXAxisTick: (props: { x: number; y: number; payload: { value: string; index: number } }) => React.ReactElement | null;
  getCategoryColor: () => string;
  getCategoryLabel: () => string;
  onTooltipClick: (fullMonth: string, category: string, transactionType: TransactionType, amount: number) => void;
}

export function IncomeExpenseCategoryChart({
  data,
  yAxisDomain,
  renderXAxisTick,
  getCategoryColor,
  getCategoryLabel,
  onTooltipClick,
}: IncomeExpenseCategoryChartProps) {
  return (
    <div className="h-[160px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
          <XAxis
            dataKey="month"
            tick={renderXAxisTick}
            axisLine={{ stroke: chart.axisStroke }}
            tickLine={false}
          />
          <YAxis
            domain={yAxisDomain}
            tick={{ fontSize: 10, fill: chart.labelFill }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${(v / 10000).toFixed(0)}`}
          />
          <Tooltip
            wrapperStyle={{ pointerEvents: 'auto' }}
            content={({ active, payload, label }) => {
              if (!active || !payload || payload.length === 0) return null;
              const amount = payload[0].value as number;
              const monthData = data.find(d => d.month === label);
              const fullMonth = monthData?.fullMonth || '';

              return (
                <div
                  className="bg-white border border-slate-200 rounded-lg p-2 shadow-lg"
                  style={{ fontSize: '12px' }}
                >
                  <p className="text-slate-500 mb-1">{label}</p>
                  <button
                    onClick={() => onTooltipClick(fullMonth, getCategoryLabel(), 'expense', amount)}
                    className="text-left hover:bg-slate-50 rounded px-1 -mx-1 transition-colors"
                    style={{ color: getCategoryColor() }}
                  >
                    <span className="font-medium">{getCategoryLabel()}</span>
                    <span className="ml-1">: {formatNumber(amount)}원</span>
                  </button>
                </div>
              );
            }}
          />
          <Bar
            dataKey="amount"
            fill={getCategoryColor()}
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
