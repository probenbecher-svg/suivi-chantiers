import { useEffect, useState } from 'react'
import { Camera, FileText, Receipt, Wallet } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../data/DataContext'
import { DocumentForm, ExpenseForm, QuickPaymentForm } from './forms'
import { Button, Sheet } from './ui'

type Kind = 'menu' | 'expense' | 'payment' | 'document' | 'photo'
const TITLES: Record<Kind, string> = { menu: 'Ajouter', expense: 'Nouvelle dépense', payment: 'Encaissement reçu', document: 'Document', photo: 'Photo de chantier' }

export default function QuickAdd({ open, onClose, defaultProjectId }: { open: boolean; onClose: () => void; defaultProjectId?: string }) {
  const { db } = useData()
  const nav = useNavigate()
  const [kind, setKind] = useState<Kind>('menu')
  useEffect(() => { if (open) setKind('menu') }, [open])

  const items = [
    { k: 'expense' as const, icon: Receipt, title: 'Dépense', text: 'Achat, fourniture, sous-traitance' },
    { k: 'payment' as const, icon: Wallet, title: 'Encaissement', text: 'Acompte reçu d’un client' },
    { k: 'photo' as const, icon: Camera, title: 'Photo de chantier', text: 'Avancement, réserves' },
    { k: 'document' as const, icon: FileText, title: 'Document', text: 'Plan, planning, lien Google' },
  ]

  return (
    <Sheet open={open} onClose={onClose} title={TITLES[kind]}>
      {db.projects.length === 0 ? (
        <div className="text-center py-4">
          <p className="text-sm text-muted mb-4">Créez d’abord un chantier.</p>
          <Button onClick={() => { onClose(); nav('/chantiers/nouveau') }}>Nouveau chantier</Button>
        </div>
      ) : kind === 'menu' ? (
        <div className="grid grid-cols-2 gap-3">
          {items.map(({ k, icon: Icon, title, text }) => (
            <button key={k} onClick={() => setKind(k)} className="text-left rounded-2xl border border-line p-4 hover:border-ink transition active:scale-[.98]">
              <Icon size={22} strokeWidth={1.8} />
              <div className="font-medium mt-3">{title}</div>
              <div className="text-xs text-muted mt-0.5">{text}</div>
            </button>
          ))}
        </div>
      ) : kind === 'expense' ? <ExpenseForm projectId={defaultProjectId} pickProject onDone={onClose} />
        : kind === 'payment' ? <QuickPaymentForm projectId={defaultProjectId} onDone={onClose} />
          : <DocumentForm projectId={defaultProjectId} pickProject defaultCategory={kind === 'photo' ? 'photo' : 'autre'} onDone={onClose} />}
    </Sheet>
  )
}
