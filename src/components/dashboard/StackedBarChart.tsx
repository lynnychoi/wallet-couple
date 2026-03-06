/**
 * 월별 스택 바 차트 렌더링 컴포넌트
 */

'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Cell,
  LabelList,
} from 'recharts';
import { brand, chart, neutral, transaction } from '@/constants/colors';
import { getCategoryColor } from '@/constants/colors';
import type { TransactionType } from '@/types';

interface StackedBarChartProps {
  chartData: Array<Record<string, unknown>>;
  displayCategories: string[];
  selectedMonth: string | null;
  highlightedCategory: string | null;
  onBarClick: (fullMonth: string) => void;
  period: 3 | 6 | 12 | 'custom';
  customStart: string;
  customEnd: string;
  transactionType?: TransactionType;
}

export function StackedBarChart({
  chartData,
  displayCategories,
  selectedMonth,
  highlightedCategory,
  onBarClick,
  period,
  customStart,
  customEnd,
  transactionType = 'expense',
}: StackedBarChartProps) {
  return (
    <ResponsiveContainer
      width="100%"
      height={200}
      className="[&>svg]:pointer-events-none [&_rect]:pointer-events-auto [&_rect]:cursor-pointer [&_text]:pointer-events-none [&_g]:pointer-events-none"
    >
      <BarChart
        key={`chart-${period}-${customStart}-${customEnd}`}
        data={chartData}
        margin={{ left: -20, right: 10 }}
      >
        <XAxis
          dataKey="month"
          axisLine={false}
          tickLine={false}
          tick={(props) => {
            const { x, y, payload } = props;
            const barData = chartData.find((d) => d.month === payload.value);
            const fullMonth = barData?.fullMonth as string;
            const isSelected = selectedMonth === fullMonth;
            return (
              <g
                transform={`translate(${x},${y})`}
                onClick={() => onBarClick(fullMonth)}
                style={{ cursor: 'pointer' }}
              >
                <text
                  x={0}
                  y={0}
                  dy={12}
                  textAnchor="middle"
                  fill={isSelected ? brand.primary : chart.tickFill}
                  fontSize={11}
                  fontWeight={isSelected ? 600 : 400}
                >
                  {payload.value}
                </text>
              </g>
            );
          }}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 10, fill: chart.tickFill }}
          tickFormatter={(value) =>
            value >= 10000 ? `${Math.round(value / 10000)}만` : `${value}`
          }
          domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.12)]}
        />
        {displayCategories.map((category, catIndex) => (
          <Bar
            key={category}
            dataKey={category}
            stackId="a"
            fill={getCategoryColor(category, transactionType)}
            radius={0}
            cursor="pointer"
            onClick={(barData: unknown) => {
              const data = barData as Record<string, unknown>;
              if (data && data.fullMonth) {
                onBarClick(data.fullMonth as string);
              }
            }}
          >
            {chartData.map((entry, index) => {
              const isSelected = selectedMonth === entry.fullMonth;
              return (
                <Cell
                  key={`cell-${index}`}
                  opacity={selectedMonth && !isSelected ? 0.4 : 1}
                />
              );
            })}
            {/* 마지막 Bar에만 전월 대비 증감 라벨 표시 (스택 맨 위) */}
            {catIndex === displayCategories.length - 1 && (
              <>
                {/* 금액 라벨 (막대 중간) */}
                <LabelList
                  dataKey="total"
                  position="center"
                  content={({ x, y, width, index }) => {
                    if (index === undefined) return null;

                    const entry = chartData[index];
                    // 하이라이트된 카테고리가 있으면 해당 카테고리의 금액, 없으면 전체 금액
                    const amount = highlightedCategory
                      ? (entry[highlightedCategory] as number) || 0
                      : (entry.total as number) || 0;

                    if (amount === 0) return null;

                    // 금액을 만 단위로 표시
                    const displayValue = Math.round(amount / 10000);
                    if (displayValue === 0) return null;

                    // 차트 바닥(XAxis 위치)은 약 185px, 스택 맨 위가 y
                    // 전체 막대의 중간 = (스택 맨 위 + 바닥) / 2
                    const chartBottom = 185;
                    const middleY = ((y as number) + chartBottom) / 2;

                    return (
                      <text
                        x={(x as number) + (width as number) / 2}
                        y={middleY}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={10}
                        fontWeight={600}
                        fill={neutral.textPrimary}
                      >
                        {displayValue}만
                      </text>
                    );
                  }}
                />
                {/* 전월 대비 증감 라벨 (스택 맨 위) */}
                <LabelList
                  dataKey="change"
                  position="top"
                  content={({ x, y, width, index }) => {
                    // 첫 번째 월(index=0)은 비교 대상 없으므로 표시 안함
                    if (index === undefined || index === 0) return null;

                    // 하이라이트된 카테고리가 있으면 해당 카테고리의 증감, 없으면 전체 증감
                    const entry = chartData[index];
                    const changeKey = highlightedCategory ? `${highlightedCategory}_change` : 'change';
                    const change = (entry[changeKey] as number) || 0;

                    if (change === 0) return null;
                    const isPositive = change > 0;
                    const displayValue = Math.round(Math.abs(change) / 10000);
                    // 0만원이면 표시 안함
                    if (displayValue === 0) return null;
                    return (
                      <text
                        x={(x as number) + (width as number) / 2}
                        y={(y as number) - 8}
                        textAnchor="middle"
                        fontSize={9}
                        fontWeight={500}
                        fill={isPositive ? transaction.expense : transaction.income}
                      >
                        {isPositive ? '+' : '-'}{displayValue}만
                      </text>
                    );
                  }}
                />
              </>
            )}
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
