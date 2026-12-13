-- =========================================================
-- Menus et courses — schéma Supabase
-- À exécuter une fois dans Supabase > SQL Editor > New query (idempotent).
-- =========================================================

-- Une seule table de documents JSON : commerces, produits, recettes, semaines, articles, réglages.
create table if not exists docs (
  col text not null check (col in ('shops','products','recipes','weeks','items','settings')),
  id text not null check (length(id) between 1 and 200),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (col, id)
);

create or replace function docs_touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); new.updated_by = auth.uid(); return new; end $$;
drop trigger if exists trg_docs_touch on docs;
create trigger trg_docs_touch before insert or update on docs for each row execute function docs_touch();

-- ---------- Sécurité : seuls les comptes du foyer (2 au maximum) lisent et écrivent ----------
alter table docs enable row level security;
drop policy if exists household_all on docs;
create policy household_all on docs for all to authenticated using (true) with check (true);

grant usage on schema public to authenticated;
grant select, insert, update, delete on docs to authenticated;

-- ---------- Temps réel ----------
do $$ begin
  alter publication supabase_realtime add table docs;
exception when duplicate_object then null;
end $$;

-- ---------- Foyer : 2 comptes au maximum ----------
-- Les comptes se créent depuis l'application, confirmés automatiquement ;
-- au-delà de deux, toute inscription est refusée.
create or replace function public.household_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from auth.users) >= 2 then
    raise exception 'Foyer complet : 2 comptes existent déjà.';
  end if;
  new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
  return new;
end $$;
drop trigger if exists household_guard on auth.users;
create trigger household_guard before insert on auth.users
  for each row execute function public.household_guard();

-- Permet à l'écran de connexion de proposer (ou non) la création d'un compte.
create or replace function public.accounts_count() returns int
language sql security definer set search_path = '' stable as $$
  select count(*)::int from auth.users
$$;
grant execute on function public.accounts_count() to anon, authenticated;
