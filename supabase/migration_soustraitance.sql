-- Migration : contrats de sous-traitance (budget par sous-traitant, paiements rattachés)
-- À exécuter une fois dans Supabase > SQL Editor (sans risque si ré-exécutée).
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
create index if not exists idx_subcontracts_project on subcontracts(project_id);

alter table expenses add column if not exists subcontract_id uuid references subcontracts(id) on delete set null;
create index if not exists idx_expenses_subcontract on expenses(subcontract_id);

alter table subcontracts enable row level security;
drop policy if exists owner_all on subcontracts;
create policy owner_all on subcontracts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on subcontracts to authenticated;

do $$ begin
  alter publication supabase_realtime add table subcontracts;
exception when duplicate_object then null;
end $$;

notify pgrst, 'reload schema';
