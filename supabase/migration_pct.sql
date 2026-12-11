-- Migration : acomptes saisis en HT / TTC, convertis en % avec 6 décimales
-- (sinon l'arrondi à 2 décimales décale le montant de plusieurs euros).
-- À exécuter une fois dans Supabase > SQL Editor (sans risque si ré-exécutée).
alter table payment_steps alter column percent type numeric(9,6);
notify pgrst, 'reload schema';
