const pad = (n: number) => String(n).padStart(2, '0')

/** Date locale au format AAAA-MM-JJ (jamais toISOString, qui passe en UTC). */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Lit AAAA-MM-JJ comme une date locale. */
export const parseYmd = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const addDays = (d: Date, n: number) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() + n)
  return x
}

/** Premier jour de la semaine contenant d (startDay : 0 = dimanche … 6 = samedi). */
export const weekStart = (d: Date, startDay: number) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  return addDays(x, -((x.getDay() - startDay + 7) % 7))
}

export const weekId = (d: Date, startDay: number) => ymd(weekStart(d, startDay))

export const weekDates = (id: string) => Array.from({ length: 7 }, (_, i) => ymd(addDays(parseYmd(id), i)))

export const DAY_NAMES = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']

export const fmt = (d: Date | string, o: Intl.DateTimeFormatOptions) =>
  (typeof d === 'string' ? parseYmd(d) : d).toLocaleDateString('fr-FR', o)

export const weekLabel = (id: string) => {
  const s = parseYmd(id)
  const e = addDays(s, 6)
  return `${fmt(s, { day: 'numeric', month: 'short' })} → ${fmt(e, { day: 'numeric', month: 'short' })}`
}
