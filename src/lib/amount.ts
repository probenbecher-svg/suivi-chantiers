/** Saisie d’un montant au choix en %, HT ou TTC : conversions entre les trois. */
export type AmountMode = 'pct' | 'ht' | 'ttc'
export const AMOUNT_MODES: { id: AmountMode; label: string }[] = [
  { id: 'pct', label: '%' },
  { id: 'ht', label: 'HT' },
  { id: 'ttc', label: 'TTC' },
]

export interface AmountValues { ht: number; ttc: number; pct: number }

const r = (n: number, d: number) => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d
/** Arrondi des pourcentages enregistrés (6 décimales : quelques centimes près sur le montant). */
export const roundPct = (n: number) => r(n, 6)

/**
 * Convertit une valeur saisie dans `mode` en %, HT et TTC.
 * `vat` : taux de TVA en % ; `baseHT` : montant HT correspondant à 100 %.
 * La valeur du mode saisi est gardée telle quelle (pas d’arrondi), les autres sont dérivées.
 */
export function fromMode(raw: number, mode: AmountMode, vat: number, baseHT: number): AmountValues {
  const k = 1 + (Number(vat) || 0) / 100
  const ht = mode === 'ht' ? raw : mode === 'ttc' ? raw / k : (baseHT * raw) / 100
  return {
    ht: mode === 'ht' ? raw : r(ht, 2),
    ttc: mode === 'ttc' ? raw : r(ht * k, 2),
    pct: mode === 'pct' ? raw : baseHT ? roundPct((ht / baseHT) * 100) : 0,
  }
}

/** Valeur à afficher dans `mode` pour un montant HT donné (arrondie pour la saisie). */
export function toMode(ht: number, mode: AmountMode, vat: number, baseHT: number): number {
  const k = 1 + (Number(vat) || 0) / 100
  if (mode === 'ht') return r(ht, 2)
  if (mode === 'ttc') return r(ht * k, 2)
  return baseHT ? r((ht / baseHT) * 100, 2) : 0
}
