-- Bulk sale: put many products on X% off in one go, and end it again.
-- The original price is kept in compare_at_price (the "was" price customers see crossed out).
-- Safe to re-run.

-- Re-applying a sale recalculates from the original price, so 50% twice is still 50%, not 75%.
-- Prices round to the nearest ₦100. Returns how many products changed.
create or replace function apply_sale(p_ids uuid[], p_percent int)
returns int language plpgsql as $$
declare n int;
begin
  if p_percent < 1 or p_percent > 90 then
    raise exception 'Discount must be between 1%% and 90%%';
  end if;
  with t as (
    select id,
           case when compare_at_price > price then compare_at_price else price end as base
    from products where id = any (p_ids)
  ), priced as (
    select id, base, (round(base * (100 - p_percent) / 100.0 / 100) * 100)::int as sale
    from t
  )
  update products p
     set compare_at_price = priced.base, price = priced.sale, updated_at = now()
    from priced
   where p.id = priced.id and priced.sale < priced.base and priced.sale > 0;
  get diagnostics n = row_count;
  return n;
end $$;

-- Puts the original ("was") price back and clears the sale.
create or replace function end_sale(p_ids uuid[])
returns int language plpgsql as $$
declare n int;
begin
  update products
     set price = compare_at_price, compare_at_price = null, updated_at = now()
   where id = any (p_ids) and compare_at_price > price;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function apply_sale(uuid[], int) from public, anon, authenticated;
revoke all on function end_sale(uuid[]) from public, anon, authenticated;
