'use client'

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { formatCurrency, formatCompactCurrency } from '@/lib/utils/format'

export interface MonthlySalesPoint {
  monthLabel: string
  realizado: number
  meta: number
}

interface SalesComparisonChartProps {
  data: MonthlySalesPoint[]
}

export function SalesComparisonChart({ data }: SalesComparisonChartProps) {
  return (
    <div className="w-full h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }} barGap={8}>
          <defs>
            <linearGradient id="barRealizado" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7C3AED" stopOpacity={1} />
              <stop offset="100%" stopColor="#6366F1" stopOpacity={0.85} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#1E1C2E" vertical={false} />
          <XAxis
            dataKey="monthLabel"
            stroke="#94A3B8"
            fontSize={12}
            tickLine={false}
            axisLine={{ stroke: '#1E1C2E' }}
          />
          <YAxis
            stroke="#94A3B8"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => formatCompactCurrency(Number(v))}
          />
          <Tooltip
            cursor={{ fill: '#1A1829', opacity: 0.6 }}
            contentStyle={{
              backgroundColor: '#13121D',
              borderColor: '#1E1C2E',
              borderRadius: '12px',
              color: '#F8FAFC',
              fontSize: '12px',
            }}
            formatter={(value: unknown, name: unknown) => [
              formatCurrency(Number(value ?? 0)),
              name === 'realizado' ? 'Faturamento Realizado' : 'Meta Mensal',
            ]}
          />
          <Legend
            wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
            formatter={(value) =>
              value === 'realizado' ? 'Faturamento Realizado' : 'Meta Mensal'
            }
          />
          <Bar
            dataKey="realizado"
            fill="url(#barRealizado)"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
          <Bar
            dataKey="meta"
            fill="#2A2740"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}