/** Main series colour: the ZOSER brand orange. */
export const BRAND = '#dc571e'
/** Categorical order for comparisons, validated for colour-vision deficiency. Assigned in fixed order. */
export const SERIES = ['#dc571e', '#257de0', '#00b894', '#f2a600', '#8b5cf6']
export const AXIS = { stroke: '#cbd5e1', tick: { fill: '#64748b', fontSize: 12 }, tickLine: false } as const
export const GRID = '#f1ece8'

export function pctDomain(values: (number | null | undefined)[]): [number, number] {
  const max = Math.max(100, ...values.filter((v): v is number => typeof v === 'number'))
  return [0, Math.ceil((max + 10) / 20) * 20]
}

/** Even, readable ticks for a percentage axis from pctDomain. */
export function pctTicks(domain: [number, number]): number[] {
  const step = domain[1] <= 160 ? 20 : domain[1] <= 400 ? 50 : 100
  return Array.from({ length: Math.floor(domain[1] / step) + 1 }, (_, i) => i * step)
}
