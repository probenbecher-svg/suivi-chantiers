import { useState } from 'react'
import Layout from '../components/Layout'
import { ShopSelect, shopLabel, toast } from '../components/ui'
import { put, useStore } from '../data/store'
import { ensureProduct } from '../data/actions'
import { findProduct } from '../lib/plan'
import { norm } from '../lib/text'
import type { Stock } from '../lib/types'

const STATES: [Stock, string][] = [['ok', 'En stock'], ['bas', 'Bientôt fini'], ['vide', 'Plus rien']]

export default function Placard() {
  const { db } = useStore()
  const [name, setName] = useState('')
  const [shop, setShop] = useState('')
  const [q, setQ] = useState('')

  const list = Object.entries(db.products).filter(([, p]) => p.pantry).map(([id, p]) => ({ id, ...p }))
    .filter((p) => !q || norm(p.name).includes(norm(q)))
    .sort((a, b) => ['vide', 'bas', 'ok'].indexOf(a.stock ?? 'ok') - ['vide', 'bas', 'ok'].indexOf(b.stock ?? 'ok') || a.name.localeCompare(b.name))
  const low = list.filter((p) => p.stock === 'bas' || p.stock === 'vide').length

  function add(e: React.FormEvent) {
    e.preventDefault()
    const n = name.trim()
    if (!n) return
    const p = findProduct(db, n)
    if (p) { const { id, ...rest } = p; put('products', id, { ...rest, pantry: true, stock: 'ok', shop: shop || rest.shop }) }
    else ensureProduct(db, n, shop, { pantry: true, stock: 'ok' })
    setName(''); setShop('')
    toast(`${n} ajouté au placard`)
  }

  return (
    <Layout>
      <div className="bar"><h2>Placard</h2></div>
      <p className="note" style={{ marginTop: -6, marginBottom: 14 }}>
        Épices, riz, pâtes, conserves, huiles… Tant qu'un produit est « En stock », il ne part pas dans la liste de courses.
        Passez-le à « Bientôt fini » ou « Plus rien » : il sera ajouté à la prochaine mise à jour de la liste, et repassera en stock quand vous le cocherez.
      </p>
      <form className="add" onSubmit={add}>
        <input className="full" list="dl-prod" value={name} onChange={(e) => { setName(e.target.value); const p = findProduct(db, e.target.value); if (p) setShop(p.shop ?? '') }} placeholder="Produit (ex. riz basmati)" aria-label="Produit" />
        <ShopSelect db={db} value={shop} onChange={setShop} label="Où l'acheter" />
        <button className="btn p">Ajouter</button>
      </form>
      {list.length > 6 && <input type="search" className="search" style={{ marginTop: 12 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher dans le placard…" aria-label="Chercher" />}
      {low > 0 && <p className="note"><b style={{ color: 'var(--acc)' }}>{low} produit{low > 1 ? 's' : ''} à racheter</b> : mettez à jour la liste depuis les menus.</p>}
      <div style={{ marginTop: 12 }}>
        {list.map((p) => (
          <div className="prow" key={p.id}>
            <span className="nm">{p.name}<br /><small style={{ color: 'var(--mute)', fontWeight: 400 }}>{shopLabel(db, p.shop)}</small></span>
            <span className="seg" role="group" aria-label={`Stock de ${p.name}`}>
              {STATES.map(([k, l]) => (
                <button key={k} className={k} aria-pressed={(p.stock ?? 'ok') === k} onClick={() => { const { id, ...rest } = p; put('products', id, { ...rest, stock: k }) }}>{l}</button>
              ))}
            </span>
            <button className="x" aria-label={`Retirer ${p.name} du placard`} onClick={() => { const { id, ...rest } = p; put('products', id, { ...rest, pantry: false, stock: undefined }) }}>×</button>
          </div>
        ))}
        {!list.length && !q && <div className="empty"><p>Le placard est vide.</p><p>Ajoutez vos produits de base. Les idées de recettes de l'application y rangent aussi leurs épices et féculents.</p></div>}
      </div>
    </Layout>
  )
}
