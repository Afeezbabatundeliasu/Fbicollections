-- Saves a state's whole delivery-area list in one transaction (all or nothing).
-- Before this, the server deleted the old list and then inserted the new one in two
-- steps, so a failed insert could leave the state with no areas. Safe to re-run.
create or replace function replace_shipping_areas(p_state text, p_areas jsonb)
returns int language plpgsql as $$
declare n int;
begin
  delete from shipping_areas where state = p_state;
  insert into shipping_areas (state, name, fee, eta_min_days, eta_max_days, is_active, aliases, sort, updated_at)
  select p_state,
         trim(a->>'name'),
         (a->>'fee')::int,
         nullif(a->>'etaMinDays', '')::int,
         nullif(a->>'etaMaxDays', '')::int,
         coalesce((a->>'isActive')::boolean, true),
         coalesce(array(select jsonb_array_elements_text(a->'aliases')), '{}'),
         (ord - 1)::int,
         now()
  from jsonb_array_elements(p_areas) with ordinality as t(a, ord);
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function replace_shipping_areas(text, jsonb) from public, anon, authenticated;
