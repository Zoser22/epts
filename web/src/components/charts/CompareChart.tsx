import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { pct } from '@/lib/format'
import { TooltipBox } from './ChartTooltip'
import { AXIS, GRID, SERIES, pctDomain, pctTicks } from './theme'

/** Grouped horizontal bars: one group per KPI, one bar per series (employee or month). Up to 5 series. */
export function CompareChart({ categories, series }: { categories: string[]; series: { name: string; values: (number | null)[] }[] }) {
  const data = categories.map((c, i) => Object.fromEntries([['name', c], ...series.map((s) => [s.name, s.values[i]])]))
  const all = series.flatMap((s) => s.values)
  const height = 80 + categories.length * (series.length * 14 + 24)
  return (
    <div style={{ height }} role="img" aria-label={`Achievement comparison for ${series.map((s) => s.name).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis type="number" {...AXIS} domain={pctDomain(all)} ticks={pctTicks(pctDomain(all))} tickFormatter={(v) => `${v}%`} />
          <YAxis type="category" dataKey="name" {...AXIS} axisLine={false} width={124} tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)} />
          <ReferenceLine x={100} stroke="#94a3b8" strokeDasharray="4 4" />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} formatter={(v) => <span style={{ color: '#475569' }}>{v}</span>} />
          <Tooltip
            cursor={{ fill: '#f1f5f9' }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <TooltipBox title={label} rows={payload.map((p) => ({ label: String(p.name), value: pct(p.value as number | null), color: p.color }))} />
              ) : null
            }
          />
          {series.map((s, i) => (
            <Bar key={s.name} dataKey={s.name} fill={SERIES[i % SERIES.length]} radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
