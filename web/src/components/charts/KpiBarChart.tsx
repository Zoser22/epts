import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { num, pct } from '@/lib/format'
import { TooltipBox } from './ChartTooltip'
import { AXIS, GRID, BRAND, pctDomain, pctTicks } from './theme'

export interface KpiBarDatum {
  name: string
  achievement: number | null
  actual: number | null
  target: number
}

/**
 * KPIs have different units and targets, so they are compared on achievement %, with
 * actual and target in the tooltip. Horizontal bars keep long KPI names readable on phones.
 * The dashed line is the 100% target.
 */
export function KpiBarChart({ data }: { data: KpiBarDatum[] }) {
  const height = 48 + data.length * 44
  return (
    <div style={{ height }} role="img" aria-label={`Achievement by KPI: ${data.map((d) => `${d.name} ${pct(d.achievement)}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis type="number" {...AXIS} domain={pctDomain(data.map((d) => d.achievement))} ticks={pctTicks(pctDomain(data.map((d) => d.achievement)))} tickFormatter={(v) => `${v}%`} />
          <YAxis type="category" dataKey="name" {...AXIS} axisLine={false} width={124} tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)} />
          <ReferenceLine x={100} stroke="#94a3b8" strokeDasharray="4 4" />
          <Tooltip
            cursor={{ fill: '#f1f5f9' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const d = payload[0].payload as KpiBarDatum
              return (
                <TooltipBox
                  title={d.name}
                  rows={[
                    { label: 'Achievement', value: pct(d.achievement), color: BRAND },
                    { label: 'Actual', value: num(d.actual) },
                    { label: 'Target', value: num(d.target) },
                  ]}
                />
              )
            }}
          />
          <Bar dataKey="achievement" fill={BRAND} radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
