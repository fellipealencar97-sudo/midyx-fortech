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
  type TooltipContentProps,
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

function CustomChartTooltip({ active, payload, label }: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null

  const meta = payload.find((entry) => entry.dataKey === 'meta')
  const realizado = payload.find((entry) => entry.dataKey === 'realizado')

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#2E2B44] bg-white/95 dark:bg-[#161522]/95 px-3.5 py-2.5 shadow-lg backdrop-blur-sm">
      <p className="text-xs font-semibold text-slate-900 dark:text-white mb-1.5">{label}</p>
      <div className="space-y-1">
        {meta && (
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-slate-700 dark:bg-slate-400" />
            <span className="text-xs text-slate-600 dark:text-slate-300">Meta Mensal</span>
            <span className="ml-auto text-xs font-semibold text-slate-900 dark:text-white">
              {formatCurrency(Number(meta.value ?? 0))}
            </span>
          </div>
        )}
        {realizado && (
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-[#7C3AED]" />
            <span className="text-xs text-slate-600 dark:text-slate-300">Faturamento Realizado</span>
            <span className="ml-auto text-xs font-bold text-violet-700 dark:text-[#C4B5FD]">
              {formatCurrency(Number(realizado.value ?? 0))}
            </span>
          </div>
        )}
      </div>
    </div>
  )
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
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.18)" vertical={false} />
          <XAxis
            dataKey="monthLabel"
            stroke="#64748B"
            fontSize={12}
            tickLine={false}
            axisLine={{ stroke: 'rgba(148, 163, 184, 0.18)' }}
          />
          <YAxis
            stroke="#64748B"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#64748B' }}
            tickFormatter={(v) => formatCompactCurrency(Number(v))}
          />
          <Tooltip
            cursor={{ fill: 'rgba(124, 58, 237, 0.08)', radius: 8 }}
            content={<CustomChartTooltip />}
          />
          <Legend
            wrapperStyle={{ fontSize: '12px', paddingTop: '12px', color: '#64748B' }}
            formatter={(value) => (
              <span className="text-slate-700 dark:text-slate-300">
                {value === 'realizado' ? 'Faturamento Realizado' : 'Meta Mensal'}
              </span>
            )}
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
