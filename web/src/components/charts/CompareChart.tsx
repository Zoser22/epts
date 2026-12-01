import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { pct } from '@/lib/format'
import { TooltipBox } from './ChartTooltip'
import { AXIS, GRID, SERIES, pctDomain } from './theme'

/** Grouped bars: one group per KPI, one bar per series (employee or month). Up to 5 series. */
export function CompareChart({ categories, series, height = 300 }: { categories: string[]; series: { name: string; values: (number | null)[] }[]; height?: number }) {
  const data = categories.map((c, i) => Object.fromEntries([['name', c], ...series.map((s) => [s.name, s.values[i]])]))
  const all = series.flatMap((s) => s.values)
  return (
    <div style={{ height }} role="img" aria-label={`Achievement comparison for ${series.map((s) => s.name).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }} barGap={2} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="name" {...AXIS} interval={0} tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 13)}…` : v)} />
          <YAxis {...AXIS} axisLine={false} domain={pctDomain(all)} tickFormatter={(v) => `${v}%`} width={52} />
          <ReferenceLine y={100} stroke="#94a3b8" strokeDasharray="4 4" />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: '#475569', paddingTop: 8 }} />
          <Tooltip
            cursor={{ fill: '#f1f5f9' }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <TooltipBox title={label} rows={payload.map((p) => ({ label: String(p.name), value: pct(p.value as number | null), color: p.color }))} />
              ) : null
            }
          />
          {series.map((s, i) => (
            <Bar key={s.name} dataKey={s.name} fill={SERIES[i % SERIES.length]} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
