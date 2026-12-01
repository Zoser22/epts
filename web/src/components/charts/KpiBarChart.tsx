import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { num, pct } from '@/lib/format'
import { TooltipBox } from './ChartTooltip'
import { AXIS, GRID, NAVY, pctDomain } from './theme'

export interface KpiBarDatum {
  name: string
  achievement: number | null
  actual: number | null
  target: number
}

/**
 * KPIs have different units and targets, so they are compared on achievement %, with
 * actual and target in the tooltip. The dashed line is the 100% target.
 */
export function KpiBarChart({ data, height = 240 }: { data: KpiBarDatum[]; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label={`Achievement by KPI: ${data.map((d) => `${d.name} ${pct(d.achievement)}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="name" {...AXIS} interval={0} tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 13)}…` : v)} />
          <YAxis {...AXIS} axisLine={false} domain={pctDomain(data.map((d) => d.achievement))} tickFormatter={(v) => `${v}%`} width={52} />
          <ReferenceLine y={100} stroke="#94a3b8" strokeDasharray="4 4" />
          <Tooltip
            cursor={{ fill: '#f1f5f9' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const d = payload[0].payload as KpiBarDatum
              return (
                <TooltipBox
                  title={d.name}
                  rows={[
                    { label: 'Achievement', value: pct(d.achievement), color: NAVY },
                    { label: 'Actual', value: num(d.actual) },
                    { label: 'Target', value: num(d.target) },
                  ]}
                />
              )
            }}
          />
          <Bar dataKey="achievement" fill={NAVY} radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
