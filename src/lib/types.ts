export type ProjectStatus = 'prospect' | 'devis_envoye' | 'signe' | 'en_cours' | 'reception' | 'levee_reserves' | 'cloture'

export const STATUSES: { id: ProjectStatus; label: string }[] = [
  { id: 'prospect', label: 'Prospect' },
  { id: 'devis_envoye', label: 'Devis envoyé' },
  { id: 'signe', label: 'Signé' },
  { id: 'en_cours', label: 'En cours' },
  { id: 'reception', label: 'Réception' },
  { id: 'levee_reserves', label: 'Levée des réserves' },
  { id: 'cloture', label: 'Clôturé' },
]
export const ACTIVE_STATUSES: ProjectStatus[] = ['signe', 'en_cours', 'reception', 'levee_reserves']
export const statusLabel = (s: ProjectStatus) => STATUSES.find((x) => x.id === s)?.label ?? s

export interface Project {
  id: string
  name: string
  client_name: string | null
  address: string | null
  status: ProjectStatus
  quote_number: string | null
  quote_date: string | null
  start_date: string | null
  end_date: string | null
  amount_ht: number
  vat_rate: number
  progress: number
  notes: string | null
  created_at?: string
  updated_at?: string
}

export interface QuoteLot { id: string; project_id: string; position: number; name: string; amount_ht: number }

export type StepStatus = 'a_appeler' | 'appelee' | 'encaissee'
/** acompte : part (en %) du devis initial · ts : facture de travaux supplémentaires (montant HT propre). */
export type StepKind = 'acompte' | 'ts'
export interface PaymentStep {
  id: string
  project_id: string
  /** Absent sur les échéances créées avant l’ajout des TS : vaut « acompte ». */
  kind?: StepKind
  position: number
  label: string
  percent: number
  /** TS uniquement : montant HT et taux de TVA de la facture. */
  amount_ht?: number | null
  vat_rate?: number | null
  due_date: string | null
  status: StepStatus
  paid_date: string | null
  paid_amount: number | null
  method: string | null
}

export type ExpenseCategory = 'fournitures' | 'sous_traitance'
export const EXPENSE_CATEGORIES: { id: ExpenseCategory; label: string }[] = [
  { id: 'fournitures', label: 'Fournitures & matériaux' },
  { id: 'sous_traitance', label: 'Sous-traitance' },
]
export interface Expense {
  id: string
  project_id: string
  category: ExpenseCategory
  supplier: string | null
  description: string | null
  date: string
  amount_ht: number
  vat_rate: number
  lot: string | null
  paid: boolean
  receipt_path: string | null
  /** Paiement rattaché à un contrat de sous-traitance. */
  subcontract_id?: string | null
  created_at?: string
}

/** Contrat de sous-traitance : budget engagé auprès d’un sous-traitant, réglé par paiements successifs (dépenses rattachées). */
export interface Subcontract {
  id: string
  project_id: string
  name: string
  description: string | null
  amount_ht: number
  vat_rate: number
  lot: string | null
  created_at?: string
}

export type DocCategory = 'devis' | 'planning' | 'plan_2d' | 'plan_3d' | 'plan_execution' | 'photo' | 'autre'
export const DOC_CATEGORIES: { id: DocCategory; label: string }[] = [
  { id: 'devis', label: 'Devis' },
  { id: 'planning', label: 'Planning' },
  { id: 'plan_2d', label: 'Plans 2D' },
  { id: 'plan_3d', label: '3D' },
  { id: 'plan_execution', label: "Plan d'exécution" },
  { id: 'photo', label: 'Photos' },
  { id: 'autre', label: 'Autres' },
]
export interface DocumentItem {
  id: string
  project_id: string
  category: DocCategory
  name: string
  kind: 'file' | 'link'
  storage_path: string | null
  url: string | null
  mime: string | null
  size: number | null
  created_at?: string
}

export interface ScheduleTemplateStep { label: string; percent: number }
export interface Settings { margin_threshold: number; default_schedule: ScheduleTemplateStep[] }

export const DEFAULT_SETTINGS: Settings = {
  margin_threshold: 20,
  default_schedule: [
    { label: 'Acompte démarrage', percent: 50 },
    { label: 'Acompte intermédiaire 1', percent: 20 },
    { label: 'Acompte intermédiaire 2', percent: 20 },
    { label: 'Solde à réception', percent: 10 },
  ],
}

export const VAT_RATES = [20, 10, 5.5, 0]

export interface DB {
  projects: Project[]
  quote_lots: QuoteLot[]
  payment_steps: PaymentStep[]
  expenses: Expense[]
  subcontracts: Subcontract[]
  documents: DocumentItem[]
  settings: Settings
}
export type TableName = 'projects' | 'quote_lots' | 'payment_steps' | 'expenses' | 'subcontracts' | 'documents'
