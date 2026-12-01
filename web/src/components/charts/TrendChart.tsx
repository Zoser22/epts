import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { pct } from '@/lib/format'
import { TooltipBox } from './ChartTooltip'
import { AXIS, GRID, NAVY, pctDomain } from './theme'

export interface TrendDatum {
  label: string
  value: number | null
  note?: string
}

/** One series of achievement % over months, with the 100% target as a reference line. */
export function TrendChart({ data, height = 220, name = 'Overall achievement' }: { data: TrendDatum[]; height?: number; name?: string }) {
  return (
    <div style={{ height }} role="img" aria-label={`${name} by month: ${data.map((d) => `${d.label} ${pct(d.value)}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...AXIS} />
          <YAxis {...AXIS} axisLine={false} domain={pctDomain(data.map((d) => d.value))} tickFormatter={(v) => `${v}%`} width={52} />
          <ReferenceLine y={100} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: 'Target', position: 'insideTopRight', fill: '#64748b', fontSize: 11 }} />
          <Tooltip
            cursor={{ stroke: '#cbd5e1' }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TooltipBox
                  title={(payload[0].payload as TrendDatum).label}
                  rows={[{ label: name, value: pct(payload[0].value as number | null), color: NAVY }, ...((payload[0].payload as TrendDatum).note ? [{ label: (payload[0].payload as TrendDatum).note!, value: '' }] : [])]}
                />
              ) : null
            }
          />
          <Line type="monotone" dataKey="value" stroke={NAVY} strokeWidth={2} dot={{ r: 4, fill: NAVY, stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
