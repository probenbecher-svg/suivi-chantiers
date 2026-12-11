-- =========================================================
-- Suivi de chantiers — schéma Supabase
-- À exécuter une fois dans Supabase > SQL Editor > New query
-- =========================================================

-- ---------- Chantiers ----------
create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  client_name text,
  address text,
  status text not null default 'prospect'
    check (status in ('prospect','devis_envoye','signe','en_cours','reception','levee_reserves','cloture')),
  quote_number text,
  quote_date date,
  start_date date,
  end_date date,
  amount_ht numeric(12,2) not null default 0,
  vat_rate numeric(5,2) not null default 10,
  progress int not null default 0 check (progress between 0 and 100),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Lots du devis (import Costructor) ----------
create table if not exists quote_lots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  position int not null default 0,
  name text not null,
  amount_ht numeric(12,2) not null default 0
);

-- ---------- Échéancier d'encaissements ----------
create table if not exists payment_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  position int not null default 0,
  label text not null,
  percent numeric(9,6) not null default 0,
  due_date date,
  status text not null default 'a_appeler' check (status in ('a_appeler','appelee','encaissee')),
  paid_date date,
  paid_amount numeric(12,2),
  method text,
  created_at timestamptz not null default now()
);

-- ---------- Dépenses (fournitures / sous-traitance) ----------
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  category text not null check (category in ('fournitures','sous_traitance')),
  supplier text,
  description text,
  date date not null default current_date,
  amount_ht numeric(12,2) not null default 0,
  vat_rate numeric(5,2) not null default 20,
  lot text,
  paid boolean not null default true,
  receipt_path text,
  created_at timestamptz not null default now()
);

-- ---------- Contrats de sous-traitance (budget par sous-traitant) ----------
create table if not exists subcontracts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  description text,
  amount_ht numeric(12,2) not null default 0,
  vat_rate numeric(5,2) not null default 0,
  lot text,
  created_at timestamptz not null default now()
);
-- Paiements aux sous-traitants : dépenses rattachées à un contrat.
alter table expenses add column if not exists subcontract_id uuid references subcontracts(id) on delete set null;
create index if not exists idx_subcontracts_project on subcontracts(project_id);
create index if not exists idx_expenses_subcontract on expenses(subcontract_id);

-- ---------- Documents (fichiers + liens Google) ----------
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  category text not null default 'autre'
    check (category in ('devis','planning','plan_2d','plan_3d','plan_execution','photo','autre')),
  name text not null,
  kind text not null check (kind in ('file','link')),
  storage_path text,
  url text,
  mime text,
  size bigint,
  created_at timestamptz not null default now()
);

-- ---------- Réglages ----------
create table if not exists settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  margin_threshold numeric(5,2) not null default 20,
  default_schedule jsonb not null default
    '[{"label":"Acompte démarrage","percent":50},{"label":"Acompte intermédiaire 1","percent":20},{"label":"Acompte intermédiaire 2","percent":20},{"label":"Solde à réception","percent":10}]'
);

-- Factures de travaux supplémentaires (TS) : rangées avec les acomptes, montant HT propre.
-- Idempotent : peut être ré-exécuté sur une base existante.
alter table payment_steps add column if not exists kind text not null default 'acompte';
alter table payment_steps add column if not exists amount_ht numeric(12,2);
alter table payment_steps add column if not exists vat_rate numeric(5,2);
alter table payment_steps drop constraint if exists payment_steps_kind_check;
alter table payment_steps add constraint payment_steps_kind_check check (kind in ('acompte','ts'));
-- Pourcentages précis (acomptes saisis en € convertis en %).
alter table payment_steps alter column percent type numeric(9,6);

create index if not exists idx_lots_project on quote_lots(project_id);
create index if not exists idx_steps_project on payment_steps(project_id);
create index if not exists idx_expenses_project on expenses(project_id);
create index if not exists idx_documents_project on documents(project_id);

-- updated_at automatique
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists trg_projects_touch on projects;
create trigger trg_projects_touch before update on projects
  for each row execute function touch_updated_at();

-- ---------- Sécurité : chaque utilisateur ne voit que ses données ----------
do $$
declare t text;
begin
  foreach t in array array['projects','quote_lots','payment_steps','expenses','subcontracts','documents','settings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists owner_all on %I', t);
    execute format('create policy owner_all on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- ---------- Accès API (au cas où l'accès automatique n'est pas activé) ----------
grant usage on schema public to authenticated;
grant select, insert, update, delete on projects, quote_lots, payment_steps, expenses, subcontracts, documents, settings to authenticated;

-- ---------- Temps réel ----------
do $$
declare t text;
begin
  foreach t in array array['projects','quote_lots','payment_steps','expenses','subcontracts','documents'] loop
    begin
      execute format('alter publication supabase_realtime add table %I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ---------- Stockage des fichiers (bucket privé) ----------
insert into storage.buckets (id, name, public)
values ('chantiers', 'chantiers', false)
on conflict (id) do nothing;

drop policy if exists "chantiers_owner_rw" on storage.objects;
create policy "chantiers_owner_rw" on storage.objects for all
  using (bucket_id = 'chantiers' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'chantiers' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Compte unique ----------
-- Le premier compte est créé depuis l'application (écran « Créer mon compte »),
-- confirmé automatiquement ; toute inscription suivante est refusée.
create or replace function public.single_user_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users) then
    raise exception 'Inscriptions fermées : un compte existe déjà.';
  end if;
  new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
  return new;
end $$;
drop trigger if exists single_user_guard on auth.users;
create trigger single_user_guard before insert on auth.users
  for each row execute function public.single_user_guard();

-- Permet à l'écran de connexion de savoir s'il faut proposer la création du compte.
create or replace function public.has_account() returns boolean
language sql security definer set search_path = '' stable as $$
  select exists (select 1 from auth.users)
$$;
grant execute on function public.has_account() to anon, authenticated;
