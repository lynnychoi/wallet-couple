/**
 * 소득/지출 분석 메인 차트 (ComposedChart)
 * - 소득 막대 (위) + 지출 막대 (아래) + 손익선
 */

'use client';

import React from 'react';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { chart, neutral, transaction } from '@/constants/colors';
import type { MainChartData } from './incomeExpenseBarUtils';

interface IncomeExpenseMainChartProps {
  data: MainChartData[];
  yAxisDomain: [number, number];
  onBarClick: (fullMonth: string) => void;
  renderXAxisTick: (props: { x: number; y: number; payload: { value: string; index: number } }) => React.ReactElement | null;
}

export function IncomeExpenseMainChart({
  data,
  yAxisDomain,
  onBarClick,
  renderXAxisTick,
}: IncomeExpenseMainChartProps) {
  return (
    <div className="h-[200px]">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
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
            allowDataOverflow={true}
            tick={{ fontSize: 10, fill: chart.labelFill }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${Math.abs(v / 10000).toFixed(0)}`}
          />
          <ReferenceLine y={0} stroke={neutral.textDisabled} strokeWidth={1} />
          <Legend
            wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
            formatter={(value) => {
              if (value === 'income') return '소득';
              if (value === 'negativeExpense') return '지출';
              if (value === 'balance') return '손익';
              return value;
            }}
          />
          <Bar
            dataKey="income"
            fill={transaction.income}
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            onClick={(barData) => {
              const payload = barData?.payload as { fullMonth?: string } | undefined;
              if (payload?.fullMonth) onBarClick(payload.fullMonth);
            }}
            className="cursor-pointer"
          />
          <Bar
            dataKey="negativeExpense"
            fill={transaction.expense}
            radius={[0, 0, 4, 4]}
            maxBarSize={24}
            onClick={(barData) => {
              const payload = barData?.payload as { fullMonth?: string } | undefined;
              if (payload?.fullMonth) onBarClick(payload.fullMonth);
            }}
            className="cursor-pointer"
          />
          <Line
            type="monotone"
            dataKey="balance"
            stroke={transaction.balance}
            strokeWidth={2}
            dot={(props) => {
              const { cx, cy, index } = props;
              const dataPoint = data[index];
              if (dataPoint?.isExtended) return <></>;
              return (
                <circle
                  cx={cx}
                  cy={cy}
                  r={4}
                  fill={transaction.balance}
                  stroke="none"
                  className="cursor-pointer"
                  onClick={() => dataPoint?.fullMonth && onBarClick(dataPoint.fullMonth)}
                  style={{ pointerEvents: 'all' }}
                />
              );
            }}
            activeDot={(props) => {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const { cx, cy, index } = props as any;
              const dataPoint = data[index];
              return (
                <circle
                  cx={cx}
                  cy={cy}
                  r={6}
                  fill={transaction.balance}
                  stroke="white"
                  strokeWidth={2}
                  className="cursor-pointer"
                  onClick={() => dataPoint?.fullMonth && onBarClick(dataPoint.fullMonth)}
                  style={{ pointerEvents: 'all' }}
                />
              );
            }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
