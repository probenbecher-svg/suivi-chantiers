# Menus et courses

Application du foyer : menus de la semaine, recettes, placard, liste de courses rangée par commerçant et budget.
Application web installable sur téléphone (PWA), partagée entre deux comptes et synchronisée en temps réel.

## Fonctionnalités (v1.0)

- **Menus** : semaine du samedi au vendredi (jour des courses, modifiable), le soir en semaine, midi et soir le week-end (modifiable, « + Midi » ponctuel).
  Un plat qui porte le nom d'une recette y est relié automatiquement ; portions ajustables plat par plat (invités, restes…).
- **Portions** : foyer de 2 adultes + 1 enfant de 3 ans = 2,5 portions ; les quantités des recettes sont recalculées et additionnées (g/kg, ml/l).
- **Liste de courses** générée depuis les menus, rangée par commerce dans l'ordre de la tournée (Marché : boucher, poissonnier, primeur bio, primeur asiatique ; primeur ; Auchan), filtres par lieu, articles cochés, produits habituels en un geste, partage de la liste.
  Une nouvelle génération met la liste à jour sans doublon et garde ce qui est coché.
- **Placard** : un produit « En stock » ne part pas dans la liste (il est rappelé dans « Déjà au placard ») ; « Bientôt fini » / « Plus rien » l'ajoute ; le cocher en courses le remet en stock.
- **Recettes** : source (livre — Ottolenghi, Loulou Kitchen, Loubna… avec titre et page —, Instagram, YouTube, site web avec lien cliquable), étiquettes, temps, nombre de fois au menu et dernière date.
- **Équilibre et idées healthy / sport** : repères Santé publique France (poisson 2 fois dont 1 gras, légumineuses 2 fois, viande rouge limitée) et une protéine à chaque repas ;
  suggestions tirées de vos recettes (les moins récentes d'abord) et de 16 idées de plats intégrées, à placer au menu en deux gestes.
- **Budget** : montant payé par commerçant à chaque passage, budget hebdomadaire, 8 dernières semaines, moyenne par commerçant.
- **Semaines passées** conservées, réutilisables pour cette semaine ou la suivante.
- **Hors connexion** : au marché sans réseau, les saisies sont gardées sur le téléphone et envoyées au retour du réseau.

Sans configuration Supabase, l'application démarre en **mode démo** (données sur l'appareil).

## Mise en service (≈ 15 minutes)

### 1. Supabase (base de données) — un projet séparé de celui des chantiers
1. Sur https://supabase.com : **New project** (nom : `menus-courses`, région Paris / eu-west-3).
2. **SQL Editor → New query** : coller le contenu de `supabase/schema.sql`, **Run**.
3. **Project Settings → API** : noter *Project URL* et la clé publique (*Publishable* / *anon public*). Jamais la clé *secret / service_role*.

Les comptes se créent dans l'application : le vôtre au premier lancement, puis celui de votre conjoint(e) (« Créer le compte de mon/ma conjoint(e) »).
Au-delà de deux comptes, la base refuse toute inscription.

### 2. Vercel (hébergement)
1. **Add New → Project** → importer le dépôt.
2. **Root Directory** : `menus-courses` (si l'application est dans ce sous-dossier).
3. **Environment Variables** : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
4. **Deploy**. Chaque modification poussée sur GitHub redéploie automatiquement.

### 3. Installer sur les téléphones
- **iPhone** (Safari) : Partager → *Sur l'écran d'accueil*.
- **Android** (Chrome) : menu ⋮ → *Installer l'application*.

## Développement

```bash
npm install
cp .env.example .env.local   # facultatif : sinon mode démo
npm run dev                  # http://localhost:5173
npm test                     # portions, cumul des quantités, placard, équilibre, semaines
npm run build
```

Stack : React 19 + TypeScript + Vite, Supabase (Postgres, Auth, Realtime), vite-plugin-pwa.

```
src/lib/plan.ts      portions, besoins de la semaine, placard, équilibre, historique
src/lib/qty.ts       lecture et cumul des quantités
src/lib/ideas.ts     idées de plats healthy et sportives
src/data/store.ts    synchronisation (Supabase temps réel + file d'attente hors-ligne) ou démo
src/data/actions.ts  actions : liste, menus, recettes, placard, budget
supabase/schema.sql  table, sécurité (foyer de 2 comptes), temps réel
```
