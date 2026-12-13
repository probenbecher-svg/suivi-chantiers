import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy } from 'lucide-react'
import Layout from '../components/Layout'
import { ShopSelect, sortedShops, toast, useWeek } from '../components/ui'
import { useStore, __getDB } from '../data/store'
import { addItem, clearDone, installShops, setSpend, tickItem } from '../data/actions'
import { findProduct, needsFor } from '../lib/plan'
import { norm, parseEuro } from '../lib/text'
import { weekLabel } from '../lib/dates'
import { put } from '../data/store'
import type { DB, Item } from '../lib/types'

type Row = Item & { id: string }

function Paid({ db, week, shop }: { db: DB; week: string; shop: string }) {
  const v = db.weeks[week]?.spend?.[shop]
  const [text, setText] = useState(v ? String(v).replace('.', ',') : '')
  const focused = useRef(false)
  useEffect(() => { if (!focused.current) setText(v ? String(v).replace('.', ',') : '') }, [v])
  return (
    <label className="paid">Payé
      <input inputMode="decimal" value={text} placeholder="0,00 €" onFocus={() => { focused.current = true }}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => { focused.current = false; const n = parseEuro(text); if (n !== (v ?? 0)) setSpend(__getDB(), week, shop, n) }} />
    </label>
  )
}

