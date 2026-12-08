// Création d’un chantier complet (lots, échéancier, PDF rangé dans « Devis ») à partir d’un devis importé.
import { backend } from './backend'
import { ttc } from '../lib/calc'
import { uid } from '../lib/format'
import type { ParsedQuote } from '../lib/quoteCommon'
import type { Project, ScheduleTemplateStep, TableName } from '../lib/types'

export type ProjectDraft = Omit<Project, 'id' | 'created_at' | 'updated_at'>
export interface PlannedStep extends ScheduleTemplateStep { due_date: string | null; paid: boolean; paid_date?: string | null }

type Insert = (table: TableName, row: { id: string } & Record<string, unknown>) => Promise<void>

export async function createProjectFromQuote(insert: Insert, draft: ProjectDraft, opts: { quote?: ParsedQuote | null; pdf?: File | null; steps?: PlannedStep[] }) {
  const id = uid()
  await insert('projects', { id, ...draft })
  for (const [i, l] of (opts.quote?.lots ?? []).entries())
    await insert('quote_lots', { id: uid(), project_id: id, position: i, name: l.name, amount_ht: l.amountHT })
  const totalTTC = ttc(draft.amount_ht, draft.vat_rate)
  for (const [i, s] of (opts.steps ?? []).entries())
    await insert('payment_steps', {
      id: uid(), project_id: id, position: i, label: s.label, percent: s.percent, due_date: s.due_date,
      status: s.paid ? 'encaissee' : 'a_appeler',
      paid_date: s.paid ? (s.paid_date ?? s.due_date) : null,
      paid_amount: s.paid ? Math.round(totalTTC * s.percent) / 100 : null,
      method: s.paid ? 'Virement' : null,
    })
  if (opts.pdf) {
    const path = await backend.uploadFile(id, opts.pdf, opts.pdf.name)
    await insert('documents', { id: uid(), project_id: id, category: 'devis', name: opts.pdf.name, kind: 'file', storage_path: path, url: null, mime: 'application/pdf', size: opts.pdf.size })
  }
  return id
}
