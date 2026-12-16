-- Free size products: optional "Fits roughly UK x to y" note.
-- A free-size product has one variant per colour with size 'Free size' (no new table needed).
-- Safe to run more than once.

alter table products add column if not exists fit_from smallint;
alter table products add column if not exists fit_to smallint;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_fit_range_check') then
    alter table products add constraint products_fit_range_check check (
      (fit_from is null and fit_to is null)
      or (fit_from between 4 and 30 and fit_to between 4 and 30 and fit_to >= fit_from)
    );
  end if;
end $$;

comment on column products.fit_from is 'Free size: fits roughly from this UK size (optional)';
comment on column products.fit_to is 'Free size: fits roughly up to this UK size (optional)';
