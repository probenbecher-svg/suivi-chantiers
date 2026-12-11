-- Migration : factures de travaux supplémentaires (TS)
-- À exécuter une fois dans Supabase > SQL Editor > New query (sans risque si ré-exécutée).
alter table payment_steps add column if not exists kind text not null default 'acompte';
alter table payment_steps add column if not exists amount_ht numeric(12,2);
alter table payment_steps add column if not exists vat_rate numeric(5,2);
alter table payment_steps drop constraint if exists payment_steps_kind_check;
alter table payment_steps add constraint payment_steps_kind_check check (kind in ('acompte','ts'));
notify pgrst, 'reload schema';
