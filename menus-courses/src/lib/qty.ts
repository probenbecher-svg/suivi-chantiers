/** Quantités : lecture, mise à l'échelle des portions et cumul par unité. */

export const parseNum = (q?: string) => {
  if (q == null) return NaN
  const s = String(q).trim().replace(',', '.')
  const frac = s.match(/^(\d+)\s*\/\s*(\d+)$/)
  if (frac) return Number(frac[1]) / Number(frac[2])
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN
}

const UNIT_BASE: Record<string, [string, number]> = {
  g: ['g', 1], gr: ['g', 1], gramme: ['g', 1], grammes: ['g', 1], kg: ['g', 1000],
  ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], l: ['ml', 1000], litre: ['ml', 1000], litres: ['ml', 1000],
}

/** Ramène l'unité à une base commune (g, ml) pour pouvoir additionner. */
export const baseUnit = (u?: string): [string, number] => {
  const k = (u ?? '').trim().toLowerCase()
  return UNIT_BASE[k] ?? [(u ?? '').trim(), 1]
}

const num = (n: number) => (Math.round(n * 100) / 100).toString().replace('.', ',')

/** Arrondi lisible : 10 g près au-delà de 100 g, sinon 5 g ; demi-unité supérieure pour les pièces. */
export const roundQty = (n: number, unit: string) => {
  if (unit === 'g' || unit === 'ml') return n >= 100 ? Math.round(n / 10) * 10 : Math.max(5, Math.round(n / 5) * 5)
  return Math.ceil(n * 2 - 1e-9) / 2
}

export const showQty = (n: number, unit: string) => {
  if (unit === 'g' && n >= 1000) return `${num(n / 1000)} kg`
  if (unit === 'ml' && n >= 1000) return `${num(n / 1000)} l`
  if (unit === 'ml' && n >= 100 && n % 10 === 0) return `${num(n / 10)} cl`
  return unit ? `${num(n)} ${unit}` : num(n)
}

export interface Part { q?: string; u?: string; f?: number }

/** Additionne des quantités (avec facteur de portions f), par unité. */
export const sumParts = (parts: Part[]) => {
  const by = new Map<string, number>()
  const txt: string[] = []
  for (const p of parts) {
    const n = parseNum(p.q)
    if (isNaN(n)) {
      const t = [p.q, p.u].filter(Boolean).join(' ').trim()
      if (t && !txt.includes(t)) txt.push(t)
      continue
    }
    const [u, k] = baseUnit(p.u)
    by.set(u, (by.get(u) ?? 0) + n * k * (p.f ?? 1))
  }
  return [...[...by].map(([u, n]) => showQty(roundQty(n, u), u)), ...txt].join(' + ')
}
