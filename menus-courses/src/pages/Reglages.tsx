import { useState } from 'react'
import Layout from '../components/Layout'
import { ShopSelect, shopLabel, sortedShops } from '../components/ui'
import { put, signOut, supabase, useStore } from '../data/store'
import { installShops, saveSettings, setProductShop } from '../data/actions'
import { kidFactor, portionsOf, settingsOf } from '../lib/plan'
import { norm, rid } from '../lib/text'
import { DAY_NAMES } from '../lib/dates'
import { SLOT_KEYS, SLOT_LABEL, type SlotKey } from '../lib/types'

const ORDER = [6, 0, 1, 2, 3, 4, 5]

export default function Reglages() {
  const { db } = useStore()
  const s = settingsOf(db)
  const shops = sortedShops(db)
  const [q, setQ] = useState('')
  const [confirm, setConfirm] = useState('')
  const prods = Object.entries(db.products).map(([id, p]) => ({ id, ...p }))
    .filter((p) => !q || norm(p.name).includes(norm(q)))
    .sort((a, b) => shopLabel(db, a.shop).localeCompare(shopLabel(db, b.shop)) || a.name.localeCompare(b.name))

  const toggleSlot = (d: number, k: SlotKey) => {
    const cur = s.slots[d] ?? []
    const next = cur.includes(k) ? cur.filter((x) => x !== k) : SLOT_KEYS.filter((x) => x === k || cur.includes(x))
    saveSettings(db, { slots: { ...s.slots, [d]: next } })
  }
  const move = (id: string, dir: number) => {
    const l = [...shops]
    const i = l.findIndex((x) => x.id === id)
    const j = i + dir
    if (j < 0 || j >= l.length) return
    l.splice(j, 0, l.splice(i, 1)[0])
    l.forEach((x, k) => { if (x.order !== k + 1) { const { id: sid, ...rest } = x; put('shops', sid, { ...rest, order: k + 1 }) } })
  }
  const shopField = (id: string, patch: Record<string, string>) => { const x = db.shops[id]; if (x) put('shops', id, { ...x, ...patch }) }

  return (
    <Layout>
      <div className="bar"><h2>Réglages</h2></div>

      <div className="sec" style={{ marginTop: 0 }}>
        <h2>Le foyer</h2>
        <div className="two">
          <label className="fld">Adultes<input inputMode="numeric" value={s.adults} onChange={(e) => saveSettings(db, { adults: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></label>
          <label className="fld">Âge des enfants (séparés par une virgule)
            <input defaultValue={s.kids.join(', ')} placeholder="ex. 3" onBlur={(e) => saveSettings(db, { kids: e.target.value.split(/[,;\s]+/).map(Number).filter((n) => n >= 0 && !isNaN(n) && n < 25) })} />
          </label>
        </div>
        <p className="note" style={{ marginTop: -4 }}>
          Soit <b>{String(portionsOf(s)).replace('.', ',')} portions</b> par repas
          {s.kids.length > 0 && <> (un enfant de {s.kids.map((k) => `${k} ans compte ${String(kidFactor(k)).replace('.', ',')}`).join(', ')})</>}.
          Les recettes sont recalculées sur cette base ; chaque repas peut être ajusté dans le menu.
        </p>
      </div>

      <div className="sec">
        <h2>Repas à prévoir</h2>
        <div className="grid7">
          {ORDER.map((d) => (
            <div key={d} style={{ display: 'contents' }}>
              <span>{DAY_NAMES[d]}</span>
              {SLOT_KEYS.map((k) => (
                <label key={k}><input type="checkbox" checked={(s.slots[d] ?? []).includes(k)} onChange={() => toggleSlot(d, k)} />{SLOT_LABEL[k]}</label>
              ))}
            </div>
          ))}
        </div>
        <label className="fld" style={{ marginTop: 14, maxWidth: 380 }}>La semaine (jour des courses) commence le
          <select value={s.startDay} onChange={(e) => saveSettings(db, { startDay: Number(e.target.value) })}>
            {ORDER.map((d) => <option key={d} value={d}>{DAY_NAMES[d]}</option>)}
          </select>
        </label>
      </div>

      <div className="sec">
        <div className="bar"><h2 style={{ fontSize: 22 }}>Commerces</h2><button className="btn sm" onClick={() => put('shops', 's-' + rid(), { name: 'Nouveau commerce', group: '', color: '#888888', order: shops.length + 1 })}>Ajouter</button></div>
        {!shops.length && <div className="empty"><button className="btn g" onClick={() => installShops(db)}>Installer : marché (boucher, poissonnier, primeur bio, primeur asiatique), primeur, Auchan</button></div>}
        {shops.map((x, i) => (
          <div className="row r-shop" key={x.id}>
            <input type="color" value={x.color || '#888888'} aria-label="Couleur" onChange={(e) => shopField(x.id, { color: e.target.value })} />
            <input defaultValue={x.name} aria-label="Nom" onBlur={(e) => e.target.value.trim() && e.target.value !== x.name && shopField(x.id, { name: e.target.value.trim() })} />
            <input className="grpin" defaultValue={x.group || ''} list="dl-grp" placeholder="Groupe (ex. Marché)" aria-label="Groupe" onBlur={(e) => e.target.value !== (x.group || '') && shopField(x.id, { group: e.target.value.trim() })} />
            <button className="x" aria-label="Monter" disabled={!i} onClick={() => move(x.id, -1)}>↑</button>
            <button className="x" aria-label="Descendre" disabled={i === shops.length - 1} onClick={() => move(x.id, 1)}>↓</button>
            <button className="x" aria-label={`Supprimer ${x.name}`} onClick={() => { if (confirm !== x.id) return setConfirm(x.id); put('shops', x.id, null); setConfirm('') }}>{confirm === x.id ? '?' : '×'}</button>
          </div>
        ))}
        {confirm && <p className="note">Touchez « ? » pour confirmer : les produits rangés là passeront « À classer ».</p>}
        <p className="note">L'ordre est celui de la liste de courses : suivez l'ordre de votre tournée.</p>
      </div>

      <div className="sec">
        <h2>Produits et où les acheter</h2>
        <p className="note" style={{ marginTop: -6 }}>★ = produit habituel, ajouté d'un geste depuis la liste. Les produits se créent tout seuls quand vous les saisissez.</p>
        <input type="search" className="search" style={{ margin: '8px 0' }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un produit…" aria-label="Chercher un produit" />
        {prods.map((p) => (
          <div className="row r-prod" key={p.id}>
            <span>{p.name}</span>
            <ShopSelect db={db} value={p.shop ?? ''} onChange={(v) => setProductShop(db, p.id, v)} label={`Commerce de ${p.name}`} />
            <button className="star" aria-pressed={!!p.fav} aria-label="Habituel" onClick={() => { const { id, ...r } = p; put('products', id, { ...r, fav: !r.fav }) }}>★</button>
            <button className="btn sm ghost" aria-pressed={!!p.pantry} onClick={() => { const { id, ...r } = p; put('products', id, { ...r, pantry: !r.pantry, stock: r.pantry ? undefined : 'ok' }) }}>{p.pantry ? 'Placard ✓' : 'Placard'}</button>
            <button className="x" aria-label={`Supprimer ${p.name}`} onClick={() => put('products', p.id, null)}>×</button>
          </div>
        ))}
      </div>

      <div className="sec">
        <h2>Compte</h2>
        {supabase ? (
          <>
            <p className="note" style={{ marginTop: 0 }}>Vos données sont partagées entre les comptes du foyer (2 au maximum) et synchronisées en temps réel.</p>
            <button className="btn" onClick={() => void signOut()}>Se déconnecter</button>
          </>
        ) : <p className="note" style={{ marginTop: 0 }}>Mode démo : les données restent sur cet appareil. Configurez Supabase (voir README) pour les partager.</p>}
      </div>
    </Layout>
  )
}
