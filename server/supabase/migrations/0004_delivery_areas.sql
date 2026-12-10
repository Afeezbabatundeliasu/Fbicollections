-- Delivery priced by area (Lekki ≠ Ikorodu), not just by state.
-- A state's zone still holds its default fee / delivery time; areas override them.
-- Safe to re-run.

create table if not exists shipping_areas (
  id uuid primary key default gen_random_uuid(),
  state text not null,                       -- must match a state in shipping_zones.states
  name text not null,                        -- what the customer picks: "Lekki", "Benin"
  fee int not null check (fee >= 0),
  eta_min_days int check (eta_min_days is null or eta_min_days >= 0),   -- null = use the zone's
  eta_max_days int check (eta_max_days is null or eta_max_days >= 0),
  is_active boolean not null default true,   -- hidden from checkout when false
  sort int not null default 0,
  updated_at timestamptz not null default now()
);
create unique index if not exists shipping_areas_state_name on shipping_areas (state, lower(name));
create index if not exists shipping_areas_state on shipping_areas (state) where is_active;

-- areas_only = customers must pick a listed area (no "Other area" option at the zone's default fee)
alter table shipping_zones add column if not exists areas_only boolean not null default false;

alter table shipping_areas enable row level security;  -- server uses the service role; no public access
