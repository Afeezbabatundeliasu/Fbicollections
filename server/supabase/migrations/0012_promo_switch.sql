-- Promo price switch: every product keeps a normal price and an optional promo price,
-- and ONE store-wide switch decides which one shoppers see.
--
--   regular_price  the normal price (always kept)
--   promo_price    optional promo price, lower than regular_price (kept while the switch is off)
--   price / compare_at_price  what the shop, cart and checkout use. Worked out by a trigger:
--     switch ON + promo set  -> price = promo_price, compare_at_price = regular_price (crossed out)
--     otherwise              -> price = regular_price, compare_at_price = null
--
-- Nothing else in the app needs to change: everything already reads price / compare_at_price.
-- Products on sale today keep their sale price as their promo price, and the switch starts ON,
-- so shoppers see no change on the day this runs. Safe to run more than once.

alter table products add column if not exists regular_price integer;
alter table products add column if not exists promo_price integer;
alter table store_settings add column if not exists promo_active boolean not null default true;

-- Backfill once: a product on sale today -> normal = its "was" price, promo = its current price
update products
   set regular_price = case when compare_at_price > price then compare_at_price else price end,
       promo_price   = case when compare_at_price > price then price else null end
 where regular_price is null;

alter table products alter column regular_price set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_regular_price_check') then
    alter table products add constraint products_regular_price_check check (regular_price > 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_promo_price_check') then
    alter table products add constraint products_promo_price_check check (promo_price is null or (promo_price > 0 and promo_price < regular_price));
  end if;
end $$;

-- Works out price / compare_at_price on every insert and update, from the two prices and the switch
create or replace function products_apply_price() returns trigger language plpgsql as $$
declare on_promo boolean;
begin
  if new.regular_price is null then
    -- A writer that only sent price (e.g. an old script): treat it as the normal price
    new.regular_price := new.price;
  end if;
  select promo_active into on_promo from store_settings where id = 1;
  if coalesce(on_promo, true) and new.promo_price is not null and new.promo_price < new.regular_price then
    new.price := new.promo_price;
    new.compare_at_price := new.regular_price;
  else
    new.price := new.regular_price;
    new.compare_at_price := null;
  end if;
  return new;
end $$;

drop trigger if exists products_apply_price on products;
create trigger products_apply_price before insert or update on products
  for each row execute function products_apply_price();

-- Make price / compare_at_price agree with the rules right now
update products set regular_price = regular_price;

-- The switch: saves it, re-prices every product in one go. Returns how many products have a promo price.
create or replace function set_promo_active(p_active boolean) returns int language plpgsql as $$
declare n int;
begin
  update store_settings set promo_active = p_active, updated_at = now() where id = 1;
  update products set regular_price = regular_price; -- the trigger re-prices each row
  select count(*) into n from products where promo_price is not null;
  return n;
end $$;

-- Bulk "% off" now fills in promo prices (from the normal price, rounded to ₦100). It doesn't flip the switch.
create or replace function apply_sale(p_ids uuid[], p_percent int)
returns int language plpgsql as $$
declare n int;
begin
  if p_percent < 1 or p_percent > 90 then
    raise exception 'Discount must be between 1%% and 90%%';
  end if;
  update products p
     set promo_price = s.sale, updated_at = now()
    from (
      select id, (round(regular_price * (100 - p_percent) / 100.0 / 100) * 100)::int as sale, regular_price
      from products where id = any (p_ids)
    ) s
   where p.id = s.id and s.sale > 0 and s.sale < s.regular_price;
  get diagnostics n = row_count;
  return n;
end $$;

-- Bulk "clear promo price"
create or replace function end_sale(p_ids uuid[])
returns int language plpgsql as $$
declare n int;
begin
  update products set promo_price = null, updated_at = now() where id = any (p_ids) and promo_price is not null;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function set_promo_active(boolean) from public, anon, authenticated;
revoke all on function apply_sale(uuid[], int) from public, anon, authenticated;
revoke all on function end_sale(uuid[]) from public, anon, authenticated;
