export const NAVY = '#1E3A5F'
/** Categorical order for comparisons, validated for colour-vision deficiency. Assigned in fixed order. */
export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac']
export const AXIS = { stroke: '#cbd5e1', tick: { fill: '#64748b', fontSize: 12 }, tickLine: false } as const
export const GRID = '#eef2f6'

export function pctDomain(values: (number | null | undefined)[]): [number, number] {
  const max = Math.max(100, ...values.filter((v): v is number => typeof v === 'number'))
  return [0, Math.ceil((max + 10) / 20) * 20]
}
