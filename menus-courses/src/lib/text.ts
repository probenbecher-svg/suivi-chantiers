export const norm = (s: unknown) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ')

export const slug = (s: unknown) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'x'

export const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

/** Seuls les liens https sont rendus cliquables. */
export const safeUrl = (u?: string) => (u && /^https:\/\/[^\s]+$/i.test(u.trim()) ? u.trim() : undefined)

const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const eur0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
export const euro = (n: number, round = false) => (round ? eur0 : eur).format(n || 0)

export const parseEuro = (s: string) => {
  const n = parseFloat(s.replace(/\s/g, '').replace('€', '').replace(',', '.'))
  return isNaN(n) ? 0 : Math.round(n * 100) / 100
}
