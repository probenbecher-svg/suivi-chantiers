# Strukktura — Suivi de chantiers

Tableau de bord de gestion de chantiers : documents (devis, planning, plans 2D/3D, plan d'exécution, photos, liens Google),
encaissements par échéancier, dépenses (fournitures / sous-traitance) avec photo du justificatif, et rentabilité en temps réel.
Application web installable sur téléphone (PWA).

## Fonctionnalités (v0.2)

- **Tableau de bord** : CA HT engagé, coûts, marge brute, reste à encaisser, acomptes en retard, alertes marge (< 20 % par défaut), rentabilité par chantier.
- **Import de devis Bobby et Costructor (PDF)**, le format est reconnu automatiquement : client, adresse, n° et date du devis, début des travaux, durée, total HT, TVA, TTC, **lots**, acompte à la commande et **signature** (Docusign, date de signature ou fichier « Devis_signé ») ; le PDF est rangé dans « Devis ».
- **Import groupé** (`/import`) : plusieurs PDF d'un coup, une fiche de vérification par devis (nom, statut, dates, lots), échéancier calé sur l'acompte du devis avec cases « déjà encaissé » pour les chantiers en cours, détection des devis déjà importés.
- **Échéancier d'acomptes** 50 / 20 / 20 / 10 par défaut (modifiable dans Réglages et par chantier), statuts À appeler → Appelé → Encaissé, détection des retards.
- **Travaux supplémentaires (TS)** : factures TS ajoutées à un chantier existant (libellé, montant HT, TVA, échéance), suivies comme les acomptes (À appeler → Appelé → Encaissé) et ajoutées au facturé, à la marge et au reste à encaisser.
- **Saisie en %, HT ou TTC** : échéancier, encaissement reçu et facture TS se saisissent au choix en pourcentage, hors taxe ou TTC (les deux autres valeurs s'affichent en dessous ; le mode choisi est retenu sur l'appareil).
- **Sous-traitance** : budget par sous-traitant (HT/TTC, autoliquidation), paiements successifs (étape, date, facture jointe) et reste à payer à chaque étape ; la marge compte le budget engagé.
- **Dépenses** HT/TTC avec taux de TVA, affectation à un lot du devis (budget lot vs dépensé), photo de facture prise depuis le téléphone (compressée automatiquement).
- **Documents** visibles d'un coup d'œil : vignettes (1re page des PDF, photos) sur la Synthèse et dans l'onglet Documents, avec les factures des dépenses. Lecteur PDF intégré (toutes les pages, zoom), sans téléchargement ; Excel et Google Docs / Sheets / Slides / Drive en aperçu.
- **Bouton +** toujours accessible pour saisir une dépense, un encaissement, une photo ou un document en quelques secondes.
- **Temps réel** : toute saisie sur le téléphone apparaît immédiatement sur l'ordinateur (Supabase Realtime).

Sans configuration Supabase, l'application démarre en **mode démo** (données stockées dans le navigateur).

## Mise en service (≈ 15 minutes)

### 1. Supabase (base de données + fichiers)
1. Créer un compte sur https://supabase.com puis **New project** (région : Paris / eu-west-3).
2. **SQL Editor → New query** : coller le contenu de `supabase/schema.sql` et cliquer **Run**.
   Base déjà en service : exécuter `supabase/migration_ts.sql` (colonnes des factures TS) puis `supabase/migration_pct.sql` (pourcentages précis) et `supabase/migration_soustraitance.sql` (contrats de sous-traitance).
3. **Project Settings → API Keys / Data API** : noter *Project URL* et la clé publique (*Publishable key* ou *anon public*). Ne jamais utiliser la clé *secret / service_role*.

Le compte se crée ensuite **dans l'application**, au premier lancement (écran « Créer mon compte »).
Il est confirmé automatiquement et la base refuse toute autre inscription : vous êtes le seul utilisateur.

### 2. Vercel (hébergement)
1. Créer un compte sur https://vercel.com avec votre GitHub.
2. **Add New → Project** → importer le dépôt `suivi-chantiers`.
3. Dans **Environment Variables**, ajouter :
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = clé anon public
4. **Deploy**. Chaque modification poussée sur GitHub redéploie automatiquement.

### 3. Installer sur le téléphone
- **iPhone** (Safari) : ouvrir l'adresse Vercel → bouton Partager → *Sur l'écran d'accueil*.
- **Android** (Chrome) : menu ⋮ → *Installer l'application*.

> L'offre gratuite Supabase met le projet en pause après 7 jours sans aucune connexion ; il suffit de le relancer depuis le tableau de bord Supabase.

## Développement

```bash
npm install
cp .env.example .env.local   # facultatif : sinon mode démo
npm run dev                  # http://localhost:5173
npm test                     # calculs financiers, import Costructor / Bobby, liens Google
npm run build
```

Stack : React 19 + TypeScript + Vite, Tailwind CSS 4, Supabase (Postgres, Auth, Storage, Realtime), vite-plugin-pwa, pdf.js (lecture des devis), SheetJS (aperçu Excel).

### Structure
```
src/lib/calc.ts         calculs : TTC, marge, encaissements, retards, agrégats
src/lib/quote.ts        reconnaissance du format de devis
src/lib/costructor.ts   lecture des devis PDF Costructor
src/lib/bobby.ts        lecture des devis PDF Bobby (bobby.fr)
src/lib/importPlan.ts   statut et échéancier proposés à l'import
src/lib/google.ts       conversion des liens Google en aperçus
src/data/backend.ts     accès données (Supabase ou démo locale)
src/pages/              Tableau de bord, Chantiers, Fiche chantier, Réglages
supabase/schema.sql     tables, sécurité (RLS), temps réel, stockage
```

## Feuille de route
- v0.2 : mode hors-ligne complet (file d'attente de saisies), journal photo enrichi (légendes, réserves).
- v0.3 : export comptable (CSV), main-d'œuvre interne.