export default function Courses() {
  const { db } = useStore()
  const { current } = useWeek()
  const [filter, setFilter] = useState('all')
  const [name, setName] = useState('')
  const [qty, setQty] = useState('')
  const [shop, setShop] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)

  const shops = sortedShops(db)
  const items: Row[] = Object.entries(db.items).map(([id, i]) => ({ id, ...i }))
  const tops: { k: string; l: string }[] = []
  shops.forEach((s) => { const k = s.group || s.id; if (!tops.some((t) => t.k === k)) tops.push({ k, l: s.group || s.name }) })
  const onList = new Set(items.filter((i) => !i.done).map((i) => norm(i.name)))
  const favs = Object.entries(db.products).filter(([, p]) => p.fav && !onList.has(norm(p.name)))
  const visible = (s: { id: string; group?: string }) => filter === 'all' || filter === (s.group || s.id)
  const done = items.filter((i) => i.done).length
  // Ce que les menus de la semaine en cours demandent mais qui est déjà au placard
  const weeksOnList = [...new Set(items.filter((i) => i.week).map((i) => i.week!))]
  const skipped = [...new Set(weeksOnList.flatMap((w) => needsFor(db, w).skipped))].filter((n) => !onList.has(norm(n)))

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    addItem(db, name, qty, shop)
    setName(''); setQty(''); setShop('')
    nameRef.current?.focus()
  }

  async function copy() {
    const open = items.filter((i) => !i.done)
    if (!open.length) return toast('La liste est vide.')
    const lines: string[] = []
    const line = (i: Row) => '- ' + i.name + (i.qty ? ` (${i.qty})` : '')
    shops.forEach((s) => { const l = open.filter((i) => i.shop === s.id); if (l.length) lines.push(((s.group ? s.group + ' · ' : '') + s.name).toUpperCase(), ...l.map(line), '') })
    const o = open.filter((i) => !i.shop || !db.shops[i.shop]); if (o.length) lines.push('À CLASSER', ...o.map(line))
    const text = lines.join('\n').trim()
    try {
      if (navigator.share && /Mobi|iPhone|Android/i.test(navigator.userAgent)) await navigator.share({ title: 'Liste de courses', text })
      else { await navigator.clipboard.writeText(text); toast('Liste copiée') }
    } catch { /* partage annulé */ }
  }

  const block = (key: string, title: string, color: string, list: Row[], shopId?: string) => {
    list.sort((a, b) => Number(!!a.done) - Number(!!b.done) || a.name.localeCompare(b.name))
    const left = list.filter((i) => !i.done).length
    return (
      <section className="shop" key={key} style={{ ['--c' as string]: color }}>
        <header>
          <h3>{title}</h3><small>{left ? `${left} à acheter` : 'tout est pris ✓'}</small>
          {shopId && <Paid db={db} week={current} shop={shopId} />}
        </header>
        {list.map((i) => (
          <label key={i.id} className={'it' + (i.done ? ' done' : '')}>
            <input type="checkbox" checked={!!i.done} onChange={(e) => tickItem(db, i.id, e.target.checked)} />
            <span className="nm">{i.name}</span>
            {i.src === 'menu' && <span className="tag">menu</span>}
            {i.src === 'placard' && <span className="tag">placard</span>}
            <span className="q">{i.qty}</span>
            <button type="button" className="x" aria-label={`Retirer ${i.name}`} onClick={(e) => { e.preventDefault(); put('items', i.id, null) }}>×</button>
          </label>
        ))}
      </section>
    )
  }

  const out: React.ReactNode[] = []
  const ref: { group: { name: string; children: React.ReactNode[] } | null } = { group: null }
  const flushGroup = () => { const g = ref.group; if (g) out.push(<div className="grp" key={'g-' + g.name}><h2>{g.name}</h2>{g.children}</div>); ref.group = null }
  for (const s of shops.filter(visible)) {
    const l = items.filter((i) => i.shop === s.id)
    if (!l.length) continue
    const node = block(s.id, s.name, s.color || '#888', l, s.id)
    if (s.group) {
      if (ref.group?.name !== s.group) { flushGroup(); ref.group = { name: s.group, children: [] } }
      ref.group!.children.push(node)
    } else { flushGroup(); out.push(node) }
  }
  flushGroup()
  const orphans = items.filter((i) => !i.shop || !db.shops[i.shop])
  if (orphans.length && filter === 'all') out.push(<div className="grp" key="orph">{block('orph', 'À classer', '#999', orphans)}<p className="note">Rangez ces produits chez un commerçant dans Réglages : ils y resteront.</p></div>)

  return (
    <Layout>
      <div className="bar">
        <h2>Liste de courses</h2>
        <button className="btn sm" onClick={copy}><Copy size={16} /> Partager</button>
        {done > 0 && <button className="btn sm" onClick={() => clearDone(db)}>Retirer les cochés ({done})</button>}
      </div>
      {!shops.length && (
        <div className="empty" style={{ marginBottom: 14 }}>
          <p>Commencez par vos commerces : marché (boucher, poissonnier, primeur bio, primeur asiatique), primeur et Auchan.</p>
          <button className="btn g" onClick={() => installShops(db)}>Installer mes commerces</button>
        </div>
      )}
      <form className="add" onSubmit={submit}>
        <input ref={nameRef} className="full" list="dl-prod" value={name} placeholder="Article (ex. poireaux)" aria-label="Article" autoComplete="off"
          onChange={(e) => { setName(e.target.value); const p = findProduct(db, e.target.value); if (p) setShop(p.shop ?? '') }} />
        <input value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Quantité" aria-label="Quantité" />
        <ShopSelect db={db} value={shop} onChange={setShop} />
        <button className="btn p full">Ajouter</button>
      </form>
      {favs.length > 0 && (
        <div className="chips" aria-label="Produits habituels">
          {favs.map(([id, p]) => <button key={id} className="chip dash" onClick={() => addItem(db, p.name, '', p.shop ?? '')}>+ {p.name}</button>)}
        </div>
      )}
      {shops.length > 0 && (
        <div className="chips" role="group" aria-label="Filtrer par commerce">
          <button className="chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Tout</button>
          {tops.map((t) => <button key={t.k} className="chip" aria-pressed={filter === t.k} onClick={() => setFilter(t.k)}>{t.l}</button>)}
        </div>
      )}
      {items.length ? (out.length ? out : <div className="empty"><p>Rien à acheter ici.</p></div>) : (
        <div className="empty"><p>La liste est vide.</p><p>Ajoutez un article ci-dessus, ou remplissez-la depuis les menus.</p><Link className="btn g" to="/">Aller aux menus</Link></div>
      )}
      {skipped.length > 0 && (
        <details className="pantry">
          <summary>Déjà au placard ({skipped.length}) : à vérifier avant de partir</summary>
          <div className="chips">
            {skipped.map((n) => <button key={n} className="chip dash" onClick={() => addItem(db, n, '', '')}>+ {n}</button>)}
          </div>
          <p className="note">Touchez un produit pour l'ajouter quand même. Gérez les stocks dans l'onglet Placard.</p>
        </details>
      )}
      <p className="note">Les montants « Payé » vont dans le budget de la semaine ({weekLabel(current)}).</p>
    </Layout>
  )
}
